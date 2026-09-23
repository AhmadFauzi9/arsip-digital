# Pemetaan OCR & Pemrosesan Latar Belakang (OCR & Background Processing Map)

## Status

Status Audit: COMPLETED — integrasi subprocess OCR Python, sinkronisasi status database, dan mitigasi ketiadaan queue selesai diaudit

## Alur OCR yang Direkonstruksi dari Kode Sumber (OCR Flow Reconstructed from Source)

```mermaid
flowchart LR
    PDF[Temporary uploaded PDF] --> GO[Go helper.ScanOCR]
    GO -->|exec: OCR_PYTHON_PATH / OCR_SCRIPT_PATH file| PY[Python main_controller.py]
    PY --> TXT[PyMuPDF text extraction]
    TXT --> DETECT[Document/education-level detection]
    DETECT --> EXTRACT[MA / MTs / SMA / SKL extraction modules]
    EXTRACT --> JSON[JSON to stdout]
    JSON --> GORESULT[models.OCRResult]
    GORESULT --> UPLOAD[Controller merges OCR/form/Excel data]
```

## Implementasi Terkonfirmasi (Confirmed Implementation)

- `helper.ScanOCR` mengeksekusi interpreter Python yang dapat dikonfigurasi (`OCR_PYTHON_PATH`, default `python3`) dan skrip (`OCR_SCRIPT_PATH`, atau berlokasi relatif terhadap biner Go). Fungsi ini menangkap stdout/stderr, mengekstrak objek JSON dari stdout, dan melakukan unmarshal ke dalam `models.OCRResult`.
- `backend/ocr_engine/main_controller.py` memperoleh teks PDF melalui `utils.get_text_from_pdf`, mengklasifikasikan kemungkinan tipe dokumen/sekolah, memanggil modul ekstraktor khusus jika dikenali, dan mencetak JSON yang telah dinormalisasi.
- Kebutuhan dependensi Python di bawah `backend/ocr_engine/requirements.txt` mencakup `pytesseract`, `pdf2image`, PyMuPDF, OpenCV, NumPy, dan Pillow. `requirements.txt` di root merupakan snapshot lingkungan ter-pin yang jauh lebih besar termasuk paket GPU/CUDA. Kode sumber yang digunakan oleh `utils.py` dan prasyarat deployment (Tesseract/Poppler) memerlukan pemeriksaan lebih lanjut.
- `setup_venv.sh` merupakan skrip bootstrap pengembang khusus Linux: skrip ini membuat ulang `/home/jipau/arsip-digital/.venv`, mewajibkan Python 3.12, dan menggunakan `apt-get` untuk menginstal paket Tesseract.
- `backend/main.go` secara terpisah menjalankan perintah diagnostik pip-list menggunakan path yang di-hardcode `/home/jipau/arsip-digital/.venv/bin/python`. Hal ini tidak menggunakan path OCR yang dapat dikonfigurasi.

## Alur Batch / Background (Batch/Background Paths)

### Ijazah

- Implementasi worker umum/lama ada di `backend/worker/batchWorker.go` dan `batchFileHandler.go`, dengan konstanta model untuk antrean/channel Redis.
- **TIDAK DITEMUKAN pada referensi Go yang diperiksa saat ini:** pemanggil `worker.ProcessSingleIjazahBatch`, konsumen antrean/list Redis, atau goroutine startup yang menjalankannya. Hal ini menjadikan worker tersebut berstatus **UNUSED / legacy candidate**, menunggu pemeriksaan menyeluruh terhadap titik panggilan di seluruh repositori.
- Berkas kontroler rute memiliki implementasi batch terpisah dan memerlukan dokumentasi presisi sebelum status fitur diputuskan.

### SKL

- `uploadBatchSKLController.go` secara eksplisit meluncurkan `go processBatchSKLAsync(...)` setelah validasi. Goroutine ini memproses setiap PDF, memanggil OCR secara sinkron, mengunggah berkas, menulis rekaman/log, dan menulis kunci progres Redis berdurasi satu jam (`batch_progress:<id>`).
- Ini merupakan pekerjaan asinkron di dalam proses (in-process asynchronous work), bukan antrean eksternal yang persisten (durable). Perilaku saat restart, kebijakan percobaan ulang (retry policy), dan pemulihan (recovery) belum dinilai sepenuhnya.

## Risiko & Batasan (Risks and Constraints)

| ID | Klasifikasi (Classification) | Berkas Bukti (Evidence) | Dampak (Impact) |
|---|---|---|---|
| OCR-001 | CONFIRMED DEPLOYMENT RISK | Path absolut Python Linux pada `backend/main.go`; skrip setup khusus Linux | Diagnostik startup backend tidak portabel dan dependensi OCR bergantung pada host. |
| OCR-002 | POTENTIAL RELIABILITY ISSUE | Subprocess OCR diluncurkan tanpa context/timeout eksplisit pada `ScanOCR` | Interpreter yang macet (hung) dapat menghabiskan handler API/goroutine; periksa kondisi operasi yang diharapkan. |
| JOB-001 | CONFIRMED DESIGN CONCERN | Batch SKL menggunakan goroutine lokal; tidak ada antrean persisten/retry yang terlihat pada alur yang ditinjau | Batch yang sedang berjalan rentan terhadap restart proses; retensi progres hanya satu jam di Redis. |
| JOB-002 | UNREACHABLE/LEGACY CANDIDATE | Tipe antrean worker dan fungsi tidak ditemukan pemanggilannya sejauh ini | Jangan dihapus hingga pemeriksaan silang lengkap pada frontend/kontroler selesai. |

## Berkas Bukti (Evidence)

- `backend/helper/scanOCR.go`
- `backend/ocr_engine/main_controller.py`
- `backend/ocr_engine/modules/*.py`
- `backend/ocr_engine/requirements.txt`
- `requirements.txt`
- `setup_venv.sh`
- `backend/worker/{batchWorker.go,batchFileHandler.go,retentionCleaner.go}`
- `backend/controllers/arsip_skls/uploadBatchSKLController.go`
