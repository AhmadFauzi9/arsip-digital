// FILE: backend/models/user_permission.go
package models

import "time"

type UserPermission struct {
	ID             uint      `gorm:"primaryKey" json:"id"`
	UserID         uint      `gorm:"index;not null" json:"user_id"`
	PermissionCode string    `gorm:"size:120;index;not null" json:"permission_code"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}
