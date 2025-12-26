---
sidebar_position: 71
title: Streaming PDF untuk View (Ijazah & SKL)
sidebar_label: viewFileController.go
slug: Arsip-Digital/backend/controllers/viewFileController
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `backend/controllers/viewFileController.go`</Highlight>

Controller ini menyediakan endpoint **view PDF inline** untuk:

- `ViewIjazah` → menampilkan PDF ijazah di tab browser
- `ViewSKL` → menampilkan PDF SKL di tab browser

Karena file berada di cloud storage (Dropbox/Google Drive/IDCloudHost), controller **mengunduh file via helper** lalu **stream** ke client.

---

## 🧾 Endpoint yang Dilayani (Umum)

> Path persis tergantung mapping route Gin, namun pola param di controller:

| Fungsi       | Method | Param              | Output                     |
| ------------ | ------ | ------------------ | -------------------------- |
| `ViewIjazah` | `GET`  | `:id`, `:filename` | `application/pdf` (inline) |
| `ViewSKL`    | `GET`  | `:id`, `:filename` | `application/pdf` (inline) |

`filename` hanya dipakai untuk **header Content-Disposition** (nama tab/download), bukan untuk mencari file.

---

## 🔐 Auth & Logging

- User diasumsikan sudah divalidasi `AuthMiddleware`. Controller membaca `user` dari `c.Get("user")`.
- Di akhir, ada log akses: user membuka file untuk ID tertentu.

---

## ☁️ Resolusi Storage

Storage ditentukan dengan prioritas:

1. `StorageType` pada record DB
2. env `DEFAULT_STORAGE_TYPE` (fallback `"DROPBOX"`)

Helper yang dipakai:

- `helper.DownloadFile(storageType, driveFileID)`

---

## 📄 Header Response

- `Content-Type: application/pdf`
- `Content-Disposition: inline; filename="..."; filename*=UTF-8''...`

Karena `inline`, PDF akan terbuka di browser (bukan auto download).

---

## ✅ Full Code (Sumber Utuh)

```go
package controllers

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func ViewIjazah(c *gin.Context) {
	// user sudah divalidasi AuthMiddleware
	user, exists := c.Get("user")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User tidak ditemukan dalam konteks."})
		return
	}

	id := c.Param("id")
	filenameParam := c.Param("filename") // Diabaikan untuk penamaan tab, hanya untuk rute

	var ijazah models.ArsipIjazah
	if err := config.DB.First(&ijazah, id).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Data ijazah tidak ditemukan."})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mencari data ijazah."})
		return
	}

	if ijazah.DriveFileID == "" {
		c.JSON(http.StatusNotFound, gin.H{"error": "File tidak ditemukan atau data tidak lengkap."})
		return
	}

	storageType := strings.ToUpper(strings.TrimSpace(ijazah.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	// Menggunakan blank identifier (_) untuk fileName karena tidak digunakan
	reader, _, err := helper.DownloadFile(storageType, ijazah.DriveFileID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuka file", "details": err.Error()})
		return
	}
	defer reader.Close()

	// Tetapkan safeName ke nilai yang dikirim dari klien (filenameParam) untuk header fallback
	safeName := filenameParam
	if safeName == "" {
		safeName = "ijazah.pdf"
	}

	c.Header("Content-Type", "application/pdf")
	c.Header("Content-Disposition", fmt.Sprintf(
		// 'inline' agar file ditampilkan
		`inline; filename="%s"; filename*=UTF-8''%s`,
		safeName, url.PathEscape(safeName)))

	c.Status(http.StatusOK)
	if _, copyErr := io.Copy(c.Writer, reader); copyErr != nil {
		fmt.Println("Gagal streaming file:", copyErr)
	}

	u := user.(models.User)
	fmt.Printf("User %d (%s) membuka ijazah ID %s\n", u.ID, u.Name, id)
}

func ViewSKL(c *gin.Context) {
	// user sudah divalidasi AuthMiddleware
	user, exists := c.Get("user")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User tidak ditemukan dalam konteks."})
		return
	}

	id := c.Param("id")
	filenameParam := c.Param("filename") // Diabaikan untuk penamaan tab, hanya untuk rute

	var skl models.SKL
	if err := config.DB.First(&skl, id).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Data SKL tidak ditemukan."})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mencari data SKL."})
		return
	}

	if skl.DriveFileID == "" {
		c.JSON(http.StatusNotFound, gin.H{"error": "File tidak ditemukan atau data tidak lengkap."})
		return
	}

	storageType := strings.ToUpper(strings.TrimSpace(skl.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	// Menggunakan blank identifier (_) untuk fileName karena tidak digunakan
	reader, _, err := helper.DownloadFile(storageType, skl.DriveFileID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuka file", "details": err.Error()})
		return
	}
	defer reader.Close()

	// Tetapkan safeName ke nilai yang dikirim dari klien (filenameParam) untuk header fallback
	safeName := filenameParam
	if safeName == "" {
		safeName = "skl.pdf"
	}

	c.Header("Content-Type", "application/pdf")
	c.Header("Content-Disposition", fmt.Sprintf(
		`inline; filename="%s"; filename*=UTF-8''%s`,
		safeName, url.PathEscape(safeName)))

	c.Status(http.StatusOK)
	if _, copyErr := io.Copy(c.Writer, reader); copyErr != nil {
		fmt.Println("Gagal streaming file:", copyErr)
	}

	u := user.(models.User)
	fmt.Printf("User %d (%s) membuka ijazah ID %s\n", u.ID, u.Name, id)
}

```
