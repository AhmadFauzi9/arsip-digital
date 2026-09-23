// FILE: backend/models/role_permission.go
package models

import "time"

type RolePermission struct {
	ID             uint      `gorm:"primaryKey" json:"id"`
	Role           string    `gorm:"size:50;index;not null" json:"role"`
	PermissionCode string    `gorm:"size:120;index;not null" json:"permission_code"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}
