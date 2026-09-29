// FILE: backend/controllers/getListLogUploaded.go
package logs

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"log"
	"net/http"
	"sort"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type UnifiedLogItem struct {
	ID             uint                         `json:"id"`
	Type           string                       `json:"type"` // "batch" or "single"
	BatchID        string                       `json:"batch_id"`
	NamaFile       string                       `json:"nama_file"`
	Status         string                       `json:"status"`
	TotalFiles     int                          `json:"total_files"`
	FilesProcessed int                          `json:"files_processed"`
	FilesSukses    int                          `json:"files_sukses"`
	FilesGagal     int                          `json:"files_gagal"`
	Keterangan     string                       `json:"keterangan"`
	Message        string                       `json:"message"`
	StartTime      time.Time                    `json:"start_time"`
	CreatedAt      time.Time                    `json:"created_at"`
	UploadedBy     uint                         `json:"uploaded_by"`
	Files          []models.LogUploadFileIjazah `json:"files"`
}

type UnifiedLogItemSKL struct {
	ID             uint                      `json:"id"`
	Type           string                    `json:"type"` // "batch" or "single"
	BatchID        string                    `json:"batch_id"`
	NamaFile       string                    `json:"nama_file"`
	Status         string                    `json:"status"`
	TotalFiles     int                       `json:"total_files"`
	FilesProcessed int                       `json:"files_processed"`
	FilesSukses    int                       `json:"files_sukses"`
	FilesGagal     int                       `json:"files_gagal"`
	Keterangan     string                    `json:"keterangan"`
	Message        string                    `json:"message"`
	StartTime      time.Time                 `json:"start_time"`
	CreatedAt      time.Time                 `json:"created_at"`
	UploadedBy     uint                      `json:"uploaded_by"`
	Files          []models.LogUploadFileSKL `json:"files"`
}

// =======================================
// === Log Uploaded File Ijazah & SKL ===
// ======================================

// Log Upload File Ijazah
func GetListLogUploadedIjazah(c *gin.Context) {
	var logUploadedIjazahs []models.LogUploadFileIjazah
	var totalRows int64

	page, limit := helper.GetPaginationParams(c)
	// TD-021: Validasi batas maksimal pagination untuk mencegah OOM
	if limit > 100 {
		limit = 100
	}
	if page < 1 {
		page = 1
	}
	query := config.DB.Model(&models.LogUploadFileIjazah{})

	if batchID := c.Query("batch_id"); batchID != "" {
		query = query.Where("batch_id = ?", batchID)
	}

	if limit > 0 {
		if err := query.Count(&totalRows).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghitung total log"})
			return
		}
	}

	if err := query.Scopes(helper.PaginateScope(page, limit)).Order("created_at desc").Find(&logUploadedIjazahs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data"})
		return
	}

	c.JSON(http.StatusOK, helper.BuildPaginatedResponse(logUploadedIjazahs, totalRows, page, limit))
}

// Log Upload File SKL
func GetListLogUploadedSKL(c *gin.Context) {
	var logUploadedSKL []models.LogUploadFileSKL
	var totalRows int64

	page, limit := helper.GetPaginationParams(c)
	// TD-021: Validasi batas maksimal pagination untuk mencegah OOM
	if limit > 100 {
		limit = 100
	}
	if page < 1 {
		page = 1
	}
	query := config.DB.Model(&models.LogUploadFileSKL{})

	if batchID := c.Query("batch_id"); batchID != "" {
		query = query.Where("batch_id = ?", batchID)
	}

	if limit > 0 {
		if err := query.Count(&totalRows).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghitung total log"})
			return
		}
	}

	if err := query.Scopes(helper.PaginateScope(page, limit)).Order("created_at desc").Find(&logUploadedSKL).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data"})
		return
	}

	c.JSON(http.StatusOK, helper.BuildPaginatedResponse(logUploadedSKL, totalRows, page, limit))
}

// =======================================
// === Log Uploaded Batch Ijazah & SKL ===
// =======================================

