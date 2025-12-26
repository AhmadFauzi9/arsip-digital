---
sidebar_position: 77
title: Restore Ijazah dari Trash (Batch)
sidebar_label: restoreBatchIjazahController.go
slug: Arsip-Digital/backend/controllers/arsip_ijazahs/restoreBatchIjazahController
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `backend/controllers/arsip_ijazahs/restoreBatchIjazahController.go`</Highlight>

Batch restore menerima list `ids[]` dan memulihkan banyak ijazah.

Controller ini memanggil helper `restoreOneIjazah(...)` dari file restore single.

---

## 🧾 Endpoint yang Dilayani (Umum)

| Fungsi | Method | Input | Output |
|---|---|---|---|
| `RestoreIjazahBatch` | `PUT/POST` | JSON `{"ids":[...]}` | JSON `{"message": "...", "success": n, "failures": [...]}` |

---

## 🧠 Perilaku Best-Effort

- Setiap `id` diproses terpisah.
- Jika satu gagal, yang lain tetap jalan.
- `failures` mengandung `{"id":"...", "error":"..."}`.

---

## ✅ Full Code (Sumber Utuh)

~~~go
package arsip_ijazahs

import (
	"arsip-digital/backend/config"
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
	}

	c.JSON(http.StatusOK, gin.H{"message": "Batch restore selesai", "success": successCount, "failures": failures})
}

~~~
