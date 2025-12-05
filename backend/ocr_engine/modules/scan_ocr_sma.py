# /home/jipau/arsip-digital/backend/ocr_engine/modules/scan_ocr_sma.py

import re
import sys
from . import helpers

def debug_log(msg):
    sys.stderr.write(f"[SMA DEBUG] {msg}\n")
    sys.stderr.flush()

def extract(text):
    debug_log("=== MODUL SMA: VERSI FINAL FIX (Strict Anchor Only) ===")
    data = {}
    
    # 1. NISN
    data["nisn"] = helpers.find_nisn(text)

    # ==========================================
    # 2. NAMA (STRICT ANCHOR STRATEGY)
    # ==========================================
    # Kita buang logika tebak-tebakan (candidate name).
    # Kita hanya fokus pada teks di antara "Menyatakan Bahwa" dan "Tempat Lahir".
    
    # Normalisasi teks untuk pencarian posisi (lowercase)
    lower_text = text.lower()
    
    # Kata kunci pembuka (Start Anchor)
    start_keywords = ["menyatakan bahwa", "memberikan ijazah kepada", "identitas siswa", "nama siswa"]
    start_idx = -1
    used_keyword_len = 0
    
    for kw in start_keywords:
        idx = lower_text.find(kw)
        if idx != -1:
            start_idx = idx
            used_keyword_len = len(kw)
            break
            
    # Kata kunci penutup (End Anchor)
    end_keywords = ["tempat, tanggal", "tempat tanggal", "tempat lahir", "nomor induk", "sekolah asal"]
    end_idx = -1
    
    if start_idx != -1:
        # Cari end anchor HANYA setelah start anchor
        search_area = lower_text[start_idx:]
        for kw in end_keywords:
            kw_idx = search_area.find(kw)
            if kw_idx != -1:
                # Absolut index
                end_idx = start_idx + kw_idx
                break
    
    raw_nama = ""
    
    # Jika kedua jangkar ditemukan (Ideal Case)
    if start_idx != -1 and end_idx != -1:
        # Ambil teks di tengah-tengah
        raw_segment = text[start_idx + used_keyword_len : end_idx]
        
        # Bersihkan sampah simbol
        raw_segment = raw_segment.replace(":", "").replace("\n", " ")
        
        # Filter kata-kata blacklist yang mungkin tersisa di segmen ini
        blacklist = ["nama", "siswa", "sekolah", "madrasah", "menengah", "atas", "bahwa", "dengan", "ini", "tahun", "ajaran"]
        
        # Split per kata, ambil yang bukan blacklist
        words = []
        for w in raw_segment.split():
            clean_w = re.sub(r"[^A-Za-z,\.']", "", w) # Hanya huruf, koma, titik, petik
            if len(clean_w) > 1 and clean_w.lower() not in blacklist:
                words.append(clean_w)
        
        raw_nama = " ".join(words)
        
    # Fallback: Jika Start ketemu tapi End tidak ketemu (biasanya karena OCR tempat lahir error)
    # Ambil 1 baris tepat di bawah "Menyatakan Bahwa"
    elif start_idx != -1 and end_idx == -1:
        lines = text.split('\n')
        # Cari baris yang mengandung keyword start tadi
        for i, line in enumerate(lines):
            if any(k in line.lower() for k in start_keywords):
                # Ambil baris sesudahnya (maksimal 2 baris ke bawah)
                if i + 1 < len(lines):
                     candidate = lines[i+1].strip()
                     # Validasi kasar: Bukan angka, bukan header
                     if not re.search(r"\d", candidate) and "REPUBLIK" not in candidate.upper():
                         raw_nama = candidate
                break

    # Final Cleaning
    data["nama"] = helpers.clean_str(raw_nama)
    
    # Safety Valve: Jika hasil nama masih mengandung kata-kata header fatal
    if any(x in data["nama"].upper() for x in ["REPUBLIK", "INDONESIA", "KEMENTERIAN", "PENDIDIKAN", "IJAZAH"]):
        data["nama"] = ""

    # ==========================================
    # 3. TEMPAT TANGGAL LAHIR
    # ==========================================
    ttl_match = re.search(r"(?:tempat[, ]+tanggal lahir).*?[:\.]\s*([A-Za-z\s]+,?\s*\d{1,2}\s+[A-Za-z]+\s+\d{4})", text, re.IGNORECASE)
    
    if ttl_match:
        full_ttl = ttl_match.group(1)
        if "," in full_ttl:
            parts = full_ttl.split(",")
            data["tempat_lahir"] = helpers.clean_str(parts[0])
            data["tanggal_lahir"] = helpers.clean_str(",".join(parts[1:]))
        else:
            parts = full_ttl.split()
            if len(parts) > 3:
                data["tempat_lahir"] = parts[0]
                data["tanggal_lahir"] = " ".join(parts[1:])
            else:
                data["tempat_lahir"], data["tanggal_lahir"] = helpers.find_ttl(text)
    else:
        data["tempat_lahir"], data["tanggal_lahir"] = helpers.find_ttl(text)

    # ==========================================
    # 4. TAHUN LULUS & METADATA
    # ==========================================
    data["tahun_lulus"] = helpers.find_tahun_lulus(text)
    data["nama_sekolah"], data["npsn"] = helpers.find_sekolah_npsn(text)
    
    # ==========================================
    # 5. NOMOR IJAZAH
    # ==========================================
    match_dn = re.search(r"(DN-[A-Z0-9]{2,5}\s+[A-Za-z0-9\/\-]+)", text, re.IGNORECASE)
    match_digit = re.search(r"\b(\d{13,25})\b", text)
    
    raw_no = ""
    if match_dn: raw_no = match_dn.group(1)
    elif match_digit: raw_no = match_digit.group(1)
    
    data["no_ijazah"] = helpers.clean_no_ijazah_junk(raw_no)
    debug_log(f"No Ijazah: {data['no_ijazah']}")

    # ==========================================
    # 6. NOMOR KEPUTUSAN
    # ==========================================
    match_sk_direct = re.search(r"(\d{2,5}[\.:]\d{2,5}.*?\/20\d{2})", text, re.DOTALL)
    
    raw_sk = ""
    if match_sk_direct:
        raw_sk = match_sk_direct.group(1).strip()
    else:
        match_fallback = re.search(r"(?:Keputusan|Nomor)\s*[:\.]?\s*(\d+[\.\d]*\/[\w\.\/\-\s]+)", text, re.IGNORECASE)
        if match_fallback: raw_sk = match_fallback.group(1).strip()

    if raw_sk:
        raw_sk = re.sub(r"\s+", " ", raw_sk)
        
        # Cutoff text after year
        match_year = re.search(r"\/20\d{2}", raw_sk)
        if match_year:
            end_pos = match_year.end()
            raw_sk = raw_sk[:end_pos] 

        # Clean Typo
        raw_sk = raw_sk.replace("SIN kista", "SK").replace("SIN Kista", "SK")
        raw_sk = raw_sk.replace("“", "").replace("”", "").replace('"', "")
        raw_sk = re.sub(r"(\d):(\d)", r"\1.\2", raw_sk)
        
        # Remove spaces as requested
        data["no_keputusan"] = helpers.clean_str(raw_sk).replace(" ", "")
    else:
        data["no_keputusan"] = ""

    debug_log(f"No SK: {data.get('no_keputusan', '')}")
             
    return data
