// FILE : /backend/helper/pdf.go
package helper

import (
	"arsip-digital/backend/config"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"image"
	"image/jpeg"
	"image/png"
	"io"
	"log"
	"mime/multipart"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/disintegration/gift"
	"github.com/go-pdf/fpdf"
	"github.com/rwcarlsen/goexif/exif"

	// IMPORT PDFCPU YANG BENAR
	"github.com/pdfcpu/pdfcpu/pkg/api"
	"github.com/pdfcpu/pdfcpu/pkg/pdfcpu/model"
)

// Konfigurasi untuk performa, kualitas, dan caching
const (
	maxDimensionForPDF = 1000
	conversionTimeout  = 30 * time.Second
	pdfOutputDir       = "converted_pdfs"
	cacheTTL           = 24 * time.Hour
)

// isPDFFile memeriksa apakah file yang diunggah sudah berformat PDF
func isPDFFile(filename string) bool {
	ext := strings.ToLower(filepath.Ext(filename))
	return ext == ".pdf"
}

// savePDFFile menyimpan file PDF langsung tanpa konversi
func savePDFFile(fileReader io.Reader, filename string) (string, error) {
	// Buat hash dari konten PDF untuk cache key
	pdfHash, newReader, err := generateImageHash(fileReader)
	if err != nil {
		return "", fmt.Errorf("gagal membuat hash PDF: %w", err)
	}

	// Periksa cache di Redis
	cacheKey := fmt.Sprintf("pdf:original:%s", pdfHash)
	ctx := context.Background()
	cachedPath, err := config.RedisClient.Get(ctx, cacheKey).Result()
	if err == nil {
		// Cache ditemukan (Cache Hit)
		if _, err := os.Stat(cachedPath); err == nil {
			log.Printf("Cache hit untuk PDF dengan hash: %s", pdfHash)
			return cachedPath, nil
		}
		log.Printf("Peringatan: Cache ditemukan tetapi file tidak ada di disk untuk hash: %s. Menyimpan ulang.", pdfHash)
	}

	// Buat direktori output jika belum ada
	if err := os.MkdirAll(pdfOutputDir, 0755); err != nil {
		return "", fmt.Errorf("gagal membuat direktori output PDF: %w", err)
	}

	// Simpan file PDF dengan nama berdasarkan hash
	finalPdfPath := filepath.Join(pdfOutputDir, fmt.Sprintf("%s.pdf", pdfHash))

	// Buat dan tulis ke file
	outFile, err := os.Create(finalPdfPath)
	if err != nil {
		return "", fmt.Errorf("gagal membuat file PDF: %w", err)
	}
	defer outFile.Close()

	if _, err := io.Copy(outFile, newReader); err != nil {
		return "", fmt.Errorf("gagal menulis konten PDF: %w", err)
	}

	// Simpan path ke cache Redis
	if err := config.RedisClient.Set(ctx, cacheKey, finalPdfPath, cacheTTL).Err(); err != nil {
		log.Printf("PERINGATAN: Gagal menyimpan path PDF ke Redis: %v", err)
	}

	return finalPdfPath, nil
}

// generateImageHash membuat hash SHA256 dari io.Reader.
// Fungsi ini mengembalikan hash dan io.Reader baru yang bisa digunakan untuk proses selanjutnya.
func generateImageHash(r io.Reader) (string, io.Reader, error) {
	b := new(bytes.Buffer)
	// TeeReader menyalin apa yang dibaca dari r ke b
	tee := io.TeeReader(r, b)

	h := sha256.New()
	if _, err := io.Copy(h, tee); err != nil {
		return "", nil, err
	}

	hash := hex.EncodeToString(h.Sum(nil))
	// Kembalikan hash dan buffer (yang berisi seluruh konten gambar) sebagai reader baru
	return hash, b, nil
}

// getExifOrientationFromFile membaca EXIF dari file (1 jika tidak ditemukan)
func getExifOrientationFromFile(path string) int {
	f, err := os.Open(path)
	if err != nil {
		return 1
	}
	defer f.Close()
	exifData, err := exif.Decode(f)
	if err != nil {
		return 1
	}
	tag, err := exifData.Get(exif.Orientation)
	if err != nil {
		return 1
	}
	v, err := tag.Int(0)
	if err != nil {
		return 1
	}
	return v
}

// saveImageTemp menyimpan image.Image ke path sesuai format
func saveImageTemp(path string, img image.Image, format string) error {
	f, err := os.Create(path)
	if err != nil {
		return err
	}
	defer f.Close()
	switch strings.ToLower(format) {
	case "jpg", "jpeg":
		return jpeg.Encode(f, img, &jpeg.Options{Quality: 90})
	case "png":
		return png.Encode(f, img)
	default:
		return fmt.Errorf("format tidak didukung: %s", format)
	}
}

