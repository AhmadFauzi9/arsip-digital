# ocrScan.py
# Updated: Restore SMA SK, Fix Missing NISN, Clean Name Junk

import sys
import fitz  # PyMuPDF
import pytesseract
from PIL import Image, ImageEnhance, ImageOps
import io
import re
import json
import os

# ==========================================
# 1. IMAGE PROCESSING (SETTING FINAL)
# ==========================================
def preprocess_image(pil_image):
    # Convert Grayscale
    img = pil_image.convert('L')
    
    # Upscaling (2x) - Membantu memisahkan huruf yang menempel
    width, height = img.size
    img = img.resize((width * 2, height * 2), Image.Resampling.LANCZOS)
    
    # Sharpening - Fokus teks blur
    img = ImageEnhance.Sharpness(img).enhance(3.0)
    
    # Contrast - Memekatkan tinta
    img = ImageEnhance.Contrast(img).enhance(2.0)
    
    # Binarization
    thresh = 190
    fn = lambda x: 255 if x > thresh else 0
    img = img.point(fn, mode='1')
    
    return img

def get_text_from_pdf(pdf_path):
    doc = fitz.open(pdf_path)
    full_text = ""
    is_scanned = False
    
    if len(doc) > 0:
        if len(doc[0].get_text().strip()) < 50:
            is_scanned = True

    for page in doc[:2]: 
        if is_scanned:
            pix = page.get_pixmap(dpi=300)
            img = Image.open(io.BytesIO(pix.tobytes("png")))
            img = preprocess_image(img)
            # PSM 6 = Uniform text block (Wajib untuk layout tabel/baris)
            full_text += pytesseract.image_to_string(img, lang="ind", config='--psm 6') + "\n"
        else:
            full_text += page.get_text("text", sort=True) + "\n"
    
    return full_text

def clean_str(s):
    if not s: return ""
    # Bersihkan simbol sampah
    s = s.replace("|", "").replace("_", "").replace("!", "").replace("?", "").strip()
    # Hapus koma/titik di ujung string (Fix nama "NAN,")
    s = s.rstrip(".,")
    return re.sub(r'\s+', ' ', s)

# ==========================================
# 2. CLEANER LOGIC (SAFETY BRAKES)
# ==========================================
def clean_no_ijazah_junk(raw_no):
    if not raw_no: return ""
    
    # 1. SPLIT KATA SAMBUNG (Expanded)
    # Tambahkan KEMENTERIAN, REPUBLIK, PENDIDIKAN agar tidak bablas ke header
    split_regex = r"(?i)\s+(?:dengan|ini|menyatakan|bahwa|tahun|memberikan|kepada|nomor|nomer|tgl|tanggal|kementerian|republik|pendidikan|sta\b)"
    parts = re.split(split_regex, raw_no)
    candidate = parts[0].strip()
    
    # 2. LENGTH LIMIT (Safety Brake)
    # Nomor ijazah tidak mungkin > 35 karakter. Jika lebih, potong paksa di spasi pertama setelah char ke-20
    if len(candidate) > 35:
        # Coba potong di spasi
        cut_match = re.search(r"^(.{15,35})\s", candidate)
        if cut_match:
            candidate = cut_match.group(1)
        else:
            candidate = candidate[:35] # Potong kasar jika tidak ada spasi

    # 3. HAPUS EKOR LOWERCASE ("na es")
    candidate = re.sub(r"\s+[a-z\s]+$", "", candidate)
    
    # 4. POTONG SETELAH DIGIT TERAKHIR (Cleaning Akhir)
    last_digit_idx = -1
    for i in range(len(candidate) - 1, -1, -1):
        if candidate[i].isdigit():
            last_digit_idx = i
            break
    if last_digit_idx != -1:
        # Jika sisa ekornya mengandung huruf, potong
        suffix = candidate[last_digit_idx+1:]
        if re.search(r"[A-Za-z]", suffix):
            candidate = candidate[:last_digit_idx+1]
            
    return candidate.strip()

