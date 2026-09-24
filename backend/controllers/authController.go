package controllers

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"fmt"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

// Struct Input diperbarui untuk mendukung Multi-Jabatan & Data Personal Guru
type RegisterInput struct {
	// Data Akun Dasar (User)
	Name     string `json:"name" binding:"required"`
	Email    string `json:"email"`
	Password string `json:"password" binding:"required"`
	Role     string `json:"role" binding:"required"`

	// Data Profil Umum (Guru & Siswa)
	NamaLengkap  string `json:"nama_lengkap"`
	TempatLahir  string `json:"tempat_lahir"`
	TanggalLahir string `json:"tanggal_lahir"`
	JenisKelamin string `json:"jenis_kelamin"`

	// Data Khusus Guru
	// Jabatan string `json:"jabatan"` <-- INI DIHAPUS, diganti dengan ID
	JabatanIDs []uint `json:"jabatan_ids"` // Menerima array ID, contoh: [1, 2]
	NoHp       string `json:"no_hp"`
	NipNiy     string `json:"nip_niy"`

	// Data Khusus Siswa
	NISN  string `json:"nisn"`
	Induk string `json:"induk"`
}

// Register: Logic Transaksional untuk membuat User + Profil (Guru/Siswa)
func Register(c *gin.Context) {
	var input RegisterInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data input tidak valid: " + err.Error()})
		return
	}

	// 1. Hash Password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(input.Password), 14)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memproses password"})
		return
	}

	// 2. Mulai Transaksi Database
	tx := config.DB.Begin()

	// 3. Buat Data User Dasar
	user := models.User{
		Name:     input.Name, // Username atau NISN
		Email:    input.Email,
		Password: string(hashedPassword),
		Role:     input.Role,
	}

	if err := tx.Create(&user).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat akun user: " + err.Error()})
		return
	}

	// 4. Cek Role dan Simpan Profil Tambahan
	switch input.Role {
	case "guru":
		// Logic Multi-Jabatan: Ambil data jabatan dari tabel master
		var jabatans []models.MasterJabatan
		if len(input.JabatanIDs) > 0 {
			if err := tx.Where("id IN ?", input.JabatanIDs).Find(&jabatans).Error; err != nil {
				tx.Rollback()
				c.JSON(http.StatusBadRequest, gin.H{"error": "ID Jabatan tidak valid"})
				return
			}
		}

		guru := models.Guru{
			UserID:       user.ID,
			NamaLengkap:  input.NamaLengkap,
			TempatLahir:  input.TempatLahir,
			TanggalLahir: input.TanggalLahir,
			JenisKelamin: input.JenisKelamin,
			NoHp:         input.NoHp,   // Baru
			NipNiy:       input.NipNiy, // Baru
			Jabatans:     jabatans,     // GORM otomatis isi tabel pivot guru_jabatans
		}
		if err := tx.Create(&guru).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan data guru: " + err.Error()})
			return
		}

	case "siswa":
		siswa := models.Siswa{
			UserID:       user.ID,
			NISN:         input.NISN,
			Induk:        input.Induk,
			NamaLengkap:  input.NamaLengkap,
			TempatLahir:  input.TempatLahir,
			TanggalLahir: input.TanggalLahir,
			JenisKelamin: input.JenisKelamin,
		}
		if err := tx.Create(&siswa).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan data siswa: " + err.Error()})
			return
		}
	}

	// 5. Commit Transaksi
	tx.Commit()

	helper.LogAudit(c, "CREATE", "USER", fmt.Sprintf("%d", user.ID), fmt.Sprintf("Registrasi user baru: %s (%s)", user.Name, user.Role), user.Name)

	c.JSON(http.StatusCreated, gin.H{
		"message": "User berhasil didaftarkan!",
		"user_id": user.ID,
		"role":    user.Role,
	})
}

type LoginInput struct {
	Name     string `json:"name" binding:"required"`
	Password string `json:"password" binding:"required"`
}

// Verifikasi email & password lalu buat JWT token /////////////////////////////////////////
func Login(c *gin.Context) {
	var input LoginInput
	var user models.User

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := config.DB.Where("LOWER(name) = ?", input.Name).First(&user).Error; err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Username atau password salah"})
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(input.Password)); err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Password salah"})
		return
	}

	jwtSecret := config.GetEnv("JWT_SECRET", "")
	if jwtSecret == "" {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "JWT_SECRET tidak dikonfigurasi."})
		return
	}

	claims := jwt.MapClaims{
		"user_id": user.ID,
		"role":    user.Role,
		"exp":     time.Now().Add(time.Hour * 24).Unix(),
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString([]byte(jwtSecret))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat token: " + err.Error()})
		return
	}

	// Tanamkan token dan role ke dalam Cookie HTTP-Only
	c.SetCookie("token", tokenString, 3600*24, "/", "", false, true)
	c.SetCookie("role", user.Role, 3600*24, "/", "", false, false)

	helper.LogAudit(c, "LOGIN", "AUTH", fmt.Sprintf("%d", user.ID), fmt.Sprintf("User %s berhasil login (Role: %s)", user.Name, user.Role), user.Name)

	c.JSON(http.StatusOK, gin.H{
		"token": tokenString,
		"user": gin.H{
			"id":    user.ID,
			"name":  user.Name,
			"email": user.Email,
			"role":  user.Role,
		},
	})
}

// Logout: Menghapus cookie autentikasi dari browser
func Logout(c *gin.Context) {
	// Hapus cookie token dan role dengan menyetel maxAge ke -1
	c.SetCookie("token", "", -1, "/", "", false, true)
	c.SetCookie("role", "", -1, "/", "", false, false)

	c.JSON(http.StatusOK, gin.H{
		"message": "Berhasil logout",
	})
}