// buildPDFWithImageFile membuat PDF dari file gambar yang sudah diproses.
// Fungsi ini sekarang menerima outputPath untuk menentukan lokasi penyimpanan PDF.
func buildPDFWithImageFile(imgPath, format string, wPix, hPix float64, outputPath string) (string, error) {
	pdfOrientation := "P"
	pageW, pageH := 210.0, 297.0 // A4 Portrait
	if wPix > hPix {
		pdfOrientation = "L"
		pageW, pageH = pageH, pageW // A4 Landscape
	}

	pdf := fpdf.New(pdfOrientation, "mm", "A4", "")
	pdf.SetMargins(0, 0, 0)
	pdf.AddPage()

	imgRatio := wPix / hPix
	w := pageW
	h := w / imgRatio
	if h > pageH {
		h = pageH
		w = h * imgRatio
	}
	x := (pageW - w) / 2
	y := (pageH - h) / 2

	var imgType string
	switch strings.ToUpper(format) {
	case "JPEG", "JPG":
		imgType = "JPG"
	case "PNG":
		imgType = "PNG"
	default:
		return "", fmt.Errorf("tipe gambar %s tidak didukung", format)
	}

	if pdf.RegisterImage(imgPath, imgType) == nil {
		return "", fmt.Errorf("gagal mendaftarkan gambar ke PDF")
	}
	pdf.Image(imgPath, x, y, w, h, false, "", 0, "")

	// Gunakan outputPath yang diteruskan sebagai argumen
	if err := pdf.OutputFileAndClose(outputPath); err != nil {
		return "", fmt.Errorf("gagal menyimpan PDF: %w", err)
	}
	return outputPath, nil
}

// ConvertImageToPDF adalah fungsi utama yang aman dengan timeout dan caching.
func ConvertImageToPDF(fileReader io.Reader, filename string) (string, error) {
	// Periksa apakah file yang diunggah sudah PDF
	if isPDFFile(filename) {
		log.Printf("File yang diunggah sudah PDF, melewati proses konversi")
		return savePDFFile(fileReader, filename)
	}

	// Jika bukan PDF, lanjutkan dengan proses konversi gambar ke PDF
	// 1. Buat hash dari gambar untuk digunakan sebagai cache key
	imageHash, newReader, err := generateImageHash(fileReader)
	if err != nil {
		return "", fmt.Errorf("gagal membuat hash gambar: %w", err)
	}
	cacheKey := fmt.Sprintf("pdf:convert:%s", imageHash)

	// 2. Periksa cache di Redis
	ctx := context.Background()
	cachedPath, err := config.RedisClient.Get(ctx, cacheKey).Result()
	if err == nil {
		// Cache ditemukan (Cache Hit)
		// Pastikan file benar-benar ada di disk, untuk menghindari cache basi
		if _, err := os.Stat(cachedPath); err == nil {
			log.Printf("Cache hit untuk gambar dengan hash: %s", imageHash)
			return cachedPath, nil
		}
		log.Printf("Peringatan: Cache ditemukan tetapi file tidak ada di disk untuk hash: %s. Melakukan konversi ulang.", imageHash)
	}

	// 3. Jika tidak ada di cache (Cache Miss), lakukan konversi
	log.Printf("Cache miss untuk gambar dengan hash: %s. Memulai konversi.", imageHash)

	// Buat context dengan timeout untuk konversi
	convCtx, cancel := context.WithTimeout(ctx, conversionTimeout)
	defer cancel()

	resultChan := make(chan string, 1)
	errChan := make(chan error, 1)

	go func() {
		// Panggil fungsi internal konversi yang baru
		result, err := convertImageToPDFInternal(convCtx, newReader, filename, imageHash)
		if err != nil {
			errChan <- err
			return
		}
		resultChan <- result
	}()

	select {
	case <-convCtx.Done():
		return "", fmt.Errorf("konversi gambar ke PDF melebihi batas waktu (%v)", conversionTimeout)
	case err := <-errChan:
		return "", err
	case result := <-resultChan:
		// 4. Setelah konversi berhasil, simpan path ke Redis
		if err := config.RedisClient.Set(ctx, cacheKey, result, cacheTTL).Err(); err != nil {
			// Log error ini, tapi jangan gagalkan request karena konversi sudah berhasil.
			log.Printf("PERINGATAN: Gagal menyimpan path PDF ke Redis: %v", err)
		}
		return result, nil
	}
}

