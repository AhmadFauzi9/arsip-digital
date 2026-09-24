package helper

import (
	"math"
	"strconv"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// Pagination menyimpan metadata pagination standar
type Pagination struct {
	Page       int   `json:"page"`
	Limit      int   `json:"limit"`
	TotalRows  int64 `json:"total_rows"`
	TotalPages int   `json:"total_pages"`
}

// GetPaginationParams mengekstrak 'page' dan 'limit' dari query URL gin.Context.
// Default: page = 1, limit = 0 (limit 0 = fetch all, backward-compatible untuk frontend client-side pagination).
// TD-021: Jika limit diberikan (> 0), diterapkan batas max cap 100 untuk mitigasi risiko OOM.
func GetPaginationParams(c *gin.Context) (page int, limit int) {
	pageStr := c.Query("page")
	limitStr := c.Query("limit")

	page = 1
	if pageStr != "" {
		if p, err := strconv.Atoi(pageStr); err == nil && p > 0 {
			page = p
		}
	}
	if page < 1 {
		page = 1
	}

	limit = 0
	if limitStr != "" {
		if l, err := strconv.Atoi(limitStr); err == nil {
			if l > 100 {
				limit = 100 // TD-021: max cap 100 to prevent OOM
			} else if l < 1 {
				limit = 20 // default jika nilai <= 0
			} else {
				limit = l
			}
		} else {
			limit = 20
		}
	}

	return page, limit
}

// PaginateScope adalah GORM scope function untuk menerapkan LIMIT dan OFFSET secara dinamis.
func PaginateScope(page, limit int) func(db *gorm.DB) *gorm.DB {
	return func(db *gorm.DB) *gorm.DB {
		if page <= 0 {
			page = 1
		}
		if limit <= 0 {
			return db // Tanpa limit (kompatibel penuh dengan client-side pagination lama)
		}
		if limit > 100 {
			limit = 100 // TD-021: max cap 100
		}
		offset := (page - 1) * limit
		return db.Offset(offset).Limit(limit)
	}
}

// BuildPaginatedResponse membungkus data dengan pagination metadata jika limit > 0,
// atau mempertahankan respons kanonikal {"data": data} jika limit = 0.
func BuildPaginatedResponse(data any, totalRows int64, page, limit int) gin.H {
	if limit <= 0 {
		return gin.H{"data": data}
	}
	totalPages := int(math.Ceil(float64(totalRows) / float64(limit)))
	return gin.H{
		"data": data,
		"pagination": Pagination{
			Page:       page,
			Limit:      limit,
			TotalRows:  totalRows,
			TotalPages: totalPages,
		},
	}
}
