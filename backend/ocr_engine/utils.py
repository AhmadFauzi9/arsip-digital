# backend/ocr_engine/utils.py

import fitz  # PyMuPDF
import pytesseract
from PIL import Image, ImageEnhance, ImageOps, ImageFilter
import io
import re
import sys

# ==========================================
# 1. IMAGE PROCESSING (ENGINE)
# ==========================================
def preprocess_image(pil_image):
    # 1. Convert ke Grayscale
    img = pil_image.convert('L')
    
    # 2. Resize (Upscale) untuk memperjelas teks kecil
    # Kita kali 2 dimensinya agar OCR lebih akurat baca angka kecil
    width, height = img.size
    img = img.resize((width * 2, height * 2), Image.Resampling.LANCZOS)
    
    # 3. Apply Thresholding (Binarization)
    # Ini akan membuang background abu-abu/bermotif menjadi putih, teks jadi hitam pekat
    # Angka 160 adalah ambang batas (bisa di-tweak 128-200)
    threshold_value = 170
    img = img.point(lambda p: 255 if p > threshold_value else 0)
    
    # 4. Sedikit Denoise (Optional, untuk hilangkan titik-titik kecil sisa background)
    img = img.filter(ImageFilter.MedianFilter(size=3)) 
    
    return img

def debug_log(msg):
    sys.stderr.write(f"[UTILS] {msg}\n")

def get_text_from_pdf(pdf_path):
    try:
        doc = fitz.open(pdf_path)
    except Exception as e:
        raise ValueError(f"Gagal membuka file PDF: {str(e)}")

    full_text = ""
    
    # Batasi scan max 2 halaman
    for i, page in enumerate(doc[:2]): 
        try:
            # 1. Coba ambil teks digital (raw)
            text_digital = page.get_text("text", sort=True)
            clean_digital = re.sub(r'\s+', '', text_digital)
            
            use_ocr = False
            # Jika teks digital terlalu sedikit (< 50 char), anggap hasil scan gambar
            if len(clean_digital) < 50:
                use_ocr = True
            
            if use_ocr:
                debug_log(f"Page {i+1} menggunakan OCR Tesseract (High Res Mode)...")
                # Render halaman jadi gambar (300 DPI -> nanti diupscale lagi di preprocess)
                pix = page.get_pixmap(dpi=300)
                img_data = pix.tobytes("png")
                img = Image.open(io.BytesIO(img_data))
                
                img = preprocess_image(img)
                
                # OCR Execution (PSM 6 = Block of text, PSM 4 = Single Column)
                # Tambahkan whitelist char jika perlu, tapi default biasanya cukup
                ocr_result = pytesseract.image_to_string(img, lang="ind", config='--psm 6')
                full_text += ocr_result + "\n"
            else:
                debug_log(f"Page {i+1} menggunakan Text Layer native.")
                full_text += text_digital + "\n"
        except Exception as e:
            debug_log(f"Error processing page {i+1}: {e}")
            continue

    return full_text

def clean_str(s):
    if not s: return ""
    s = s.replace("|", " ").replace("_", "").replace("!", "").replace("?", "").strip()
    s = re.sub(r'\s+', ' ', s)
    return s.strip()