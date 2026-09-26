// FILE: backend/middleware/authMiddleware.go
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

// AuthMiddleware: Memverifikasi token JWT & Mengambil data User
func AuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		jwtSecret := config.GetEnv("JWT_SECRET", "")
		if jwtSecret == "" {
			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "Konfigurasi JWT_SECRET tidak ditemukan."})
			return
		}

		db := config.DB
		// 1. Coba ambil token dari Header
		authHeader := c.GetHeader("Authorization")

		// Bersihkan header sampah jika client mengirimkan literal "null" atau "undefined"
		if authHeader == "Bearer null" || authHeader == "Bearer undefined" || authHeader == "Bearer " {
			authHeader = ""
		}

		// 2. Jika Header kosong, coba ambil dari Cookie (Penting untuk Next.js)
		if authHeader == "" {
			if cookieToken, err := c.Cookie("token"); err == nil && cookieToken != "" {
				authHeader = "Bearer " + cookieToken
			}
		}

		// 3. Jika masih kosong, coba ambil dari Query Param (Untuk fitur download)
		if authHeader == "" {
			tokenQuery := c.Query("auth")
			if tokenQuery != "" {
				authHeader = "Bearer " + tokenQuery
			}
		}

		if authHeader == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Token otorisasi tidak ditemukan."})
			return
		}

		if !strings.HasPrefix(authHeader, "Bearer ") {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Format token salah. Gunakan 'Bearer <token>'."})
			return
		}

		tokenString := strings.TrimPrefix(authHeader, "Bearer ")

		token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
			if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
				return nil, fmt.Errorf("metode signing tidak valid: %v", token.Header["alg"])
			}
			return []byte(jwtSecret), nil
		})

		if err != nil || !token.Valid {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Token tidak valid atau kadaluarsa."})
			return
		}

		claims, ok := token.Claims.(jwt.MapClaims)
		if !ok {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Klaim token rusak."})
			return
		}

		// --- Parsing User ID dengan Aman ---
		var parsedUserID uint = 0
		userIDClaim := claims["user_id"]

		if idFloat, ok := userIDClaim.(float64); ok {
			parsedUserID = uint(idFloat)
		} else if idInt, ok := userIDClaim.(int); ok {
			parsedUserID = uint(idInt)
		} else if idInt64, ok := userIDClaim.(int64); ok {
			parsedUserID = uint(idInt64)
		}

		// Ambil Data User Lengkap dari Database
		var user models.User
		if err := db.First(&user, parsedUserID).Error; err != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "User tidak ditemukan di database."})
			return
		}

		// Simpan data ke Context agar bisa dipakai di Controller
		c.Set("user_id", parsedUserID)
		c.Set("user", user)

		// Set Role dari DB (lebih realtime)
		c.Set("role", user.Role)

		// Load permission halus (fine-grained).
		// Jika tabel belum ada → tetap aman karena builtin fallback.
		if perms, err := LoadEffectivePermissions(user); err == nil {
			c.Set("permissions", perms)
		} else {
			c.Set("permissions", []string{})
		}

		c.Next()
	}
}