// Log Upload Batch Ijazah (Unified with standalone single uploads under Option A)
func GetLogUploadedBatchIjazah(c *gin.Context) {
	page, limit := helper.GetPaginationParams(c)
	if limit > 100 {
		limit = 100
	}
	if page < 1 {
		page = 1
	}

	// 1. Ambil batch uploads beserta child files
	var batches []models.LogUploadBatchIjazah
	batchQuery := config.DB.Model(&models.LogUploadBatchIjazah{}).Preload("Files", func(db *gorm.DB) *gorm.DB {
		return db.Order("id asc")
	})
	if batchID := c.Query("batch_id"); batchID != "" {
		batchQuery = batchQuery.Where("batch_id = ?", batchID)
	}
	errBatch := batchQuery.Order("created_at desc").Find(&batches).Error

	// 2. Kumpulkan batchID yang tercatat di batch table ke dalam Map
	batchIDMap := make(map[string]bool)
	for _, b := range batches {
		bid := strings.TrimSpace(b.BatchID)
		if bid != "" {
			batchIDMap[bid] = true
		}
	}

	// 3. Ambil seluruh record file dari log_upload_file_ijazahs
	var allFiles []models.LogUploadFileIjazah
	fileQuery := config.DB.Table("log_upload_file_ijazahs").Where("deleted_at IS NULL")
	if batchID := strings.TrimSpace(c.Query("batch_id")); batchID != "" {
		fileQuery = fileQuery.Where("batch_id = ?", batchID)
	}
	errFile := fileQuery.Order("id asc").Find(&allFiles).Error

	// 4. Petakan child files ke masing-masing batchID & kumpulkan standalone single files
	batchFilesMap := make(map[string][]models.LogUploadFileIjazah)
	var singleFiles []models.LogUploadFileIjazah
	for _, f := range allFiles {
		fBid := strings.TrimSpace(f.BatchID)
		if fBid != "" && batchIDMap[fBid] {
			batchFilesMap[fBid] = append(batchFilesMap[fBid], f)
		} else {
			singleFiles = append(singleFiles, f)
		}
	}

	log.Printf("[DEBUG LOG] Batches err: %v, count: %d", errBatch, len(batches))
	log.Printf("[DEBUG LOG] AllFiles err: %v, count: %d", errFile, len(allFiles))
	log.Printf("[DEBUG LOG] SingleFiles count: %d, BatchFilesMap keys: %d", len(singleFiles), len(batchFilesMap))

	// 3. Gabungkan menjadi satu unified list
	var unifiedList []UnifiedLogItem
	for _, b := range batches {
		bid := strings.TrimSpace(b.BatchID)
		childList := batchFilesMap[bid]
		if childList == nil {
			childList = []models.LogUploadFileIjazah{}
		}
		status := b.Status
		if b.FilesSukses > 0 && b.FilesGagal > 0 {
			status = "PARSIAL"
		} else if b.FilesSukses > 0 && b.FilesGagal == 0 {
			status = "SUKSES"
		} else if b.FilesSukses == 0 && b.FilesGagal > 0 {
			status = "GAGAL"
		}
		unifiedList = append(unifiedList, UnifiedLogItem{
			ID:             b.ID,
			Type:           "batch",
			BatchID:        b.BatchID,
			NamaFile:       b.FileName,
			Status:         status,
			TotalFiles:     b.TotalFiles,
			FilesProcessed: b.FilesProcessed,
			FilesSukses:    b.FilesSukses,
			FilesGagal:     b.FilesGagal,
			Keterangan:     b.Message,
			Message:        b.Message,
			StartTime:      b.StartTime,
			CreatedAt:      b.CreatedAt,
			UploadedBy:     b.UploadedBy,
			Files:          childList,
		})
	}

	for _, f := range singleFiles {
		suksesCount := 0
		gagalCount := 0
		if strings.ToUpper(f.Status) == "SUKSES" {
			suksesCount = 1
		} else {
			gagalCount = 1
		}
		unifiedList = append(unifiedList, UnifiedLogItem{
			ID:             f.ID,
			Type:           "single",
			BatchID:        f.BatchID,
			NamaFile:       f.NamaFile,
			Status:         f.Status,
			TotalFiles:     1,
			FilesProcessed: 1,
			FilesSukses:    suksesCount,
			FilesGagal:     gagalCount,
			Keterangan:     f.Keterangan,
			Message:        f.Keterangan,
			StartTime:      f.StartTime,
			CreatedAt:      f.CreatedAt,
			UploadedBy:     f.UploadedBy,
			Files:          []models.LogUploadFileIjazah{},
		})
	}

	// 4. Urutkan berdasarkan waktu CreatedAt desc
	sort.Slice(unifiedList, func(i, j int) bool {
		return unifiedList[i].CreatedAt.After(unifiedList[j].CreatedAt)
	})

	totalRows := int64(len(unifiedList))
	paginatedData := unifiedList
	if limit > 0 {
		start := (page - 1) * limit
		end := start + limit
		if start > len(unifiedList) {
			start = len(unifiedList)
		}
		if end > len(unifiedList) {
			end = len(unifiedList)
		}
		paginatedData = unifiedList[start:end]
	}

	c.JSON(http.StatusOK, helper.BuildPaginatedResponse(paginatedData, totalRows, page, limit))
}

