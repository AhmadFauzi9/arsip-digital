package middleware

import (
	"fmt"
	"net/http"
	"strings"

	"arsip-digital/backend/config"
	"arsip-digital/backend/models"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

// AuthMiddleware memverifikasi token JWT untuk rute yang dilindungi
func AuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		jwtSecret := config.GetEnv("JWT_SECRET", "")
		if jwtSecret == "" {
			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "Konfigurasi JWT_SECRET tidak ditemukan di server."})
			return
		}

		// tambahkan di awal fungsi middleware untuk akses DB
		db := config.DB

		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			// --- PATCH TAMBAHAN: cek token dari query param ?auth= ---
			tokenQuery := c.Query("auth")
			if tokenQuery != "" {
				authHeader = "Bearer " + tokenQuery
			}
			// --- END PATCH ---
		}

		if authHeader == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Token otorisasi tidak ditemukan di header."})
			return
		}

		if !strings.HasPrefix(authHeader, "Bearer ") {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Format token tidak valid. Gunakan 'Bearer <token>'."})
			return
		}

		tokenString := strings.TrimPrefix(authHeader, "Bearer ")

		token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
			if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
				return nil, fmt.Errorf("metode signing token tidak valid: %v", token.Header["alg"])
			}
			return []byte(jwtSecret), nil
		})

		if err != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Token tidak valid atau verifikasi gagal.", "detail": err.Error()})
			return
		}

		if !token.Valid {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Token tidak valid (verifikasi gagal atau kadaluarsa)."})
			return
		}

		claims, ok := token.Claims.(jwt.MapClaims)
		if !ok {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Format klaim token tidak valid."})
			return
		}

		// --- PERBAIKAN DI SINI UNTUK user_id ---
		var parsedUserID uint = 0 // Default ke 0 jika tidak bisa di-parse
		userIDClaim := claims["user_id"]

		// Coba parse sebagai float64 (umum untuk angka di JSON)
		if idFloat, ok := userIDClaim.(float64); ok {
			parsedUserID = uint(idFloat)
		} else if idInt, ok := userIDClaim.(int); ok { // Coba parse sebagai int
			parsedUserID = uint(idInt)
		} else if idInt64, ok := userIDClaim.(int64); ok { // Coba parse sebagai int64 (jika lebih besar)
			parsedUserID = uint(idInt64)
		} else {
			// Opsional: Log peringatan jika tipe user_id tidak sesuai ekspektasi
			fmt.Printf("Peringatan: Klaim user_id memiliki tipe yang tidak diharapkan (%T): %v\n", userIDClaim, userIDClaim)
		}
		c.Set("user_id", parsedUserID) // Set user_id yang sudah di-parse ke konteks Gin

		// Tambahkan ini untuk query data lengkap user
		var user models.User
		if err := db.First(&user, parsedUserID).Error; err != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "User tidak ditemukan dalam database."})
			return
		}

		// Set data user ke konteks
		c.Set("user", user)
		// --- AKHIR PERBAIKAN UNTUK user_id ---

		if role, ok := claims["role"].(string); ok {
			c.Set("role", role)
		}

		c.Next()
	}
}

// validasi admin
func AdminAuth() gin.HandlerFunc {
	return func(c *gin.Context) {
		role := c.MustGet("role").(string)
		if role != "admin" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Akses hanya untuk admin"})
			c.Abort()
			return
		}
		c.Next()
	}
}
