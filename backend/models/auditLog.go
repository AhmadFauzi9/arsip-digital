// backend/models/auditLog.go
package models

import "time"

type AuditLog struct {
	ID         uint      `gorm:"primaryKey" json:"id"`
	UserID     uint      `json:"user_id"`
	UserName   string    `gorm:"size:150" json:"user_name"`
	Action     string    `gorm:"size:50;not null;index" json:"action"` // CREATE, UPDATE, DELETE, LOGIN, EXPORT, RESTORE, PERMANENT_DELETE
	Module     string    `gorm:"size:50;not null;index" json:"module"` // SKL, IJAZAH, BERKAS_SISWA, MASTER_KELAS, MASTER_TAHUN, USER, AUTH
	TargetID   string    `gorm:"size:100" json:"target_id"`
	TargetName string    `gorm:"size:255" json:"target_name"`
	Detail     string    `gorm:"type:text" json:"detail"` // JSON detail perubahan
	IPAddress  string    `gorm:"size:50" json:"ip_address"`
	CreatedAt  time.Time `gorm:"index" json:"created_at"`
}

func (AuditLog) TableName() string {
	return "audit_logs"
}
