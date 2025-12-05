# /home/jipau/arsip-digital/backend/ocr_engine/modules/scan_ocr_sma.py

import re
from . import helpers

def extract(text):
    data = {}
    
    data["nisn"] = helpers.find_nisn(text)
    data["nama"] = helpers.find_nama_general(text)
    data["tempat_lahir"], data["tanggal_lahir"] = helpers.find_ttl(text)
    data["nama_sekolah"], data["npsn"] = helpers.find_sekolah_npsn(text)
    data["tahun_lulus"] = helpers.find_tahun_lulus(text)
    
    # 2. NOMOR IJAZAH (SMA seringkali murni angka panjang atau DN-...)
    # Target: "131202506924064"
    
    # Regex 1: Cari setelah label "No. Ijazah" (Bisa angka, bisa DN-)
    raw_no = helpers.find_regex(text, r"(?:No\.?|Nomor)\s*Ijazah.*[:\.]\s*([A-Za-z0-9\-\/\s]+)")
    
    # Regex 2 (Fallback): Cari deretan angka 13-20 digit (Khas SMA format baru)
    if not raw_no or len(raw_no) < 5:
        match_long_digit = re.search(r"(?:No\.?|Nomor)\s*Ijazah.*[:\.]\s*(\d{13,20})", text, re.IGNORECASE)
        if match_long_digit:
            raw_no = match_long_digit.group(1)
        else:
            # Fallback 3: Cari angka 15 digit berdiri sendiri jika label tidak terbaca
            match_brutal = re.search(r"\b\d{15}\b", text)
            if match_brutal:
                raw_no = match_brutal.group(0)

    data["no_ijazah"] = helpers.clean_no_ijazah_junk(raw_no)
    
    # 3. NOMOR KEPUTUSAN (Greedy Search SMA - Logika ocrScan.py)
    # Target: "51.2.07/136/SMADA/A.1/V/2025"
    # Cari baris yang diawali "Nomor" di bagian bawah dokumen
    
    sk_match = re.search(r"(?:Nomor|No\.)\s*[:\.]\s*([0-9\./A-Za-z\-]{10,100})", text, re.IGNORECASE)
    data["no_keputusan"] = ""
    
    if sk_match:
        raw_line = sk_match.group(1)
        # Filter dasar: Harus ada "/" atau "."
        if ("/" in raw_line or "." in raw_line) and "DN-" not in raw_line:
            data["no_keputusan"] = helpers.clean_sk_junk(raw_line)
    
    # Fallback iterasi baris (Jika Greedy gagal)
    if not data["no_keputusan"]:
        sk_lines = re.findall(r"(?:Nomor|No\.)\s*[:\.]?\s*([^\n]+)", text, re.IGNORECASE)
        for line in sk_lines:
            cl = helpers.clean_str(line)
            if any(c.isdigit() for c in cl) and ("/" in cl or "." in cl) and "DN-" not in cl:
                data["no_keputusan"] = helpers.clean_sk_junk(cl)
                break

    return data