def clean_sk_junk(raw_sk):
    if not raw_sk: return ""
    # Filter baris yang salah tangkap (malah baris NISN/Induk)
    if any(x in raw_sk.upper() for x in ["NISN", "INDUK", "SISWA", "NASIONAL", "IJAZAH"]):
        return ""
    
    # Potong kata sambung
    result = re.split(r"(?i)\s+(?:tentang|tanggal|tahun|yang\s+bertanda)", raw_sk)[0].strip()
    
    # Fix: Hapus karakter aneh di awal (misal ": 51.2...")
    result = re.sub(r"^[:\.\-\s]+", "", result)
    return result

# ==========================================
# 3. FIELD FINDERS
# ==========================================
def find_regex(text, pattern):
    match = re.search(pattern, text, re.IGNORECASE | re.MULTILINE)
    if match: return clean_str(match.group(1))
    return ""

def find_nisn(text):
    # 1. Label Check
    val = find_regex(text, r"(?:NISN|Nomor Induk Siswa Nasional).*?(\d{9,10})")
    # 2. Smart Fallback (Angka 10 digit berdiri sendiri)
    if not val:
        candidates = re.findall(r"\b(\d{10})\b", text)
        for cand in candidates:
            # Filter tahun (2024/2025) agar tidak dianggap NISN
            if not cand.startswith("202"): 
                val = cand
                break
    return val

def find_ttl(text):
    raw = find_regex(text, r"(?:Tempat.*?Lahir).*?([A-Z][a-zA-Z\s\.]+\s*,\s*\d{1,2}.*?\d{4})")
    if raw:
        parts = raw.split(',')
        if len(parts) >= 2:
            return clean_str(parts[0]), clean_str(",".join(parts[1:]))
    return "", ""

def find_tahun_lulus(text):
    match = re.search(r"(?:Ajaran|Pelajaran)\s*(\d{4})/(\d{4})", text, re.IGNORECASE)
    if match: return f"{match.group(1)}-{match.group(2)}"
    dates = re.findall(r"\d{4}", text[-600:])
    if dates:
        yr = int(dates[-1])
        return f"{yr-1}-{yr}"
    return ""

def validate_name(candidate):
    if not candidate: return ""
    upper = candidate.upper()
    blacklist = [
        "KEMENTERIAN", "PENDIDIKAN", "AGAMA", "REPUBLIK", "SEKOLAH", "MADRASAH", "IJAZAH", 
        "TAHUN", "LULUS", "KEPALA", "DINAS", "PROVINSI", "KABUPATEN", "KOTA", "YAYASAN",
        "MENENGAH", "ATAS", "KEJURUAN", "PERTAMA", "DASAR", "TRANSKRIP", "DAFTAR", "NAN"
    ]
    
    # 1. Filter Panjang
    if len(candidate) < 3: return ""
    # 2. Filter Angka
    if re.search(r"\d", candidate): return ""
    # 3. Filter Blacklist
    if any(b in upper for b in blacklist): return ""
    # 4. Filter Simbol (Fix "NAN,")
    if "," in candidate or "." in candidate:
        # Jika cuma 1 kata dan ada koma, kemungkinan sampah
        if " " not in candidate: return ""
        
    return clean_str(candidate)

def find_nama_general(text):
    match = re.search(r"(?:menyatakan bahwa|memberikan ijazah kepada|nama siswa)\s*[:\n\r]+\s*([^\n]+)", text, re.IGNORECASE | re.MULTILINE)
    if match:
        return validate_name(clean_str(match.group(1)))
    return ""

# ==========================================
# 4. STRATEGIES
# ==========================================

