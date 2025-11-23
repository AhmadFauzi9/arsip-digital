package controllers

import (
	"fmt"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"time"

	"github.com/gin-gonic/gin"
)

func BackupDatabase(c *gin.Context) {
	backupPath := filepath.Join(os.TempDir(), fmt.Sprintf("arsip_backup_%d.sql", time.Now().Unix()))
	cmd := exec.Command("mysqldump", "-u", "root", "-p"+os.Getenv("DB_PASSWORD"), os.Getenv("DB_NAME"))
	outfile, err := os.Create(backupPath)
	if err != nil {
		log.Println("Backup error:", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat file backup"})
		return
	}
	defer outfile.Close()

	cmd.Stdout = outfile
	if err := cmd.Run(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menjalankan backup: " + err.Error()})
		return
	}

	c.FileAttachment(backupPath, "arsip_backup.sql")
}

func RestoreDatabase(c *gin.Context) {
	file, err := c.FormFile("sql_file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File SQL tidak ditemukan"})
		return
	}

	savePath := filepath.Join(os.TempDir(), file.Filename)
	if err := c.SaveUploadedFile(file, savePath); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan file SQL"})
		return
	}

	cmd := exec.Command("mysql", "-u", "root", "-p"+os.Getenv("DB_PASSWORD"), os.Getenv("DB_NAME"))
	infile, _ := os.Open(savePath)
	defer infile.Close()
	cmd.Stdin = infile

	if err := cmd.Run(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal melakukan restore: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Restore berhasil"})
}
