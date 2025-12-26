---
sidebar_position: 74
title: Get List Ijazah Aktif
sidebar_label: getListIjazahController.go
slug: Arsip-Digital/backend/controllers/arsip_ijazahs/getListIjazahController
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `backend/controllers/arsip_ijazahs/getListIjazahController.go`</Highlight>

Endpoint sederhana untuk mengambil daftar **ijazah aktif** (yang tidak soft-deleted).

---

## 🧾 Endpoint yang Dilayani (Umum)

| Fungsi | Method | Output |
|---|---|---|
| `GetListIjazah` | `GET` | JSON `{"data":[...]}` |

---

## 🧠 Catatan

- Menggunakan `config.DB.Find(&ijazahs)` tanpa filter tambahan.
- Jika model memakai soft delete GORM, maka `Find()` default **mengabaikan** data yang deleted.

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
