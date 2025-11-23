// FILE: backend/routes/routes.go
package routes

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// PublicRoutes mengatur semua route publik dan statis
func PublicRoutes(r *gin.Engine) {
	// ==================== STATIC FILE SERVING ====================
	// Load template dari folder yang telah direstrukturisasi
	// r.LoadHTMLGlob("../frontend/templates/*.html")

	// Static untuk JS, CSS, dan asset
	r.Static("/js", "../frontend/js")         // Modular JS
	r.Static("/css", "../frontend/css")       // CSS hasil refactor
	r.Static("/assets", "../frontend/assets") // Gambar/icon
	r.Static("/templates", "../frontend/templates")

	// ==================== SAAT MENGGUNAKAN REACT ====================
	r.GET("/", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"message": "Backend API aktif"})
	})

	// ==================== PAGE ROUTES ====================
	// r.GET("/", func(c *gin.Context) {
	// 	c.Redirect(http.StatusFound, "/login") // Redirect default
	// })

	// r.GET("/login", func(c *gin.Context) {
	// 	c.HTML(http.StatusOK, "login.html", nil)
	// })

	// r.GET("/register", func(c *gin.Context) {
	// 	c.HTML(http.StatusOK, "register.html", nil)
	// })

	// r.GET("/dashboard", func(c *gin.Context) {
	// 	c.HTML(http.StatusOK, "dashboard.html", nil)
	// })

	// // ==== Group: Arsip Ijazah ====
	// r.GET("/dashboard/arsip-ijazah", func(c *gin.Context) {
	// 	c.HTML(http.StatusOK, "arsip-ijazah.html", nil)
	// })

	// r.GET("/dashboard/upload-ijazah", func(c *gin.Context) {
	// 	c.HTML(http.StatusOK, "upload-ijazah.html", nil)
	// })

	// r.GET("/dashboard/upload-skl", func(c *gin.Context) {
	// 	c.HTML(http.StatusOK, "upload-skl.html", nil)
	// })

	// r.GET("/dashboard/trash-ijazah", func(c *gin.Context) {
	// 	c.HTML(http.StatusOK, "trash-ijazah.html", nil)
	// })

	// r.GET("/dashboard/backup-restore", func(c *gin.Context) {
	// 	c.HTML(http.StatusOK, "backup-restore.html", nil)
	// })

	// r.GET("/dashboard/log-uploaded", func(c *gin.Context) {
	// 	c.HTML(http.StatusOK, "log-uploaded-ijazah.html", nil)
	// })

	// r.GET("/dashboard/settings", func(c *gin.Context) {
	// 	c.HTML(http.StatusOK, "settings.html", nil)
	// })

	// r.GET("/dashboard/skl", func(c *gin.Context) {
	// 	c.HTML(http.StatusOK, "skl.html", nil)
	// })

}
