# ocrScan.py
# Updated: 2025-11-26 (High Accuracy + Multiline Decision Support)

import sys
import fitz  # PyMuPDF
import pytesseract
from PIL import Image, ImageOps, ImageEnhance
import io
import re
import json
import os

# -------------------------------
# 1. IMAGE PREPROCESSING & OCR
# -------------------------------
def extract_text_from_pdf(pdf_path):
    if not os.path.exists(pdf_path):
        raise FileNotFoundError(f"File tidak ditemukan: {pdf_path}")

    doc = fitz.open(pdf_path)
    full_text = ""
    
    # Kita hanya butuh halaman 1 untuk Ijazah/SKL (Halaman 2 biasanya nilai)
    # Ini mempercepat proses 50%
    page = doc[0] 
    
    # Render dengan DPI tinggi (300) untuk akurasi maksimal
    pix = page.get_pixmap(dpi=300)
    img = Image.open(io.BytesIO(pix.tobytes("png")))
    
    # --- Preprocessing Image agar OCR lebih tajam ---
    # 1. Convert ke Grayscale
    img = img.convert('L')
    # 2. Tingkatkan Kontras
    enhancer = ImageEnhance.Contrast(img)
    img = enhancer.enhance(2.0)
    # 3. Auto Threshold (Bikin jadi hitam putih tegas)
    # img = img.point(lambda x: 0 if x < 140 else 255, '1') 

    # Gunakan PSM 6 (Assume a single uniform block of text) atau 4
    # Lang = ind (Pastikan tesseract-lang indonesia terinstall)
    ocr_text = pytesseract.image_to_string(img, lang="ind", config='--psm 6')
    
    return ocr_text

def clean_text(text):
    # Ganti karakter aneh yang sering muncul di OCR
    text = text.replace('|', 'I').replace('©', 'c')
    # Hapus multiple newlines berlebih
    return re.sub(r'\n+', '\n', text).strip()

def sanitize_utf8(input_str):
    if not input_str: return ""
    # Hapus karakter non-printable, sisakan text biasa
    return ''.join(c for c in input_str if c.isprintable()).strip()

# -------------------------------
# 2. KLASIFIKASI DOKUMEN
# -------------------------------
def classify_document(text):
    upper = text.upper()
    
    # Indikator SKL
    if ("KETERANGAN LULUS" in upper) or \
       ("KELULUSAN" in upper) or \
       ("TELAH LULUS" in upper and "SEKOLAH" in upper):
        return "SKL"
        
    # Indikator Ijazah
    if ("IJAZAH" in upper) or \
       ("SURAT TANDA TAMAT BELAJAR" in upper) or \
       ("STTB" in upper):
        return "IJAZAH"
        
    return "UNKNOWN"

# -------------------------------
# 3. EXTRACTORS (Logika Inti)
# -------------------------------

def get_nama(text):
    # Pola: "menyatakan bahwa" ... [NAMA] ... "lahir"
    # Menggunakan re.DOTALL agar bisa baca lintas baris
    m = re.search(r"(?:menyatakan bahwa|Nama Siswa|Nama Peserta)[:;\s\.]*([\w\s\.\,`'’]+?)(?=\n|Tempat|Lahir|Nomor|NISN)", text, re.IGNORECASE | re.DOTALL)
    if m:
        nama = m.group(1).strip()
        # Bersihkan jika ada sisa karakter " : " di awal
        nama = re.sub(r"^[:\.\s]+", "", nama)
        # Validasi panjang minimal & huruf kapital
        if len(nama) > 3: 
            return sanitize_utf8(nama)
            
    # Fallback: Cari baris Kapital Panjang
    lines = text.split('\n')
    for line in lines:
        cln = line.strip()
        if len(cln) > 5 and cln.isupper() and "IJAZAH" not in cln and "KEMENTERIAN" not in cln and "SEKOLAH" not in cln:
            return sanitize_utf8(cln)
    return ""

def get_nisn(text):
    # Prioritas 1: Label NISN jelas
    # Menangani typo OCR: N1SN, NlSN, M1SN
    patterns = [
        r"(?:NISN|Nomor\s+Induk\s+Siswa\s+Nasional)[^0-9]*(\d{10})",
        r"(?:N[I1l]SN)[^0-9]*(\d{10})", 
        r"\b(00\d{8})\b" # Format NISN umum (dimulai 00)
    ]
    
    for p in patterns:
        m = re.search(p, text, re.IGNORECASE)
        if m: return m.group(1)
    return ""

def get_ttl(text):
    res = {"tempat": "", "tanggal": ""}
    
    # Cari blok yang mengandung kata "Lahir"
    # Tangkap format: "Banyuwangi, 05 Juli 2006" atau "Jakarta, 12-05-2005"
    
    # Pola Regex Kompleks:
    # 1. (?:Tempat.*?Lahir|Lahir) -> Anchor kata kunci
    # 2. [^:\w]* -> Skip simbol pemisah (: . ,)
    # 3. ([A-Z][\w\s\.\-]+?) -> Capture Kota (Huruf awal besar)
    # 4. [,\.]\s* -> Pemisah koma/titik antara kota dan tanggal
    # 5. (\d{1,2}.*?\d{4}) -> Capture Tanggal (Angka...Tahun)
    
    pattern = r"(?:Tempat.*?Lahir|Lahir)[^:\w]*([A-Za-z\s\.\-]+?)[,\.]\s*(\d{1,2}[\s\-]+[A-Za-z0-9\s]+[\s\-]+\d{4})"
    
    m = re.search(pattern, text, re.IGNORECASE)
    if m:
        raw_tempat = m.group(1).strip()
        raw_tgl = m.group(2).strip()
        
        # Bersihkan sampah di depan nama kota (misal ": Banyuwangi")
        raw_tempat = re.sub(r"^[:\.\s]+", "", raw_tempat)
        
        res["tempat"] = sanitize_utf8(raw_tempat)
        res["tanggal"] = sanitize_utf8(raw_tgl)
        
    return res

