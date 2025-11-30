# scanOcr.py
# 17-8-2025 (optimized, semua jenjang + SKL)

import sys
import fitz  # PyMuPDF
import pytesseract
from PIL import Image
import io
import re
import json

# -------------------------------
# OCR Extract PDF
# -------------------------------
def extract_text_from_pdf(pdf_path):
    doc = fitz.open(pdf_path)
    text = ""
    for page in doc:
        # gunakan dpi 200 biar cepat tapi masih cukup tajam
        pix = page.get_pixmap(dpi=200)
        img = Image.open(io.BytesIO(pix.tobytes("png")))
        ocr_text = pytesseract.image_to_string(img, lang="ind")
        ocr_text = ocr_text.encode("utf-8", errors="ignore").decode("utf-8")
        text += ocr_text + "\n"
    return text

def sanitize_utf8(input_str):
    return ''.join(c for c in input_str if c.isprintable())

# -------------------------------
# Common extract (ijazah)
# -------------------------------
def extract_common_fields(text):
    result = {
        "nama": "",
        "nisn": "",
        "tempat_lahir": "",
        "tanggal_lahir": "",
        "no_ijazah": "",
        "no_keputusan": "",
        "tahun_lulus": ""
    }

    # Nama
    nama_match = re.search(r"menyatakan bahwa\s*:\s*(.+)", text, re.IGNORECASE)
    if not nama_match:
        nama_match = re.search(r"\n([A-Z\s]{5,})\n", text)
    if nama_match:
        result["nama"] = sanitize_utf8(nama_match.group(1).strip())

    # NISN
    nisn_match = re.search(r"NISN\s*[:\-]?\s*(\d{10})", text, re.IGNORECASE)
    if not nisn_match:
        nisn_match = re.search(r"Nomor Induk Siswa Nasional\s*[:\-]?\s*(\d{10})", text, re.IGNORECASE)
    if nisn_match:
        result["nisn"] = nisn_match.group(1).strip()

    # TTL
    ttl_match = re.search(r"tempat[, ]+tanggal lahir\s*[:\-]?\s*([\w\s]+),\s*([\d]{1,2} [A-Za-z]+ \d{4})", text, re.IGNORECASE)
    if ttl_match:
        result["tempat_lahir"] = sanitize_utf8(ttl_match.group(1).strip())
        result["tanggal_lahir"] = ttl_match.group(2).strip()

    # No Ijazah
    no_ijazah_match = re.search(r"No\.?\s*Ijazah\s*[:\-]?\s*([\w\d./-]+)", text, re.IGNORECASE)
    if no_ijazah_match:
        result["no_ijazah"] = no_ijazah_match.group(1).strip()

    # Tahun Ajaran
    tahun_ajaran_match = re.search(r"Tahun\s+Ajaran\s+(\d{4})/(\d{4})", text, re.IGNORECASE)
    if tahun_ajaran_match:
        result["tahun_lulus"] = f"{tahun_ajaran_match.group(1)}-{tahun_ajaran_match.group(2)}"

    return result

# -------------------------------
# Keputusan per jenjang (ijazah)
# -------------------------------
def extract_keputusan_sma(text):
    normalized_text = re.sub(r'[\n\r]+', ' ', text)
    m = re.search(
        r"(?i)nomor\s*[:\-]?\s*([A-Z0-9./\s-]{3,200}?)\s*(?=Tanggal|Berdasarkan|Dengan|$)",
        normalized_text
    )
    if m:
        return re.sub(r"\s+", "", m.group(1)).strip()
    return ""

def extract_keputusan_sd(text):
    normalized_text = text.replace('\n', ' ').replace('\r', ' ')
    m = re.search(
        r'(?:Keputusan[^:\n]*[:\s])?(\d{2,4}(?:\.\d+)*\/\d+\/\d+(?:\.\d+)*\/\d{4})',
        normalized_text,
        re.IGNORECASE
    )
    return m.group(1).strip() if m else ""

def extract_keputusan_generic(text):
    normalized_text = text.replace('\n', ' ').replace('\r', ' ')
    m = re.search(r"(?i)nomor\s*[:\-]?\s*([A-Z0-9./\s-]{3,200})", normalized_text)
    if m:
        return re.sub(r"\s+", "", m.group(1)).strip()
    return ""

# -------------------------------
# Util kelas (SKL)
# -------------------------------
_ROMAN = {"VII": "7", "VIII": "8", "IX": "9", "X": "10", "XI": "11", "XII": "12"}

