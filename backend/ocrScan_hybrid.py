# ocrScan.py
# 17-8-2025 (Final Optimized: Hybrid Text Extraction + Strict Regex)

import sys
import fitz  # PyMuPDF
import pytesseract
from PIL import Image
import io
import re
import json
import os

# -------------------------------
# HYBRID EXTRACTION (SPEED FIX)
# -------------------------------
def extract_text_from_pdf(pdf_path):
    if not os.path.exists(pdf_path):
        raise FileNotFoundError(f"File tidak ditemukan di path: {pdf_path}")

    doc = fitz.open(pdf_path)
    text = ""
    is_scanned = False
    
    # Cek halaman pertama untuk menentukan strategi
    if len(doc) > 0:
        first_page_text = doc[0].get_text().strip()
        # Jika teks < 50 karakter, asumsikan ini file scan (gambar) -> Butuh OCR
        if len(first_page_text) < 50:
            is_scanned = True

    for page in doc:
        if is_scanned:
            # Mode Lambat (Hanya jika terpaksa)
            pix = page.get_pixmap(dpi=200)
            img = Image.open(io.BytesIO(pix.tobytes("png")))
            ocr_text = pytesseract.image_to_string(img, lang="ind")
            text += ocr_text + "\n"
        else:
            # Mode Cepat (Langsung baca text layer PDF)
            # sort=True penting agar urutan teks sesuai layout visual
            text += page.get_text("text", sort=True) + "\n"
            
    return text

def sanitize_utf8(input_str):
    if not input_str: return ""
    return ''.join(c for c in input_str if c.isprintable())

# -------------------------------
# Common Fields (Data Diri & Ijazah)
# -------------------------------
def extract_common_fields(text):
    result = {
        "nama": "", "nisn": "", "tempat_lahir": "", "tanggal_lahir": "",
        "no_ijazah": "", "no_keputusan": "", "tahun_lulus": ""
    }
    
    # 1. Nama
    # Cari pola "Nama Siswa : [Nama]" atau "menyatakan bahwa : [Nama]"
    nama_match = re.search(r"(?:menyatakan bahwa|Nama Siswa|Nama Peserta)\s*[:\.]?\s*\n?([A-Z\s\.\,'`]+?)(?=\n|Tempat|Lahir|Nomor)", text, re.IGNORECASE)
    if not nama_match:
        # Fallback: Cari baris yang FULL KAPITAL panjang (biasanya nama)
        # Hindari kata kunci umum
        lines = text.split('\n')
        for line in lines:
            clean_line = line.strip()
            if len(clean_line) > 5 and clean_line.isupper() and "IJAZAH" not in clean_line and "DEPARTEMEN" not in clean_line and "REPUBLIK" not in clean_line:
                result["nama"] = sanitize_utf8(clean_line)
                break
    else:
        result["nama"] = sanitize_utf8(nama_match.group(1).strip())

    # 2. NISN
    nisn_match = re.search(r"(?:NISN|Nomor Induk Siswa Nasional)\s*[:\.]?\s*(\d{10})", text, re.IGNORECASE)
    if nisn_match: result["nisn"] = nisn_match.group(1).strip()

    # 3. TTL
    # Menangkap: "Banyuwangi, 05 Juli 2006"
    ttl_match = re.search(r"(?:tempat[, ]+tanggal lahir|Tempat/Tgl\. Lahir)\s*[:\.]?\s*([\w\s\.\,]+?),\s*([\d]{1,2}\s+[A-Za-z]+\s+\d{4})", text, re.IGNORECASE)
    if ttl_match:
        result["tempat_lahir"] = sanitize_utf8(ttl_match.group(1).strip())
        result["tanggal_lahir"] = ttl_match.group(2).strip()

    # 4. No Ijazah (FIXED REGEX)
    # Masalah sebelumnya: regex memakan newline dan kalimat berikutnya.
    # Fix: Stop capture saat ketemu newline (\n) atau kata "Dengan".
    no_ijazah_match = re.search(r"(?:No\.?\s*Ijazah|Nomor\s*Ijazah)\s*[:\.]?\s*([A-Z0-9\.\/\-\s]+?)(?=\n|\r|Dengan|Tahun|$)", text, re.IGNORECASE)
    if no_ijazah_match:
        # Bersihkan hasil dari spasi berlebih atau newline yang mungkin lolos
        raw_no = no_ijazah_match.group(1).strip()
        result["no_ijazah"] = re.sub(r"\s+", " ", raw_no)

    # 5. Tahun Lulus
    ta_match = re.search(r"(?:Tahun Ajaran|Tahun Pelajaran)\s+(\d{4})/(\d{4})", text, re.IGNORECASE)
    if ta_match:
        result["tahun_lulus"] = f"{ta_match.group(1)}-{ta_match.group(2)}"
    else:
        # Fallback: ambil tahun dari tanggal tanda tangan (misal: Banyuwangi, .. 2025)
        # Cari tanggal di bagian bawah dokumen
        lines = text.split('\n')[-10:] # Cek 10 baris terakhir
        footer_text = "\n".join(lines)
        tgl_sign = re.search(r"\d{1,2}\s+[A-Za-z]+\s+(\d{4})", footer_text)
        if tgl_sign: result["tahun_lulus"] = tgl_sign.group(1)

    return result