def get_no_ijazah(text):
    # Format DN-XX/blahblah
    # Mencari kata "No." atau "Nomor" diikuti "Ijazah"
    m = re.search(r"(?:No\.?|Nomor)\s*Ijazah\s*[:\.]?\s*([A-Z0-9\.\/\-]+)", text, re.IGNORECASE)
    if m:
        return m.group(1).strip()
    return ""

def get_no_keputusan(text):
    # Logic: Cari kata "Keputusan" atau "Nomor" di bagian bawah dokumen (biasanya paragraf sebelum tanda tangan)
    # Masalah utama: Nomornya sering di baris baru (New Line).
    
    # Normalize text: Ganti newline dengan spasi KHUSUS di area paragraf keputusan
    # Cari area mulai dari "Berdasarkan" sampai "tanggal" atau "tentang"
    
    # 1. Coba cari pola standar satu baris
    m = re.search(r"(?:Keputusan|Nomor)\s*[:\.]?\s*([0-9\.\/\-A-Z]{5,50})", text, re.IGNORECASE)
    
    # 2. Jika tidak ketemu atau pendek, coba cari pola Multiline
    # Cari blok teks yang diawali "Nomor" dan berisi angka/garis miring
    # Contoh text: "... Kepala MAS AL AMIRIYYAH\nNomor : 01.02/SK/2025"
    
    if not m:
        # Cari "Nomor" yang diikuti spasi/titik dua, lalu newline, lalu kode surat
        m = re.search(r"Nomor\s*[:\.]?\s*\n\s*([0-9\.\/\-A-Z]{5,50})", text, re.IGNORECASE)
        
    if m:
        clean_no = re.sub(r"\s", "", m.group(1)) # Hapus spasi di dalam nomor
        # Validasi minimal panjang (misal nomor surat > 5 char)
        if len(clean_no) > 5:
            return clean_no
            
    return ""

def get_tahun_lulus(text):
    # Cari "Tahun Ajaran 2024/2025"
    m = re.search(r"Tahun\s+(?:Pelajaran|Ajaran)\s+(\d{4})/(\d{4})", text, re.IGNORECASE)
    if m:
        return f"{m.group(1)}-{m.group(2)}"
        
    # Fallback: Cari tanggal tanda tangan di bawah "Banyuwangi, 02 Juni 2025" -> Ambil 2025
    # Ambil 500 karakter terakhir
    footer = text[-500:]
    m_date = re.search(r"\d{1,2}\s+[A-Za-z]+\s+(\d{4})", footer)
    if m_date:
        return m_date.group(1) # Kembalikan tahun saja, nanti formatter di Go/JS yang handle range
        
    return ""

def normalize_kelas(text):
    # Cari "Kelas : XII" atau "Kelas 9A"
    m = re.search(r"Kelas\s*[:\.]?\s*([XIV\d]+[\s\-]?[A-Z0-9]*)", text, re.IGNORECASE)
    if m:
        raw = m.group(1).upper().replace(" ", "").replace("-", "")
        # Standarisasi manual
        if raw == "IX": return "9"
        if raw == "VII": return "7"
        if raw == "VIII": return "8"
        # Handle roman numeral SMA
        if raw.startswith("X") or raw.startswith("XI") or raw.startswith("XII"):
            return raw # Biarkan romawi untuk SMA/MA
        return raw
    return ""

# -------------------------------
# MAIN LOGIC
# -------------------------------
def process_document(text):
    doc_type = classify_document(text)
    
    data = {
        "jenis_dokumen": doc_type,
        "nama": get_nama(text),
        "nisn": get_nisn(text),
        "no_ijazah": "",
        "no_keputusan": "",
        "tempat_lahir": "",
        "tanggal_lahir": "",
        "kelas": "",
        "tahun_lulus": get_tahun_lulus(text)
    }
    
    ttl = get_ttl(text)
    data["tempat_lahir"] = ttl["tempat"]
    data["tanggal_lahir"] = ttl["tanggal"]
    
    if doc_type == "IJAZAH":
        data["no_ijazah"] = get_no_ijazah(text)
        data["no_keputusan"] = get_no_keputusan(text)
        
    elif doc_type == "SKL":
        data["kelas"] = normalize_kelas(text)
        # SKL biasanya nomor surat ada di header
        # Gunakan fungsi get_no_keputusan juga karena polanya mirip ("Nomor : ...")
        data["no_keputusan"] = get_no_keputusan(text) 
    else:
        # Unknown, try extract generic
        data["no_ijazah"] = get_no_ijazah(text)
        
    return data

# -------------------------------
# ENTRY POINT
# -------------------------------
if __name__ == "__main__":
    # Set encoding stdout agar support karakter UTF-8 di terminal/docker
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
    
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: python ocrScan.py <path>"}))
        sys.exit(1)
        
    pdf_path = sys.argv[1]
    
    try:
        # 1. Extract Text
        raw_text = extract_text_from_pdf(pdf_path)
        cleaned_text = clean_text(raw_text)
        
        # 2. Extract Fields
        result = process_document(cleaned_text)
        
        # 3. Print JSON
        print(json.dumps(result, ensure_ascii=False))
        
    except Exception as e:
        # Return JSON error
        print(json.dumps({"error": str(e), "jenis_dokumen": "ERROR"}))
        sys.exit(1)