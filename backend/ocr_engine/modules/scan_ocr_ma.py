# /home/jipau/arsip-digital/backend/ocr_engine/modules/scan_ocr_ma.py

import re
import sys
from . import helpers

def debug_log(msg):
    sys.stderr.write(f"[MA DEBUG] {msg}\n")
    sys.stderr.flush()

def extract(text):
    debug_log("=== MODUL MA: VERSI FINAL REVISI 9 (Fix Double SK) ===")
    data = {}
    
    # 1. NISN (JANGKAR UTAMA)
    data["nisn"] = helpers.find_nisn(text)

    # ==========================================
    # 2. TEMPAT TANGGAL LAHIR
    # ==========================================
    ttl_match = re.search(r"(?:Tempat.*?Lahir).*?[:\.]?\s*\n\s*([A-Z\s,]+[\w\s]+\d{4})", text, re.IGNORECASE)
    if not ttl_match:
        ttl_match = re.search(r"(?:Tempat.*?Lahir).*?[:\.]\s*([A-Z][A-Za-z\s\.,]+[\w\s]+\d{4})", text, re.IGNORECASE)

    if ttl_match:
        raw_ttl = ttl_match.group(1)
        parts = raw_ttl.split(',')
        if len(parts) > 1:
            tgl_part = parts[1].strip()
            # Fix Typo Angka & Bulan
            tgl_part = tgl_part.replace("OT", "07").replace("OI", "01").replace("Ol", "01").replace("S ", "5 ").replace("O", "0")
            tgl_part = tgl_part.replace("Jull", "Juli").replace("Jul", "Juli").replace("Agst", "Agustus").replace("Pebruari", "Februari")
            data["tempat_lahir"] = helpers.clean_str(parts[0])
            data["tanggal_lahir"] = helpers.clean_str(tgl_part)
        else:
            data["tempat_lahir"] = helpers.clean_str(raw_ttl)
            data["tanggal_lahir"] = ""
    else:
        data["tempat_lahir"], data["tanggal_lahir"] = helpers.find_ttl(text)

    # ==========================================
    # 3. NAMA (STRATEGI KANDIDAT TERPANJANG + CLEANING EXTRA)
    # ==========================================
    lines = text.split('\n')
    anchor_index = -1
    
    for i, line in enumerate(lines):
        upper = line.upper()
        if (data["nisn"] and data["nisn"] in line) or "NISN" in upper or "NOMOR INDUK" in upper or ("TEMPAT" in upper and "LAHIR" in upper):
            anchor_index = i
            break
            
    best_candidate = ""
    
    # Jika ketemu jangkar, scan 8 baris ke ATAS
    if anchor_index > 0:
        for j in range(1, 9):
            if anchor_index - j >= 0:
                raw_line = lines[anchor_index - j].strip()
                
                # 1. Hapus semua karakter NON-HURUF (Angka, Titik, Koma, Kutip dibuang)
                clean_only_letters = re.sub(r"[^A-Z\s]", "", raw_line.upper()).strip()
                
                # 2. Hapus 1 huruf tunggal di depan (S DANAR -> DANAR)
                clean_only_letters = re.sub(r"^[A-Z]\s+", "", clean_only_letters)
                
                # Filter Blacklist
                bad_words = ["MENYATAKAN", "BAHWA", "IDENTITAS", "SISWA", "MADRASAH", "KEMENTERIAN", "AGAMA", "REPUBLIK", "IJAZAH", "TAHUN", "PELAJARAN"]
                if any(w in clean_only_letters for w in bad_words):
                    continue
                
                # Filter Panjang Minimal
                if len(clean_only_letters) < 3:
                    continue
                
                # Pilih yang TERPANJANG
                if len(clean_only_letters) > len(best_candidate):
                    best_candidate = clean_only_letters

    data["nama"] = helpers.clean_str(best_candidate)
    
    # Fallback terakhir
    if not data["nama"]:
        best_candidate = ""
        for i in range(min(len(lines), 20)):
            clean = re.sub(r"[^A-Z\s]", "", lines[i].upper()).strip()
            clean = re.sub(r"^[A-Z]\s+", "", clean) 
            bad = ["MENYATAKAN", "KEMENTERIAN", "AGAMA", "REPUBLIK", "IJAZAH", "MADRASAH", "LULUS", "TAHUN"]
            if len(clean) > 3 and not any(w in clean for w in bad):
                 if len(clean) > len(best_candidate):
                     best_candidate = clean
        data["nama"] = best_candidate

    # ==========================================
    # 4. TAHUN LULUS & METADATA
    # ==========================================
    data["tahun_lulus"] = helpers.find_tahun_lulus(text)
    data["nama_sekolah"], data["npsn"] = helpers.find_sekolah_npsn(text)
    
    # ==========================================
    # 5. NOMOR IJAZAH
    # ==========================================
    match_strict = re.search(r"(MA-[A-Z0-9]{3,5})\s+(\d{2})\s+(\d{8,15})", text, re.IGNORECASE)
    raw_no = ""
    if match_strict:
        raw_no = f"{match_strict.group(1)} {match_strict.group(2)} {match_strict.group(3)}"
    else:
        match_loose = re.search(r"(MA-[A-Z0-9\-\/]+[^\n]*)", text, re.IGNORECASE)
        if match_loose: raw_no = match_loose.group(1)

    raw_no = raw_no.upper().replace("4KM", "IKM").replace("1KM", "IKM").replace("|KM", "IKM").replace("JIKM", "IKM")
    data["no_ijazah"] = helpers.clean_no_ijazah_junk(raw_no)
    debug_log(f"No Ijazah Fixed: {data['no_ijazah']}")

    # ==========================================
    # 6. NOMOR KEPUTUSAN
    # ==========================================
    match_sk = re.search(r"(\d{2,4}[\.:]\d{2,5}.*?\/20\d{2})", text, re.DOTALL)
    
    raw_sk = ""
    if match_sk:
        raw_sk = match_sk.group(1).strip()
    else:
        match_nomor = re.search(r"(?:Nomor|Keputusan)\s*[:\.]?\s*(\d+[\.\d]*\/[\w\.\/\-\s]+)", text, re.IGNORECASE)
        if match_nomor: raw_sk = match_nomor.group(1).strip()

    if raw_sk:
        raw_sk = re.sub(r"\s+", " ", raw_sk)
        
        # Urutan Fix Penting
        raw_sk = raw_sk.replace("M4", "MA").replace("M4A", "MAA")
        raw_sk = re.sub(r"(\d)([A-Z])", r"\1/\2", raw_sk) 
        raw_sk = re.sub(r"(\d)\s*(MA)", r"\1/\2", raw_sk)

        raw_sk = raw_sk.replace("MAAA", "MAA")
        raw_sk = raw_sk.replace("SIN kista", "SK").replace("SIN Kista", "SK")
        raw_sk = raw_sk.replace("“", "").replace("”", "").replace('"', "")
        raw_sk = raw_sk.replace("8: To", "SK").replace("8:To", "SK")
        raw_sk = re.sub(r"(\d):(\d)", r"\1.\2", raw_sk)
        
        # [FIX] Hapus Double SK (seperti "SK. SK.", "SK/SK", "SK SK")
        # Ini akan mengubah "MAA- SK. SK.KELULUSAN" menjadi "MAA- SK.KELULUSAN"
        raw_sk = re.sub(r"SK[\s\.\/]+SK", "SK", raw_sk, flags=re.IGNORECASE)

        # [FIX] Hapus spasi setelah tanda strip agar rapi (MAA- SK -> MAA-SK)
        raw_sk = raw_sk.replace("- SK", "-SK").replace("- ", "-")

        data["no_keputusan"] = helpers.clean_str(raw_sk)
    else:
        data["no_keputusan"] = ""

    debug_log(f"No SK Fixed: {data.get('no_keputusan', '')}")
             
    return data