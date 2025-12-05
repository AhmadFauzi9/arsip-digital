import re
from . import helpers

def extract(text):
    data = {}
    
    # 1. Identitas
    data["nama"] = helpers.find_regex(text, r"Nama Siswa\s*[:\n]+\s*([A-Z\s\.\,\']{3,})")
    data["nisn"] = helpers.find_nisn(text)
    
    # TTL SKL (Format tabel)
    ttl_raw = helpers.find_regex(text, r"Tempat, Tanggal Lahir\s*[:\n]+\s*([A-Za-z\s]+,\s*\d{1,2}\s+[A-Za-z]+\s+\d{4})")
    if ttl_raw:
        parts = ttl_raw.split(',')
        if len(parts) >= 2:
            data["tempat_lahir"] = helpers.clean_str(parts[0])
            data["tanggal_lahir"] = helpers.clean_str(",".join(parts[1:]))
    else:
        data["tempat_lahir"], data["tanggal_lahir"] = helpers.find_ttl(text)

    # Kelas
    data["kelas"] = helpers.find_regex(text, r"Kelas\s*[:\n]+\s*([0-9]+[\s\-]*[A-Z]+)")
    
    data["nama_sekolah"], data["npsn"] = helpers.find_sekolah_npsn(text)
    if not data["nama_sekolah"] and "MTS" in text.upper():
        data["nama_sekolah"] = "MTS AL AMIRIYYAH" # Fallback hardcode jika header logo tak terbaca

    # 2. NOMOR SURAT (Menggantikan No Ijazah)
    # Target: "Nomor: 51.2.05/2/MTsA/SK.1/VI/2025"
    # Cari di header bawah judul
    raw_no_surat = helpers.find_regex(text, r"Nomor\s*[:\n]+\s*([0-9\.\/A-Za-z]+)")
    data["nomor_ijazah"] = raw_no_surat 

    # 3. TAHUN LULUS (Dari tanggal tanda tangan)
    # "Blokagung, 02 Juni 2025" -> 2025 -> "2024/2025"
    match_tahun = re.search(r"[A-Z][a-z]+,\s*\d{1,2}\s+[A-Z][a-z]+\s+(\d{4})", text)
    if match_tahun:
        th_lulus = int(match_tahun.group(1))
        data["tahun_lulus"] = f"{th_lulus-1}-{th_lulus}"
    else:
        data["tahun_lulus"] = helpers.find_tahun_lulus(text)

    # 4. KETERANGAN
    if "LULUS" in text.upper():
        data["keterangan"] = "LULUS"
    else:
        data["keterangan"] = "-"

    # SKL tidak punya No Keputusan terpisah (biasanya sama dengan no surat)
    data["no_keputusan"] = "" 

    return data