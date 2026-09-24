// backend/helper/audit.go
package helper

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"fmt"
	"time"

	"github.com/gin-gonic/gin"
)

// LogAudit mencatat aktivitas mutasi/akses penting ke dalam database audit_logs
func LogAudit(c *gin.Context, action, module, targetID, detail string, targetName ...string) {
	if config.DB == nil {
		return
	}

	var userID uint
	var userName string

	if c != nil {
		if uid, exists := c.Get("user_id"); exists {
			if id, ok := uid.(uint); ok {
				userID = id
			}
		}
		if uVal, exists := c.Get("user"); exists {
			if u, ok := uVal.(models.User); ok {
				userName = u.Name
				if userName == "" {
					userName = u.Email
				}
			}
		}
		if userName == "" {
			userName = c.GetString("user_name")
		}
	}

	tName := ""
	if len(targetName) > 0 {
		tName = targetName[0]
	}

	ip := ""
	if c != nil {
		ip = c.ClientIP()
	}

	logEntry := models.AuditLog{
		UserID:     userID,
		UserName:   userName,
		Action:     action,
		Module:     module,
		TargetID:   targetID,
		TargetName: tName,
		Detail:     detail,
		IPAddress:  ip,
		CreatedAt:  time.Now(),
	}

	go func(entry models.AuditLog) {
		if err := config.DB.Create(&entry).Error; err != nil {
			fmt.Printf("[AUDIT-LOG-WARN] Gagal mencatat audit log: %v\n", err)
		}
	}(logEntry)
}
