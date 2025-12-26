---
sidebar_position: 75
title: List Trash Ijazah (Soft Deleted)
sidebar_label: trashIjazahController.go
slug: Arsip-Digital/backend/controllers/arsip_ijazahs/trashIjazahController
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `backend/controllers/arsip_ijazahs/trashIjazahController.go`</Highlight>

Endpoint ini mengembalikan daftar ijazah yang berada di **Trash/Sampah** (sudah soft delete).

---

## 🧾 Endpoint yang Dilayani (Umum)

| Fungsi | Method | Output |
|---|---|---|
| `ListTrashIjazah` | `GET` | JSON array `[...]` |

---

## 🧠 Cara Kerja

- Query: `Unscoped().Where("deleted_at IS NOT NULL")`
- Response mengembalikan array langsung (bukan `{"data": ...}`).

---

## ✅ Full Code (Sumber Utuh)

~~~go
package arsip_ijazahs

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"

	"github.com/gin-gonic/gin"
)

// ✅ Tampilkan daftar data di Sampah
func ListTrashIjazah(c *gin.Context) {
	var trash []models.ArsipIjazah
	config.DB.Unscoped().Where("deleted_at IS NOT NULL").Find(&trash)
	c.JSON(http.StatusOK, trash)
}

~~~
