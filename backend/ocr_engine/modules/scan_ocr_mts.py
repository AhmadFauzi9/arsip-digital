# backend/ocr_engine/modules/scan_ocr_mts.py

import re
import sys
from . import helpers

def debug_log(msg):
    sys.stderr.write(f"[MTS DEBUG] {msg}\n")
    sys.stderr.flush()

def extract(text):
    debug_log("=== MODUL MTS: VERSI FINAL (Fix Tanggal Lahir Julii) ===")
    data = {}
    
    # ==========================================
    # 1. NISN (JANGKAR UTAMA)
    # ==========================================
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
            
            # [FIX] Fix Typo Angka (0 -> O, dll)
            tgl_part = tgl_part.replace("OT", "07").replace("OI", "01").replace("Ol", "01").replace("S ", "5 ").replace("O", "0")
            
            # [FIX UTAMA] Perbaikan Bulan menggunakan Regex (Lebih Aman)
            # \bJul[a-z]* artinya: Kata diawali Jul diikuti huruf apapun, ganti jadi Juli
            # Ini menangani: Jul, Jull, Julii, July -> Juli
            tgl_part = re.sub(r'\bJul[a-z]*', 'Juli', tgl_part, flags=re.IGNORECASE)
            tgl_part = re.sub(r'\bAg[a-z]*', 'Agustus', tgl_part, flags=re.IGNORECASE) # Agst, Ags -> Agustus
            tgl_part = re.sub(r'\bPeb[a-z]*', 'Februari', tgl_part, flags=re.IGNORECASE) # Pebruari -> Februari
            tgl_part = re.sub(r'\bMel\b', 'Mei', tgl_part, flags=re.IGNORECASE) # Typo Mel -> Mei
            
            data["tempat_lahir"] = helpers.clean_str(parts[0])
            data["tanggal_lahir"] = helpers.clean_str(tgl_part)
        else:
            data["tempat_lahir"] = helpers.clean_str(raw_ttl)
            data["tanggal_lahir"] = ""
    else:
        data["tempat_lahir"], data["tanggal_lahir"] = helpers.find_ttl(text)

    # ==========================================
    # 3. NAMA (STRATEGI JANGKAR NISN + CLEANING)
    # ==========================================
    lines = text.split('\n')
    nisn_index = -1
    
    for i, line in enumerate(lines):
        if (data["nisn"] and data["nisn"] in line) or "NISN" in line.upper() or "NOMOR INDUK" in line.upper():
            nisn_index = i
            break
            
    candidate_nama = ""
    
    if nisn_index > 0:
        for j in range(1, 6):
            if nisn_index - j >= 0:
                raw_line = lines[nisn_index - j].strip()
                # Hapus angka urut/simbol di depan
                clean_line = re.sub(r"^[\d\.\-\s:]+", "", raw_line)
                
                # Filter Validasi
                if len(clean_line) > 2 and clean_line.isupper() and not any(char.isdigit() for char in clean_line):
                     bad_words = ["MENYATAKAN", "BAHWA", "IDENTITAS", "SISWA", "MADRASAH", "KEMENTERIAN"]
                     if not any(w in clean_line for w in bad_words):
                         candidate_nama = clean_line
                         break 

    # Fallback ke Brute Force jika gagal
    if not candidate_nama:
        best_candidate = ""
        for i in range(min(len(lines), 20)):
            clean = re.sub(r"[^A-Z\s]", "", lines[i].upper()).strip()
            clean = re.sub(r"^[A-Z]\s+", "", clean) 
            bad = ["MENYATAKAN", "KEMENTERIAN", "AGAMA", "REPUBLIK", "IJAZAH", "MADRASAH", "LULUS", "TAHUN"]
            if len(clean) > 3 and not any(w in clean for w in bad):
                 if len(clean) > len(best_candidate):
                     best_candidate = clean
        candidate_nama = best_candidate

    data["nama"] = helpers.clean_str(candidate_nama)
    if len(data["nama"]) < 3: data["nama"] = ""

    # ==========================================
    # 4. TAHUN LULUS & METADATA
    # ==========================================
    data["tahun_lulus"] = helpers.find_tahun_lulus(text)
    data["nama_sekolah"], data["npsn"] = helpers.find_sekolah_npsn(text)
    
    # ==========================================
    # 5. NOMOR IJAZAH (MTS SPECIFIC)
    # ==========================================
    # Pola MTs: MTs-IKM ...
    match_strict = re.search(r"(MTs-[A-Z0-9]{3,5})\s+(\d{2})\s+(\d{8,15})", text, re.IGNORECASE)
    raw_no = ""
    if match_strict:
        raw_no = f"{match_strict.group(1)} {match_strict.group(2)} {match_strict.group(3)}"
    else:
        match_loose = re.search(r"(MTs-[A-Z0-9\-\/]+[^\n]*)", text, re.IGNORECASE)
        if match_loose: raw_no = match_loose.group(1)

    # Clean junk
    data["no_ijazah"] = helpers.clean_no_ijazah_junk(raw_no)
    debug_log(f"No Ijazah: {data['no_ijazah']}")

    # ==========================================
    # 6. NOMOR KEPUTUSAN (MTS SPECIFIC)
    # ==========================================
    # MTs SK biasanya: 51.2.05/325/SK/VI/2025
    # Gunakan Regex Greedy sampai tahun agar tidak terpotong
    match_sk = re.search(r"(\d+[\.\d]*\/[\w\/\.\-]+\/\d{4})", text, re.DOTALL)
    
    raw_sk = ""
    if match_sk:
        raw_sk = match_sk.group(1).strip()
    else:
        # Fallback Greedy
        match_greedy = re.search(r"(\d{2,4}[\.:]\d{2,5}.*?\/20\d{2})", text, re.DOTALL)
        if match_greedy: raw_sk = match_greedy.group(1).strip()

    if raw_sk:
        raw_sk = re.sub(r"\s+", " ", raw_sk)
        data["no_keputusan"] = helpers.clean_str(raw_sk)
    else:
        data["no_keputusan"] = ""

    debug_log(f"No SK: {data.get('no_keputusan', '')}")
              
    return data