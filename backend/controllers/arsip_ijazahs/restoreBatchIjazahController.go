package arsip_ijazahs

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
)

// RestoreIjazahBatch menerima {"ids":[1,2,3]} dan memulihkan banyak file
func RestoreIjazahBatch(c *gin.Context) {
	var req struct {
		IDs []uint `json:"ids"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input tidak valid atau kosong"})
		return
	}

	rawUserID, _ := c.Get("user_id")
	uid := helper.ToUint(rawUserID)

	successCount := 0
	failures := make([]map[string]string, 0)

	for _, id := range req.IDs {
		// ambil each
		var ijazah models.ArsipIjazah
		if err := config.DB.Unscoped().First(&ijazah, id).Error; err != nil {
			failures = append(failures, map[string]string{"id": fmt.Sprintf("%d", id), "error": "data not found"})
			continue
		}

		// panggil reuseable restore logic (bisa refactor jadi fungsi internal)
		if err := restoreOneIjazah(&ijazah); err != nil {
			failures = append(failures, map[string]string{"id": fmt.Sprintf("%d", id), "error": err.Error()})
			continue
		}
		successCount++
		helper.LogRiwayatRestore(ijazah, uid)
	}

	c.JSON(http.StatusOK, gin.H{"message": "Batch restore selesai", "success": successCount, "failures": failures})
}
