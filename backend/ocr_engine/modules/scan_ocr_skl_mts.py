import re
from . import helpers

def extract(text):
    data = {}
    
    # 1. Identitas
    # Mengambil nama dengan batas yang ketat agar tidak "bocor" ke baris bawahnya
    # Stop saat ketemu: "Tempat", "NISN", "Kelas", atau Baris Baru
    nama_match = helpers.find_regex(text, r"Nama Siswa\s*[:\n]+\s*(.*?)(?=\s*Tempat|\s*NISN|\s*Kelas|\n|$)")
    
    if nama_match:
        # Bersihkan sisa-sisa tanda baca atau spasi di ujung
        data["nama"] = re.sub(r"[\.,\s]+$", "", nama_match).strip()
    else:
        # Fallback split manual jika regex gagal
        raw_full = helpers.find_regex(text, r"Nama Siswa\s*[:\n]+\s*([A-Z\s\.\,\'a-z]+)")
        if raw_full:
            # Potong paksa jika ada kata "Tempat"
            data["nama"] = re.split(r"\s+Tempat", raw_full, flags=re.IGNORECASE)[0].strip()
        else:
            data["nama"] = ""

    data["nisn"] = helpers.find_nisn(text)
    
    # TTL SKL (Format tabel kadang menempel)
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
    
    # Sekolah
    data["nama_sekolah"], data["npsn"] = helpers.find_sekolah_npsn(text)
    if not data["nama_sekolah"] and "MTS" in text.upper():
        data["nama_sekolah"] = "MTS AL AMIRIYYAH" 

    # 2. NOMOR SURAT (Menggantikan No Ijazah)
    raw_no_surat = helpers.find_regex(text, r"Nomor\s*[:\n]+\s*([0-9\.\/A-Za-z]+)")
    data["nomor_ijazah"] = raw_no_surat 

    # 3. TAHUN LULUS - PERBAIKAN DI SINI
    # Hapus logika hitung otomatis dari tanggal tanda tangan.
    # Hanya ambil jika tertulis EKSPLISIT "Tahun Pelajaran 20xx/20xx"
    # Regex: Mencari "Tahun Pelajaran" diikuti angka 4 digit
    match_tp = re.search(r"Tahun\s+(?:Pelajaran|Ajaran)\s*[:\n\s]*(\d{4})[\/\-](\d{4})", text, re.IGNORECASE)
    
    if match_tp:
        # Jika ada tertulis di dokumen, ambil.
        data["tahun_lulus"] = f"{match_tp.group(1)}-{match_tp.group(2)}"
    else:
        # Jika tidak tertulis, KOSONGKAN.
        # Jangan menebak dari tanggal surat. Biarkan Form Controller yang menangani.
        data["tahun_lulus"] = ""

    # 4. KETERANGAN
    # Kosongkan agar input Form Manual yang dipakai (karena prioritas OCR > Form)
    data["keterangan"] = ""

    # SKL tidak punya No Keputusan
    data["no_keputusan"] = "" 

    # Explicit Definition
    data["jenis_dokumen"] = "SKL"

    return data