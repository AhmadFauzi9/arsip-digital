// FILE: backend/middlewares/roleMiddleware.go

package middleware

import (
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
)

// RequireRoles: Middleware Fleksibel untuk Cek Izin Bertingkat
// Contoh penggunaan: RequireRoles("admin", "superuser")
func RequireRoles(allowedRoles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		// Ambil role user yang sudah diset oleh AuthMiddleware
		userRole, exists := c.Get("role")
		if !exists {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Role user tidak terdeteksi."})
			return
		}

		roleStr := userRole.(string)

		// Loop cek apakah role user ada dalam daftar yang diizinkan
		isAllowed := false
		for _, allowed := range allowedRoles {
			if roleStr == allowed {
				isAllowed = true
				break
			}
		}

		if !isAllowed {
			// Mengembalikan 403 Forbidden (Dilarang) alih-alih 401 Unauthorized
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"error":   "Akses Ditolak: Anda tidak memiliki izin untuk fitur ini.",
				"message": fmt.Sprintf("Role Anda '%s' tidak diizinkan.", roleStr),
			})
			return
		}

		c.Next()
	}
}
