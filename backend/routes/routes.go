// FILE: backend/routes/routes.go
package routes

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// PublicRoutes mengatur semua route publik dan statis
func PublicRoutes(r *gin.Engine) {
	// Static untuk JS, CSS, dan asset
	r.Static("/js", "../frontend/js")         // Modular JS
	r.Static("/css", "../frontend/css")       // CSS hasil refactor
	r.Static("/assets", "../frontend/assets") // Gambar/icon
	r.Static("/templates", "../frontend/templates")

	// ==================== SAAT MENGGUNAKAN REACT ====================
	r.GET("/", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"message": "Backend API aktif"})
	})
}