def normalize_kelas(kelas_raw):
    if not kelas_raw:
        return ""
    s = kelas_raw.upper().strip()
    s = s[:8]  # batasi panjang agar tidak ambil frasa
    s = s.replace("—", "-").replace("–", "-")
    s = re.sub(r"\s+", "", s)

    # Roman numeral
    m = re.match(r"^(VII|VIII|IX|X|XI|XII)-?([A-Z])$", s)
    if m:
        return f"{_ROMAN[m.group(1)]}{m.group(2)}"

    # Angka + huruf (9E, 9-E, 9 E)
    m = re.match(r"^([1-9]|1[0-2])-?([A-Z])$", s)
    if m:
        return f"{m.group(1)}{m.group(2)}"

    # OCR noise 90-A => 9A
    m = re.match(r"^([1-9])0-?([A-Z])$", s)
    if m:
        return f"{m.group(1)}{m.group(2)}"

    return ""

# -------------------------------
# Extractor SKL
# -------------------------------
def extract_info_skl(text):
    result = {
        "nama": "",
        "nisn": "",
        "tempat_lahir": "",
        "tanggal_lahir": "",
        "kelas": "",
        "no_surat": "",
        "tahun_lulus": ""
    }

    # Nama
    nama_match = re.search(r"Nama\s+Siswa\s*[:\-]?\s*(.+)", text, re.IGNORECASE)
    if nama_match:
        result["nama"] = sanitize_utf8(nama_match.group(1).strip())

    # NISN
    nisn_match = re.search(r"\bNISN\s*[:\-]?\s*(\d{10})", text, re.IGNORECASE)
    if nisn_match:
        result["nisn"] = nisn_match.group(1).strip()

    # TTL
    ttl_match = re.search(r"Tempat[, ]*Tanggal Lahir\s*[:\-]?\s*([\w\s]+),\s*([0-3]?\d[-/ ](?:\d{2}|\w+)[-/ ]\d{4}|[0-3]?\d [A-Za-z]+ \d{4})", text, re.IGNORECASE)
    if ttl_match:
        result["tempat_lahir"] = sanitize_utf8(ttl_match.group(1).strip())
        result["tanggal_lahir"] = ttl_match.group(2).strip()

    # Kelas
    kelas_match = re.search(r"\bKelas\s*[:\-]?\s*([^\n\r]{1,10})", text, re.IGNORECASE)
    if kelas_match:
        result["kelas"] = normalize_kelas(kelas_match.group(1))

    # Nomor Surat
    normalized_text = re.sub(r'[\r\n]+', ' ', text)
    surat_match = re.search(
        r"(?i)\bNomor\s*[:\-]?\s*([A-Z0-9./-]{3,100}?)\s*(?=Nama|Tempat|Kelas|Yang|Mengetahui|Tanggal|$)",
        normalized_text
    )
    if surat_match:
        result["no_surat"] = surat_match.group(1).strip()

    # Tahun
    ta = re.search(r"Tahun\s+Ajaran\s+(\d{4})/(\d{4})", text, re.IGNORECASE)
    if ta:
        result["tahun_lulus"] = f"{ta.group(1)}-{ta.group(2)}"
    else:
        tahun = re.search(r"\b[0-3]?\d\s+[A-Za-z]+\s+(\d{4})", text)
        if tahun:
            result["tahun_lulus"] = tahun.group(1)

    return result

# -------------------------------
# Switch utama
# -------------------------------
def extract_info(text):
    upper_text = text.upper()
    if "SURAT KETERANGAN KELULUSAN" in upper_text or "KETAMATAN" in upper_text or re.search(r"\bSKL\b", upper_text):
        return extract_info_skl(text)

    result = extract_common_fields(text)
    if "SEKOLAH MENENGAH ATAS" in upper_text or re.search(r"\bSMA\b", upper_text):
        result["no_keputusan"] = extract_keputusan_sma(text)
    elif "SEKOLAH DASAR" in upper_text or re.search(r"\bSD\b", upper_text):
        result["no_keputusan"] = extract_keputusan_sd(text)
    elif "SEKOLAH MENENGAH PERTAMA" in upper_text or re.search(r"\bSMP\b", upper_text):
        result["no_keputusan"] = extract_keputusan_sma(text)
    elif "MADRASAH TSANAWIYAH" in upper_text or re.search(r"\bMTS\b", upper_text):
        result["no_keputusan"] = extract_keputusan_sma(text)
    else:
        result["no_keputusan"] = extract_keputusan_generic(text)
    return result

# -------------------------------
# Entry Point
# -------------------------------
if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(1)
    pdf_path = sys.argv[1]
    extracted_text = extract_text_from_pdf(pdf_path)
    info = extract_info(extracted_text)
    print(json.dumps(info, ensure_ascii=False))
