---
sidebar_position: 44
title: Endpoint Status Progres Batch (Redis)
sidebar_label: statusBatchController.go
Slug: Arsip-Digital/backend/controllers/statusBatchController
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `backend/controllers/statusBatchController.go`</Highlight>

Controller ini membaca progres batch dari Redis menggunakan `batch_id`. Ini adalah “read side” dari sistem progres batch yang ditulis oleh worker upload batch.

---

## 🧾 Kontrak Endpoint

- Param: `batch_id` (path param)
- Redis key: `batch_progress:<batch_id>`
- Output: JSON payload progres (status, processed, sukses, gagal, percentage)

---

## 🧩 Alur di `CheckBatchStatus`

1) Ambil `batch_id` dari path, bentuk key Redis.  
2) Pastikan `config.RedisClient` sudah siap.  
3) `GET` value dari Redis:
   - `redis.Nil` ➜ `404` (batch id tidak ada / expired)
   - error lain ➜ `500`
4) Parse JSON ke map lalu `c.JSON(200, statusData)`.

---

## ✅ Full Code (Sumber Utuh)

~~~go
// backend/controllers/statusBatchController.go
package controllers

import (
	"arsip-digital/backend/config"
	"context"
	"encoding/json"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/go-redis/redis/v8"
)

// Helper: Check Status (PENTING: Harus ada agar endpoint GET batch_status berfungsi)
func CheckBatchStatus(c *gin.Context) {
	batchID := c.Param("batch_id")
	key := "batch_progress:" + batchID

	if config.RedisClient == nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Redis client not initialized"})
		return
	}

	val, err := config.RedisClient.Get(context.Background(), key).Result()
	if err == redis.Nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Batch ID tidak ditemukan atau sudah kadaluarsa"})
		return
	} else if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil status redis", "details": err.Error()})
		return
	}

	var statusData map[string]any
	if err := json.Unmarshal([]byte(val), &statusData); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal parsing data status"})
		return
	}

	c.JSON(http.StatusOK, statusData)
}
~~~
