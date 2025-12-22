package controllers

import (
	"arsip-digital/backend/models"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
)

// GetUserProfile menangani endpoint /api/dashboard/
// Mengambil user_id dan role dari konteks Gin yang disetel oleh AuthMiddleware
func GetUserProfile(c *gin.Context) {
	userData, exists := c.Get("user")
	if !exists {
		log.Printf("Error: Data user tidak ditemukan")
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Data user tidak ditemukan"})
		return
	}

	user, ok := userData.(models.User)
	if !ok {
		log.Printf("Error: Tipe data user tidak valid")
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Tipe data user tidak valid"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"id":       user.ID,
		"username": user.Name,
		"email":    user.Email,
		"role":     user.Role,
	})
}