# -------------------------------
# Logic Keputusan (MTs/SMA/SD)
# -------------------------------
def extract_keputusan_sma(text):
    normalized_text = re.sub(r'[\n\r]+', ' ', text)
    
    # Format MTs/Kemenag (Sesuai sampel Anda: Nomor ... Tanggal ...)
    m_specific = re.search(
        r"(?i)Nomor\s*[:\.]?\s*([A-Z0-9\.\/\-\s]{5,60}?)\s*tanggal",
        normalized_text
    )
    if m_specific:
        return re.sub(r"\s+", "", m_specific.group(1)).strip()

    # Format Generic
    m_generic = re.search(
        r"(?i)Nomor\s*[:\.]?\s*([A-Z0-9\.\/\-\s]{3,200}?)\s*(?=Tanggal|Berdasarkan|Dengan|Tentang|$)",
        normalized_text
    )
    if m_generic:
        return re.sub(r"\s+", "", m_generic.group(1)).strip()
        
    return ""

def extract_keputusan_sd(text):
    normalized = text.replace('\n', ' ').replace('\r', ' ')
    m = re.search(r'(\d{2,4}(?:\.\d+)*\/\d+\/\d+(?:\.\d+)*\/\d{4})', normalized)
    return m.group(1).strip() if m else ""

# -------------------------------
# Logic SKL
# -------------------------------
_ROMAN = {"VII": "7", "VIII": "8", "IX": "9", "X": "10", "XI": "11", "XII": "12"}

def normalize_kelas(kelas_raw):
    if not kelas_raw: return ""
    s = kelas_raw.upper().strip()[:10].replace("—", "-").replace("–", "-")
    s = re.sub(r"\s+", "", s)
    m = re.match(r"^(VII|VIII|IX|X|XI|XII)-?([A-Z0-9]+)$", s)
    if m: return f"{_ROMAN[m.group(1)]}{m.group(2)}"
    m = re.match(r"^([1-9]|1[0-2])-?([A-Z0-9]+)$", s)
    if m: return f"{m.group(1)}{m.group(2)}"
    m = re.match(r"^([1-9])0-?([A-Z])$", s) 
    if m: return f"{m.group(1)}{m.group(2)}"
    return s

def extract_info_skl(text):
    result = extract_common_fields(text)
    
    # Kelas
    kelas_match = re.search(r"\bKelas\s*[:\.]?\s*([^\n\r]{1,15})", text, re.IGNORECASE)
    if kelas_match: result["kelas"] = normalize_kelas(kelas_match.group(1))

    # No Surat SKL
    normalized_text = re.sub(r'[\r\n]+', ' ', text)
    surat_match = re.search(r"(?i)\bNomor\s*[:\.]?\s*([A-Z0-9./-]{3,100}?)\s*(?=Yang|Mengetahui|Tanggal|Lampiran|Nama|$)", normalized_text)
    if surat_match: result["no_surat"] = surat_match.group(1).strip()
    
    return result

# -------------------------------
# MAIN SWITCH (STRICT DETECTION)
# -------------------------------
def extract_info(text):
    upper_text = text.upper()
    
    # 1. DETEKSI SKL
    is_skl = False
    if "SURAT KETERANGAN KELULUSAN" in upper_text or \
       "KETAMATAN" in upper_text:
        is_skl = True
    elif re.search(r"\bSKL\b", upper_text) and "LULUS" in upper_text:
        is_skl = True

    # 2. DETEKSI IJAZAH (Strict)
    is_ijazah = False
    # Harus ada kata IJAZAH sebagai judul, atau label "No. Ijazah"
    has_label_ijazah = re.search(r"(NO|NOMOR)\.?\s*IJAZAH", upper_text)
    has_header_ijazah = re.search(r"(\n|^)\s*IJAZAH\s*(\n|$)", upper_text)
    
    if (has_label_ijazah or has_header_ijazah or "STTB" in upper_text) and not is_skl:
        is_ijazah = True

    final_data = {}

    if is_skl:
        final_data = extract_info_skl(text)
        final_data["jenis_dokumen"] = "SKL"
        # Pindahkan no_surat ke no_keputusan jika kosong
        if not final_data["no_keputusan"] and "no_surat" in final_data:
            final_data["no_keputusan"] = final_data.pop("no_surat")
        elif "no_surat" in final_data: del final_data["no_surat"]

    elif is_ijazah:
        final_data = extract_common_fields(text)
        final_data["jenis_dokumen"] = "IJAZAH"
        
        # Mapping Keputusan
        if "SEKOLAH DASAR" in upper_text or re.search(r"\bSD\b", upper_text):
            final_data["no_keputusan"] = extract_keputusan_sd(text)
        else:
            # SMA, SMP, MTS, SMK pakai logika generic/sma
            final_data["no_keputusan"] = extract_keputusan_sma(text)
            
    else:
        final_data = extract_common_fields(text)
        final_data["jenis_dokumen"] = "UNKNOWN"

    return final_data

# -------------------------------
# Entry Point
# -------------------------------
if __name__ == "__main__":
    # Encoding fix
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8')

    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: python ocrScan.py <path_to_pdf>"}))
        sys.exit(1)
        
    # Gabung argumen untuk handle nama file berspasi
    pdf_path = " ".join(sys.argv[1:])
    
    try:
        extracted_text = extract_text_from_pdf(pdf_path)
        info = extract_info(extracted_text)
        print(json.dumps(info, ensure_ascii=False))
    except Exception as e:
        sys.stderr.write(f"OCR Error: {str(e)}\n")
        print(json.dumps({"error": str(e), "jenis_dokumen": "ERROR"}))
        sys.exit(1)