// Log Upload Batch SKL (Unified with standalone single uploads)
func GetLogUploadedBatchSKL(c *gin.Context) {
	page, limit := helper.GetPaginationParams(c)
	if limit > 100 {
		limit = 100
	}
	if page < 1 {
		page = 1
	}

	// 1. Ambil batch uploads beserta child files
	var batches []models.LogUploadBatchSKL
	batchQuery := config.DB.Model(&models.LogUploadBatchSKL{}).Preload("Files", func(db *gorm.DB) *gorm.DB {
		return db.Order("id asc")
	})
	if batchID := c.Query("batch_id"); batchID != "" {
		batchQuery = batchQuery.Where("batch_id = ?", batchID)
	}
	errBatch := batchQuery.Order("created_at desc").Find(&batches).Error

	// 2. Kumpulkan batchID yang tercatat di batch table ke dalam Map
	batchIDMap := make(map[string]bool)
	for _, b := range batches {
		bid := strings.TrimSpace(b.BatchID)
		if bid != "" {
			batchIDMap[bid] = true
		}
	}

	// 3. Ambil seluruh record file dari log_upload_file_skls
	var allFiles []models.LogUploadFileSKL
	fileQuery := config.DB.Model(&models.LogUploadFileSKL{}).Where("deleted_at IS NULL")
	if batchID := strings.TrimSpace(c.Query("batch_id")); batchID != "" {
		fileQuery = fileQuery.Where("batch_id = ?", batchID)
	}
	errFile := fileQuery.Order("id asc").Find(&allFiles).Error

	// 4. Petakan child files ke masing-masing batchID & kumpulkan standalone single files
	batchFilesMap := make(map[string][]models.LogUploadFileSKL)
	var singleFiles []models.LogUploadFileSKL
	for _, f := range allFiles {
		fBid := strings.TrimSpace(f.BatchID)
		if fBid != "" && batchIDMap[fBid] {
			batchFilesMap[fBid] = append(batchFilesMap[fBid], f)
		} else {
			singleFiles = append(singleFiles, f)
		}
	}

	log.Printf("[DEBUG LOG SKL] Batches err: %v, count: %d", errBatch, len(batches))
	log.Printf("[DEBUG LOG SKL] AllFiles err: %v, count: %d", errFile, len(allFiles))
	log.Printf("[DEBUG LOG SKL] SingleFiles count: %d, BatchFilesMap keys: %d", len(singleFiles), len(batchFilesMap))

	// 5. Gabungkan menjadi satu unified list
	var unifiedList []UnifiedLogItemSKL
	for _, b := range batches {
		bid := strings.TrimSpace(b.BatchID)
		childList := batchFilesMap[bid]
		if childList == nil {
			childList = []models.LogUploadFileSKL{}
		}
		status := b.Status
		if b.FilesSukses > 0 && b.FilesGagal > 0 {
			status = "PARSIAL"
		} else if b.FilesSukses > 0 && b.FilesGagal == 0 {
			status = "SUKSES"
		} else if b.FilesSukses == 0 && b.FilesGagal > 0 {
			status = "GAGAL"
		}
		unifiedList = append(unifiedList, UnifiedLogItemSKL{
			ID:             b.ID,
			Type:           "batch",
			BatchID:        b.BatchID,
			NamaFile:       b.FileName,
			Status:         status,
			TotalFiles:     b.TotalFiles,
			FilesProcessed: b.FilesProcessed,
			FilesSukses:    b.FilesSukses,
			FilesGagal:     b.FilesGagal,
			Keterangan:     b.Message,
			Message:        b.Message,
			StartTime:      b.StartTime,
			CreatedAt:      b.CreatedAt,
			UploadedBy:     b.UploadedBy,
			Files:          childList,
		})
	}

	for _, f := range singleFiles {
		suksesCount := 0
		gagalCount := 0
		if strings.ToUpper(f.Status) == "SUKSES" {
			suksesCount = 1
		} else {
			gagalCount = 1
		}
		unifiedList = append(unifiedList, UnifiedLogItemSKL{
			ID:             f.ID,
			Type:           "single",
			BatchID:        f.BatchID,
			NamaFile:       f.NamaFile,
			Status:         f.Status,
			TotalFiles:     1,
			FilesProcessed: 1,
			FilesSukses:    suksesCount,
			FilesGagal:     gagalCount,
			Keterangan:     f.Keterangan,
			Message:        f.Keterangan,
			StartTime:      f.StartTime,
			CreatedAt:      f.CreatedAt,
			UploadedBy:     f.UploadedBy,
			Files:          []models.LogUploadFileSKL{},
		})
	}

	// 6. Urutkan berdasarkan waktu CreatedAt desc
	sort.Slice(unifiedList, func(i, j int) bool {
		return unifiedList[i].CreatedAt.After(unifiedList[j].CreatedAt)
	})

	totalRows := int64(len(unifiedList))
	paginatedData := unifiedList
	if limit > 0 {
		start := (page - 1) * limit
		end := start + limit
		if start > len(unifiedList) {
			start = len(unifiedList)
		}
		if end > len(unifiedList) {
			end = len(unifiedList)
		}
		paginatedData = unifiedList[start:end]
	}

	c.JSON(http.StatusOK, helper.BuildPaginatedResponse(paginatedData, totalRows, page, limit))
}
