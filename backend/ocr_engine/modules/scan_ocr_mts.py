# backend/ocr_engine/modules/scan_ocr_mts.py

import re
from . import helpers

def extract(text):
    data = {}
    
    # --- 1. NOMOR IJAZAH ---
    # Pola: "No. Ijazah : MTs-IKM 25 ..."
    match_no = re.search(r"(?:No\.?|Nomor)\s*Ijazah\s*[:\.]\s*(MTs-[A-Z0-9\s\/\-]+)", text, re.IGNORECASE)
    if match_no:
        data["no_ijazah"] = helpers.clean_str(match_no.group(1))
    else:
        # Fallback cari "MTs-..." langsung
        direct = re.search(r"\bMTs-[A-Z0-9\s]+", text)
        data["no_ijazah"] = helpers.clean_str(direct.group(0)) if direct else ""

    # --- 2. NAMA SISWA (CRITICAL FIX) ---
    # Coba cari pola "menyatakan bahwa... <Newline> NAMA"
    match_newline = re.search(r"(?:menyatakan bahwa|memberikan ijazah kepada)\s*[:\.]?\s*\n+\s*([A-Z\s\.'\-]+)\n", text, re.IGNORECASE)
    
    # Coba cari pola Tabel: Angka urut, lalu Nama, lalu NISN
    # Contoh: "1 SYAMIL MAKARIMIL ISLAM 0068963788"
    match_table = re.search(r"(?:\n|^)\s*\d+\s+([A-Z\s\.'\-]{3,50})\s+\d{9,10}", text)

    if match_newline and helpers.validate_name(match_newline.group(1)):
        data["nama"] = helpers.clean_str(match_newline.group(1))
    elif match_table:
        data["nama"] = helpers.clean_str(match_table.group(1))
    else:
        data["nama"] = helpers.find_nama_general(text)

    # --- 3. NISN ---
    match_nisn = re.search(r"(?:NISN|Nomor Induk Siswa Nasional).*?[:\.]\s*(\d{9,10})", text, re.IGNORECASE | re.DOTALL)
    data["nisn"] = match_nisn.group(1) if match_nisn else helpers.find_nisn(text)

    # --- 4. TEMPAT TANGGAL LAHIR ---
    data["tempat_lahir"], data["tanggal_lahir"] = helpers.find_ttl(text)

    # --- 5. NOMOR KEPUTUSAN (SK) ---
    # Format: 51.2.05/325/SK/VI/2025
    sk_pattern = r"(\d+[\.\d]*\/[\w\/\.\-]+\/\d{4})"
    match_sk = re.search(r"(?:Nomor|Keputusan).*?[:\s]" + sk_pattern, text, re.IGNORECASE | re.DOTALL)
    if match_sk:
        data["no_keputusan"] = helpers.clean_str(match_sk.group(1))
    else:
        # Cari raw pattern SK
        match_raw_sk = re.search(sk_pattern, text)
        data["no_keputusan"] = helpers.clean_str(match_raw_sk.group(1)) if match_raw_sk else ""

    # --- 6. TAHUN LULUS ---
    match_tp = re.search(r"(?:Tahun Pelajaran)\s*(\d{4})/(\d{4})", text, re.IGNORECASE)
    if match_tp:
        data["tahun_lulus"] = f"{match_tp.group(1)}/{match_tp.group(2)}"
    else:
        # Cari tahun tanda tangan (Tahun Terakhir - 1 / Tahun Terakhir)
        years = re.findall(r"\b20\d{2}\b", text[-500:])
        if years:
            yr = int(years[-1])
            data["tahun_lulus"] = f"{yr-1}/{yr}"
        else:
            data["tahun_lulus"] = helpers.find_tahun_lulus(text)

    # Metadata
    data["nama_sekolah"], data["npsn"] = helpers.find_sekolah_npsn(text)

    return data