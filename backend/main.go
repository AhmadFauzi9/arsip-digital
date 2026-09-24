// FILE: backend/main.go
package main

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/middleware"
	"arsip-digital/backend/migrations"
	"arsip-digital/backend/models"
	"arsip-digital/backend/routes"
	"arsip-digital/backend/seed"
	"arsip-digital/backend/worker"
	"fmt"
	"log"
	"os"
	"os/exec"
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

// Fungsi untuk membuat Superuser otomatis jika belum ada
func SeedSuperuser() {
	var user models.User

	// Tapi cek spesifik: Apakah user dengan nama "superuser" sudah ada?
	err := config.DB.Where("name = ?", "superuser").First(&user).Error

	// Jika terjadi error (biasanya karena record tidak ditemukan), maka buat akun baru
	if err != nil {
		// Data Superuser Default
		password := "jipau" // Password default
		hashedPassword, _ := bcrypt.GenerateFromPassword([]byte(password), 14)

		superuser := models.User{
			Name:     "Jipau",
			Email:    "ahmad.uzzi9@gmail.com",
			Password: string(hashedPassword),
			Role:     "superuser",
		}

		if createErr := config.DB.Create(&superuser).Error; createErr != nil {
			log.Printf("[INIT] Gagal membuat Superuser: %v", createErr)
		} else {
			log.Println("==============================================")
			log.Println("[INIT] AKUN SUPERUSER BERHASIL DIBUAT")
			log.Println("[INIT] Username : Jipau")
			log.Println("[INIT] Email    : ahmad.uzzi9@gmail.com")
			log.Println("[INIT] Password : " + password)
			log.Println("==============================================")
		}
	} else {
		// Opsional: Beri tahu di log bahwa superuser sudah ada
		log.Println("[INIT] Akun superuser sudah tersedia. Skip seeding.")
	}
}

func main() {
	if os.Getenv("GIN_MODE") != "debug" {
		gin.SetMode(gin.ReleaseMode)
	}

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
		log.Println("Peringatan: Koneksi ke Redis gagal. Aplikasi akan berhenti.")
	}

	// === CHECK PACKAGE PYTHON ===
	cmd := exec.Command("/home/jipau/arsip-digital/.venv/bin/python", "-m", "pip", "list")
	output, err := cmd.CombinedOutput()
	if err != nil {
		fmt.Println("Error Python Check:", err)
		// return // Opsional: return jika python wajib
	}
	fmt.Println("=== Package Python Terinstall ===")
	fmt.Println(string(output))

	// Migrasi model (Master didahulukan sebelum model anak yang memiliki foreign key)
	allModels := []any{
		&models.Guru{},
		&models.User{},
		&models.MasterTahunAjaran{},
		&models.MasterKelas{},
		&models.ArsipIjazah{},
		&models.SKL{},
		&models.BerkasSiswa{},
		&models.Siswa{},
		&models.MasterJabatan{},
		&models.MasterTahun{},
		&models.LogPerubahanIjazah{},
		&models.LogUploadFileIjazah{},
		&models.LogUploadBatchIjazah{},
		&models.LogUploadFileSKL{},
		&models.LogUploadBatchSKL{},
		&models.Setting{},
		&models.WaliKelas{},
		&models.BerkasSiswaArsip{},
		&models.BerkasSiswaTrash{},

		// Permission models (pastikan model ini memang ada di project kamu)
		&models.Permission{},
		&models.RolePermission{},
		&models.UserPermission{},

		&models.MasterKoordinator{},
		&models.Koordinator{},
		&models.MasterMapel{},
		&models.AuditLog{},
	}

	if err := config.DB.AutoMigrate(allModels...); err != nil {
		log.Fatalf("Migrasi gagal: %v", err)
	} else {
		log.Println("Migrasi berhasil.")
		_ = migrations.RunBatch9Migration(config.DB)
	}

	// 🔹 SEED SUPERUSER (Jalankan setelah migrasi)
	SeedSuperuser()

	// 🔹 Seed permission otomatis (menggantikan tombol bootstrap)
	if err := seed.EnsurePermissions(config.DB); err != nil {
		// dibuat non-fatal agar behaviour aplikasi yang sudah ada tidak “mati total”
		log.Printf("[WARN] EnsurePermissions gagal: %v", err)
	}

	// 🔹 Pastikan setting storage_type sudah ada
	var settingCount int64
	if err := config.DB.Model(&models.Setting{}).
		Where("setting_key = ?", "storage_type").
		Count(&settingCount).Error; err == nil && settingCount == 0 {
		setting := models.Setting{Key: "storage_type", Value: "DROPBOX"}
		if err := config.DB.Create(&setting).Error; err != nil {
			log.Printf("[WARN] Gagal membuat default storage_type: %v\n", err)
		} else {
			log.Println("[INIT] storage_type default diset ke DROPBOX")
		}
	}

	// 🔹 Worker Package & Schedulers (TD-010 & TD-009 Dangling Recovery)
	worker.RecoverDanglingBatches()
	worker.StartRetentionScheduler(24 * time.Hour)

	// Routing backend & frontend
	r := gin.Default()
	r.Use(middleware.CORS())

	routes.PublicRoutes(r)
	routes.AuthRoutes(r)

	// Jalankan server
	port := os.Getenv("PORT")
	if port == "" {
		port = os.Getenv("APP_PORT")
	}
	if port == "" {
		port = "8084"
	}
	log.Printf("Starting server on :%s", port)
	if err := r.Run(":" + port); err != nil {
		log.Fatalf("Fatal: Gagal menjalankan server HTTP: %v", err)
	}
}