# --- A. ALIYAH (MA) ---
def extract_aliyah(text):
    data = {}
    data["nisn"] = find_nisn(text)
    
    # TTL Fix: More permissive regex for "Tempat dan tanggal lahir : ..."
    ttl_raw = find_regex(text, r"(?:Tempat.*?Lahir).*?[:\.]\s*([A-Z][A-Za-z\s\.,]+\d{4})")
    if ttl_raw:
        parts = ttl_raw.split(',')
        if len(parts) >= 2:
            data["tempat_lahir"] = clean_str(parts[0])
            data["tanggal_lahir"] = clean_str(",".join(parts[1:]))
    else:
        # Fallback
        data["tempat_lahir"], data["tanggal_lahir"] = find_ttl(text)

    data["tahun_lulus"] = find_tahun_lulus(text)
    data["nama"] = find_nama_general(text)
    
    # No Ijazah Fix: Catch "MA-IKM 25..." including spaces
    # The previous regex was too strict about dashes.
    raw_no = find_regex(text, r"(?:No\.?\s*Ijazah).*?[:\.]\s*(MA-[A-Z0-9\-\/\s]+)")
    if not raw_no:
         # Direct search for the specific Aliyah format seen in your image
         match_direct = re.search(r"\bMA-[A-Z]+ \d+ \d+", text)
         if match_direct: 
             raw_no = match_direct.group(0)
         else:
             match_direct_general = re.search(r"\bMA-[A-Z0-9/\s]+", text)
             if match_direct_general: raw_no = match_direct_general.group(0)
             
    data["no_ijazah"] = clean_no_ijazah_junk(raw_no)

    # No Keputusan Fix: Targeted search for the specific format in your image
    # Format seen: 01.0222/31.1/MAA-SK...
    # We look for a pattern starting with digits, having slashes, and containing MA/MAA
    sk_match = re.search(r"(?:Nomor|No\.|SK)\s*[:\.]?\s*([0-9\./]+[A-Z\-]+[^\n]*)", text, re.IGNORECASE)
    
    data["no_keputusan"] = ""
    if sk_match:
        raw_sk = sk_match.group(1).strip()
        # Clean up commonly trailing words
        data["no_keputusan"] = clean_sk_junk(raw_sk)
    
    # Fallback: Search for any line with typical SK structure if specific match fails
    if not data["no_keputusan"]:
        sk_lines = re.findall(r"(?:Nomor|No\.|SK)\s*[:\.]?\s*([^\n]+)", text, re.IGNORECASE)
        for line in sk_lines:
            cl = clean_str(line)
            # Check for digits and slash/dot. 
            if any(c.isdigit() for c in cl) and ("/" in cl or "." in cl):
                 # Safety: ensure not NISN line
                 if "NISN" not in line.upper() and "IJAZAH" not in line.upper():
                     res = clean_sk_junk(cl)
                     if res: 
                         data["no_keputusan"] = res
                         break
    return data

# --- B. MTS ---
def extract_mts(text):
    data = {}
    data["nisn"] = find_nisn(text)
    data["tempat_lahir"], data["tanggal_lahir"] = find_ttl(text)
    data["tahun_lulus"] = find_tahun_lulus(text)
    data["nama"] = find_nama_general(text)
    
    raw_no = find_regex(text, r"(?:No\.?|Nomor)\s*Ijazah.*[:\.]\s*([A-Za-z0-9\-\/\s]+)")
    if not raw_no:
         match_direct = re.search(r"\bMTs-[A-Z0-9/\s]+", text, re.IGNORECASE)
         if match_direct: raw_no = match_direct.group(0)
    data["no_ijazah"] = clean_no_ijazah_junk(raw_no)

    # Keputusan MTs
    sk_lines = re.findall(r"(?:Nomor|No\.|SK)\s*[:\.]?\s*([^\n]+)", text, re.IGNORECASE)
    data["no_keputusan"] = ""
    for line in sk_lines:
        cl = clean_str(line)
        # MTs kadang format 51.2....
        if any(c.isdigit() for c in cl) and ("/" in cl or "." in cl) and "MTS" not in cl.upper():
             res = clean_sk_junk(cl)
             if res: 
                 data["no_keputusan"] = res
                 break
    return data