// convertImageToPDFInternal adalah fungsi inti untuk konversi yang menerima hash gambar.
func convertImageToPDFInternal(ctx context.Context, imageReader io.Reader, filename, imageHash string) (string, error) {
	// ... (Langkah 1-6 sama seperti sebelumnya: simpan ke temp, decode config, dapatkan EXIF, decode gambar) ...
	tmpFile, err := os.CreateTemp("", "upload_img_*")
	if err != nil {
		return "", fmt.Errorf("gagal buat temp file: %w", err)
	}
	tmpPath := tmpFile.Name()
	defer os.Remove(tmpPath) // Hapus file sementara setelah selesai

	if _, err := io.Copy(tmpFile, imageReader); err != nil {
		tmpFile.Close()
		return "", fmt.Errorf("gagal menulis stream ke file sementara: %w", err)
	}
	tmpFile.Close()

	file, err := os.Open(tmpPath)
	if err != nil {
		return "", fmt.Errorf("gagal membuka file sementara untuk dibaca: %w", err)
	}
	defer file.Close()

	cfg, format, err := image.DecodeConfig(file)
	if err != nil {
		return "", fmt.Errorf("gagal membaca konfigurasi gambar: %w", err)
	}

	orientation := getExifOrientationFromFile(tmpPath)

	if _, err := file.Seek(0, io.SeekStart); err != nil {
		return "", fmt.Errorf("gagal me-reset pointer file: %w", err)
	}

	img, _, err := image.Decode(file)
	if err != nil {
		return "", fmt.Errorf("gagal mendekode gambar: %w", err)
	}

	var filters []gift.Filter
	shouldResize := cfg.Width > maxDimensionForPDF || cfg.Height > maxDimensionForPDF
	if shouldResize {
		filters = append(filters, gift.Resize(maxDimensionForPDF, 0, gift.LanczosResampling))
	}

	switch orientation {
	case 3:
		filters = append(filters, gift.Rotate180())
	case 6:
		filters = append(filters, gift.Rotate270())
	case 8:
		filters = append(filters, gift.Rotate90())
	}

	var processedImg image.Image
	if len(filters) > 0 {
		g := gift.New(filters...)
		dst := image.NewRGBA(g.Bounds(img.Bounds()))
		g.Draw(dst, img)
		processedImg = dst
	} else {
		processedImg = img
	}

	// 7. Buat direktori output untuk PDF jika belum ada
	if err := os.MkdirAll(pdfOutputDir, 0755); err != nil {
		return "", fmt.Errorf("gagal membuat direktori output PDF: %w", err)
	}

	// 8. Simpan gambar yang sudah diproses ke file sementara baru (masih di temp)
	ext := strings.ToLower(format)
	processedImgPath := filepath.Join(os.TempDir(), fmt.Sprintf("processed_img_%s.%s", GenerateRandomString(10), ext))
	defer os.Remove(processedImgPath) // Hapus file setelah selesai

	if err := saveImageTemp(processedImgPath, processedImg, format); err != nil {
		return "", fmt.Errorf("gagal menyimpan gambar yang sudah diproses: %w", err)
	}

	// 9. Tentukan path akhir untuk PDF berdasarkan hash
	finalPdfPath := filepath.Join(pdfOutputDir, fmt.Sprintf("%s.pdf", imageHash))

	// 10. Buat PDF dari gambar yang sudah diproses dan simpan ke path final
	finalW := float64(processedImg.Bounds().Dx())
	finalH := float64(processedImg.Bounds().Dy())

	// Panggil buildPDFWithImageFile dengan outputPath yang sudah ditentukan
	return buildPDFWithImageFile(processedImgPath, format, finalW, finalH, finalPdfPath)
}

// MergePDFs menggabungkan slice of io.Reader menjadi satu PDF
// Digunakan untuk menggabung Ijazah Depan + Belakang secara on-the-fly
func MergePDFs(readers []io.ReadSeeker) (string, error) {
	tempDir := os.TempDir()
	var filePaths []string

	// 1. Simpan readers ke file sementara (pdfcpu butuh path file)
	for i, r := range readers {
		tempName := filepath.Join(tempDir, fmt.Sprintf("temp_merge_%d_%d.pdf", time.Now().UnixNano(), i))
		outFile, err := os.Create(tempName)
		if err != nil {
			return "", err
		}
		if _, err := io.Copy(outFile, r); err != nil {
			outFile.Close()
			return "", err
		}
		outFile.Close()
		filePaths = append(filePaths, tempName)
		defer os.Remove(tempName)
	}

	// 2. Tentukan output
	if err := os.MkdirAll("converted_pdfs", 0755); err != nil {
		return "", fmt.Errorf("gagal membuat folder output: %w", err)
	}
	mergedFileName := fmt.Sprintf("merged_%d.pdf", time.Now().UnixNano())
	destFile := filepath.Join("converted_pdfs", mergedFileName)

	// 3. Merge menggunakan pdfcpu
	conf := model.NewDefaultConfiguration()
	// Parameter ke-3 (false) = jangan buat divider page
	if err := api.MergeCreateFile(filePaths, destFile, false, conf); err != nil {
		return "", fmt.Errorf("gagal merge PDF: %v", err)
	}

	return destFile, nil
}

// GetPDFPageCount menghitung jumlah halaman dalam file PDF multipart
func GetPDFPageCount(fileHeader *multipart.FileHeader) (int, error) {
	src, err := fileHeader.Open()
	if err != nil {
		return 0, err
	}
	defer src.Close()

	// Konfigurasi default pdfcpu
	conf := model.NewDefaultConfiguration()

	// Gunakan ValidationRelaxed agar lebih toleran terhadap struktur PDF hasil scan (CamScanner, dll)
	conf.ValidationMode = model.ValidationRelaxed

	// Baca Context PDF untuk mendapatkan metadata (termasuk page count)
	ctx, err := api.ReadContext(src, conf)
	if err != nil {
		return 0, err
	}

	// Kembalikan jumlah halaman
	return ctx.PageCount, nil
}
