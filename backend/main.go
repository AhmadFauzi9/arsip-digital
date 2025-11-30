// FILE: main.go
package main

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/middleware"
	"arsip-digital/backend/models"
	"arsip-digital/backend/routes"
	"fmt"
	"log"
	"os"
	"os/exec"

	"github.com/gin-gonic/gin"
)

func main() {
	// Mode khusus: OAuth Dropbox untuk setup awal refresh token
	if len(os.Args) > 1 && os.Args[1] == "dropbox-oauth" {
		appKey := os.Getenv("DROPBOX_APP_KEY")
		appSecret := os.Getenv("DROPBOX_APP_SECRET")
		if appKey == "" || appSecret == "" {
			fmt.Println("Harap set DROPBOX_APP_KEY dan DROPBOX_APP_SECRET di .env terlebih dahulu.")
			return
		}
		if err := helper.StartDropboxOAuth(appKey, appSecret); err != nil {
			fmt.Println("Error:", err)
		}
		return
	}

	// Muat .env
	config.LoadEnv()

	// Pastikan JWT_SECRET diatur
	if config.GetEnv("JWT_SECRET", "") == "" {
		panic("JWT_SECRET environment variable is not set or is empty.")
	}

	// Koneksi database
	config.ConnectDB()
	if config.DB == nil {
		panic("Database connection failed!")
	}

	// Koneksi ke Redis untuk caching
	config.ConnectRedisClient()
	if config.RedisClient == nil {
		// Aplikasi akan berhenti jika koneksi Redis gagal,
		// karena fungsi ConnectRedisClient menggunakan log.Fatalf
		log.Println("Peringatan: Koneksi ke Redis gagal. Aplikasi akan berhenti.")
	}

	// === CHECK PACKAGE PYTHON ===
	cmd := exec.Command("/home/jipau/arsip-digital/.venv/bin/python", "-m", "pip", "list")

	output, err := cmd.CombinedOutput()
	if err != nil {
		fmt.Println("Error:", err)
		return
	}
	// === CHECK PACKAGE PYTHON ===

	fmt.Println("=== Package Python Terinstall ===")
	fmt.Println(string(output))

	// Migrasi model
	allModels := []any{
		&models.User{},
		&models.ArsipIjazah{},
		&models.LogPerubahanIjazah{},
		&models.LogGagalUploadFileIjazah{},
		&models.LogUploadBatchIjazah{},
		&models.MasterKelas{},
		&models.MasterTahun{},
		&models.SKL{},
		&models.Setting{},
		&models.LogGagalUploadFileSKL{},
		&models.LogUploadBatchSKL{},
		&models.BerkasSiswa{},
		&models.WaliKelas{},
	}

	if err := config.DB.AutoMigrate(allModels...); err != nil {
		log.Fatalf("Migrasi gagal: %v", err)
	} else {
		log.Println("Migrasi berhasil.")
	}

	// 🔹 Pastikan setting storage_type sudah ada (default = DROPBOX)
	var count int64
	if err := config.DB.Model(&models.Setting{}).
		Where("setting_key = ?", "storage_type").
		Count(&count).Error; err == nil && count == 0 {
		setting := models.Setting{Key: "storage_type", Value: "DROPBOX"}
		if err := config.DB.Create(&setting).Error; err != nil {
			log.Printf("[WARN] Gagal membuat default storage_type: %v\n", err)
		} else {
			log.Println("[INIT] storage_type default diset ke DROPBOX")
		}
	}

	// Routing backend & frontend
	r := gin.Default()

	// Tambahkan setelah r := gin.Default()
	r.Use(middleware.CORS())

	routes.PublicRoutes(r)
	routes.AuthRoutes(r)

	// Jalankan server
	log.Printf("Server berjalan di http://localhost:8084")
	r.Run(":8084")
}
