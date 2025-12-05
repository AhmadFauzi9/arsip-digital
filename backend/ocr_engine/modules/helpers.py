# backend/ocr_engine/modules/helpers.py

import re

def clean_str(s):
    if not s: return ""
    s = s.replace("|", "").replace("_", "").replace("!", "").replace("?", "").strip()
    s = s.rstrip(".,")
    return re.sub(r'\s+', ' ', s)

def clean_no_ijazah_junk(raw_no):
    if not raw_no: return ""
    # Split kata sambung yang mungkin nempel
    split_regex = r"(?i)\s+(?:dengan|ini|menyatakan|bahwa|tahun|memberikan|kepada|nomor|nomer|tgl|tanggal|kementerian|republik|pendidikan|sta\b)"
    parts = re.split(split_regex, raw_no)
    candidate = parts[0].strip()
    
    if len(candidate) > 35:
        candidate = candidate[:35]

    candidate = re.sub(r"\s+[a-z\s]+$", "", candidate)
    
    # Hapus suffix setelah digit terakhir
    last_digit_idx = -1
    for i in range(len(candidate) - 1, -1, -1):
        if candidate[i].isdigit():
            last_digit_idx = i
            break
    if last_digit_idx != -1:
        suffix = candidate[last_digit_idx+1:]
        if re.search(r"[A-Za-z]", suffix):
            candidate = candidate[:last_digit_idx+1]
            
    return candidate.strip()

def clean_sk_junk(raw_sk):
    if not raw_sk: return ""
    if any(x in raw_sk.upper() for x in ["NISN", "INDUK", "SISWA", "NASIONAL", "IJAZAH"]):
        return ""
    result = re.split(r"(?i)\s+(?:tentang|tanggal|tahun|yang\s+bertanda)", raw_sk)[0].strip()
    result = re.sub(r"^[:\.\-\s]+", "", result)
    return result

def find_regex(text, pattern):
    # PERBAIKAN UTAMA: Tambah re.DOTALL agar titik (.) bisa tembus baris baru
    match = re.search(pattern, text, re.IGNORECASE | re.MULTILINE | re.DOTALL)
    if match: return clean_str(match.group(1))
    return ""

def find_nisn(text):
    val = find_regex(text, r"(?:NISN|Nomor Induk Siswa Nasional).*?(\d{9,10})")
    if not val:
        candidates = re.findall(r"\b(\d{10})\b", text)
        for cand in candidates:
            if not cand.startswith("202"): 
                val = cand
                break
    return val

def find_ttl(text):
    # Cari format: Tempat, dd Bulan yyyy
    raw = find_regex(text, r"(?:Tempat.*?Lahir).*?([A-Z][a-zA-Z\s\.]+\s*,\s*\d{1,2}.*?\d{4})")
    if raw:
        parts = raw.split(',')
        if len(parts) >= 2:
            return clean_str(parts[0]), clean_str(",".join(parts[1:]))
    return "", ""

def find_tahun_lulus(text):
    match = re.search(r"(?:Ajaran|Pelajaran)\s*(\d{4})/(\d{4})", text, re.IGNORECASE)
    if match: return f"{match.group(1)}/{match.group(2)}"
    dates = re.findall(r"\d{4}", text[-600:]) # Cari di bawah dokumen
    if dates:
        yr = int(dates[-1])
        return f"{yr-1}/{yr}"
    return ""

def validate_name(candidate):
    if not candidate: return ""
    upper = candidate.upper()
    blacklist = ["KEMENTERIAN", "PENDIDIKAN", "AGAMA", "SEKOLAH", "MADRASAH", "IJAZAH", "TAHUN", "LULUS", "KEPALA", "DINAS", "YAYASAN"]
    if len(candidate) < 3: return ""
    if re.search(r"\d", candidate): return ""
    if any(b in upper for b in blacklist): return ""
    return clean_str(candidate)

def find_nama_general(text):
    match = re.search(r"(?:menyatakan bahwa|memberikan ijazah kepada|nama siswa)\s*[:\n\r]+\s*([^\n]+)", text, re.IGNORECASE | re.MULTILINE)
    if match:
        return validate_name(clean_str(match.group(1)))
    return ""

def find_sekolah_npsn(text):
    sekolah = find_regex(text, r"(?:Satuan Pendidikan|Madrasah Asal|Sekolah Asal).*?[:\n]\s*([A-Z\s\.\-]+)")
    npsn = find_regex(text, r"(?:NPSN|Nomor Pokok Sekolah Nasional).*?[:\n]\s*(\d{8})")
    return clean_str(sekolah), clean_str(npsn)