# --- C. SMA ---
def extract_sma(text):
    data = {}
    data["nisn"] = find_nisn(text)
    data["tempat_lahir"], data["tanggal_lahir"] = find_ttl(text)
    data["tahun_lulus"] = find_tahun_lulus(text)
    data["nama"] = find_nama_general(text)
    
    # Cari DN-xx
    raw_no = find_regex(text, r"(?:No\.?|Nomor)\s*Ijazah.*[:\.]\s*([A-Za-z0-9\-\/\s]+)")
    data["no_ijazah"] = clean_no_ijazah_junk(raw_no)
    
    # SK SMA - GREEDY SEARCH (Ambil baris panjang)
    # Kita cari pola "Nomor : ......"
    sk_match = re.search(r"(?:Nomor|No\.)\s*[:\.]\s*(.{5,100})", text, re.IGNORECASE)
    data["no_keputusan"] = ""
    
    if sk_match:
        raw_line = sk_match.group(1)
        # Filter dasar
        if any(c.isdigit() for c in raw_line) and ("/" in raw_line or "." in raw_line) and "DN-" not in raw_line:
            data["no_keputusan"] = clean_sk_junk(raw_line)
    
    # Jika Greedy Search gagal, coba iterasi baris (Fallback)
    if not data["no_keputusan"]:
        sk_lines = re.findall(r"(?:Nomor|No\.)\s*[:\.]?\s*([^\n]+)", text, re.IGNORECASE)
        for line in sk_lines:
            cl = clean_str(line)
            if any(c.isdigit() for c in cl) and ("/" in cl or "." in cl) and "DN-" not in cl:
                data["no_keputusan"] = clean_sk_junk(cl)
                break

    return data

def extract_smk(text): return extract_sma(text)
def extract_smp(text): return extract_sma(text)
def extract_sd(text): return extract_sma(text)

# ==========================================
# 5. MAIN ROUTER
# ==========================================
def main_extraction(pdf_path):
    text = get_text_from_pdf(pdf_path)
    upper_text = text.upper()

    if "SURAT KETERANGAN LULUS" in upper_text or "SKL" in upper_text:
        return {"jenis_dokumen": "SKL"}

    final_data = {}
    
    if re.search(r"\b(MA|MAS|MAN|MAK|ALIYAH)\b", upper_text):
        final_data = extract_aliyah(text)
        final_data["jenjang_terdeteksi"] = "MA"
    elif re.search(r"\b(MTS|MTSS|MTSN|TSANAWIYAH)\b", upper_text):
        final_data = extract_mts(text)
        final_data["jenjang_terdeteksi"] = "MTs"
    elif re.search(r"\b(SMK|SMKS|SMKN|KEJURUAN)\b", upper_text):
        final_data = extract_smk(text)
        final_data["jenjang_terdeteksi"] = "SMK"
    elif re.search(r"\b(SMA|SMAS|SMAN|MENENGAH ATAS)\b", upper_text):
        final_data = extract_sma(text)
        final_data["jenjang_terdeteksi"] = "SMA"
    elif re.search(r"\b(SMP|SMPS|SMPN|MENENGAH PERTAMA)\b", upper_text):
        final_data = extract_smp(text)
        final_data["jenjang_terdeteksi"] = "SMP"
    elif re.search(r"\b(SD|SDS|SDN|MI|MIS|MIN|DASAR)\b", upper_text):
        final_data = extract_sd(text)
        final_data["jenjang_terdeteksi"] = "SD"
    else:
        final_data = extract_sma(text)
        final_data["jenjang_terdeteksi"] = "UNKNOWN"

    final_data["jenis_dokumen"] = "IJAZAH"
    return final_data

if __name__ == "__main__":
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8')

    if len(sys.argv) < 2:
        print(json.dumps({"error": "No file path provided"}))
        sys.exit(1)
        
    try:
        result = main_extraction(" ".join(sys.argv[1:]))
        print(json.dumps(result, ensure_ascii=False))
    except Exception as e:
        print(json.dumps({"error": str(e), "jenis_dokumen": "ERROR"}))