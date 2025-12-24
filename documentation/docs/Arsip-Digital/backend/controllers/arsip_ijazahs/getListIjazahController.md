---
sidebar_position: 48
title: Controller Get List Arsip Ijazah
sidebar_label: getListIjazahController.go
Slug: Arsip-Digital/backend/controllers/arsip_ijazahs/getListIjazahController
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `backend/controllers/arsip_ijazahs/getListIjazahController.go`</Highlight>

Controller ini menyediakan endpoint backend untuk **mengambil daftar ijazah** dari database.

Frontend `ArsipIjazahPage` mengonsumsi endpoint ini melalui proxy Next.js: `/api/ijazah/list`.

---

## 🧾 Perilaku Endpoint

1) Query database:
- `config.DB.Find(&ijazahs)`

2) Jika gagal ➜ `500` dengan `{ "error": "Gagal mengambil data ijazah" }`

3) Jika sukses ➜ `200` dengan `{ "data": ijazahs }`

---

## ⚠️ Catatan Penting

Komentar fungsi menyebut “yang belum dihapus (aktif)”, namun query saat ini **belum ada filter** (misalnya `deleted_at IS NULL` atau kolom status).
Jika project memakai konsep trash/soft delete, maka filter perlu ditambahkan sesuai skema model.

---

## ✅ Full Code (Sumber Utuh)

~~~go
// FILE: backend/controllers/getListIjazah.go

package arsip_ijazahs

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"

	"github.com/gin-gonic/gin"
)

// GetListIjazah menampilkan daftar ijazah yang belum dihapus (aktif)
func GetListIjazah(c *gin.Context) {
	var ijazahs []models.ArsipIjazah

	if err := config.DB.Find(&ijazahs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data ijazah"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": ijazahs})
}

~~~
