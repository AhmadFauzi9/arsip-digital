# backend/ocr_engine/main_controller.py

import sys
import json
import re
import os
import argparse
import io
import utils

# --- IMPORT MODULES ---
try:
    from modules import scan_ocr_ma, scan_ocr_mts, scan_ocr_sma, scan_ocr_skl_mts
except Exception as e:
    print(json.dumps({"jenjang_pendidikan": "ERROR", "raw_text": f"Import Error: {str(e)}"}))
    sys.exit(0)

def debug_log(msg):
    sys.stderr.write(f"[PYTHON] {msg}\n")
    sys.stderr.flush()

def detect_jenjang(raw_text):
    upper = raw_text.upper()
    debug_log(f"Header Check (100 chars): {upper[:100].replace(chr(10), ' ')}")

    if "SURAT KETERANGAN LULUS" in upper or "SKL" in upper: return "SKL"
    if re.search(r"(MA|MAS|MAN|MAK|ALIYAH|MADRASAH ALIYAH)", upper): return "MA"
    # Update Regex MTS: Tangkap MTs-IKM juga
    elif re.search(r"(MTS|MTSS|MTSN|TSANAWIYAH|MADRASAH TSANAWIYAH)", upper): return "MTS"
    elif re.search(r"(SMA|SMAS|SMAN|MENENGAH ATAS)", upper): return "SMA"
    elif re.search(r"(SMK|SMKS|SMKN|KEJURUAN)", upper): return "SMK"
    elif re.search(r"(SMP|SMPS|SMPN)", upper): return "SMP"
    elif re.search(r"(SD|SDS|SDN|MI|MIS|MIN)", upper): return "SD"
    return "UNKNOWN"

def standardize_output(data, jenjang, raw_text):
    # Mapping Data agar sesuai Struct Go `OCRResult`
    return {
        "jenjang_pendidikan": jenjang,     # Struct: JenjangPendidikan
        "nomor_ijazah": data.get("no_ijazah", ""),
        "nama_siswa": data.get("nama", ""),
        "nisn": data.get("nisn", ""),
        "tempat_lahir": data.get("tempat_lahir", ""),
        "tanggal_lahir": data.get("tanggal_lahir", ""),
        "nomor_keputusan": data.get("no_keputusan", ""),
        "tahun_lulus": data.get("tahun_lulus", ""),
        "nama_sekolah": data.get("nama_sekolah", ""),
        "npsn": data.get("npsn", ""),
        "kelas": data.get("kelas", ""),
        "keterangan": data.get("keterangan", "LULUS"),
        "confidence_score": 0.95,
        "raw_text": raw_text[:300].replace('\n', ' ')
    }

def main():
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8')

    parser = argparse.ArgumentParser()
    parser.add_argument("image_path", help="Path file PDF")
    args = parser.parse_args()

    try:
        if not os.path.exists(args.image_path):
            raise FileNotFoundError(f"File not found")

        raw_text = utils.get_text_from_pdf(args.image_path)
        jenjang = detect_jenjang(raw_text)
        debug_log(f"Jenjang Awal: {jenjang}")

        # Logic SKL MTs
        if "SKL" in jenjang or "SURAT KETERANGAN" in raw_text.upper():
            if "MTS" in raw_text.upper(): jenjang = "SKL_MTS"
            else: jenjang = "SKL"

        extracted = {}
        # Routing Module
        if jenjang == "MA":
            debug_log("Masuk Modul MA...")
            extracted = scan_ocr_ma.extract(raw_text)
        elif jenjang == "MTS": extracted = scan_ocr_mts.extract(raw_text)
        elif jenjang == "SMA": extracted = scan_ocr_sma.extract(raw_text)
        elif jenjang in ["SKL", "SKL_MTS"]: extracted = scan_ocr_skl_mts.extract(raw_text)
        else:
            # Fallback
            if "/SK/" in raw_text or "KEMENAG" in raw_text.upper():
                extracted = scan_ocr_mts.extract(raw_text)
                jenjang = "MTS"
            else:
                try: extracted = scan_ocr_sma.extract(raw_text)
                except: pass

        debug_log(f"Raw Extracted: {json.dumps(extracted, ensure_ascii=False)}")
        
        final_json = standardize_output(extracted, jenjang, raw_text)
        
        # Kirim ke Go (Stdout)
        print(json.dumps(final_json, ensure_ascii=False))

    except Exception as e:
        debug_log(f"CRASH: {e}")
        print(json.dumps({"jenjang_pendidikan": "ERROR", "raw_text": str(e)}))

if __name__ == "__main__":
    main()