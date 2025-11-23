// FILE: backend/middlewares/roleMiddleware.go

package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// RequireRoles hanya memperbolehkan role tertentu untuk mengakses endpoint
func RequireRoles(allowedRoles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		roleVal, exists := c.Get("role")
		if !exists {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Role tidak ditemukan dalam token."})
			c.Abort()
			return
		}

		role := roleVal.(string)
		for _, allowed := range allowedRoles {
			if role == allowed {
				c.Next()
				return
			}
		}

		c.JSON(http.StatusForbidden, gin.H{"error": "Akses ditolak. Role tidak memiliki izin."})
		c.Abort()
	}
}
