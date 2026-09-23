// FILE: backend/models/permission.go
package models

import "time"

type Permission struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	Code        string    `gorm:"size:120;uniqueIndex;not null" json:"code"`
	Name        string    `gorm:"size:150" json:"name"`
	Description string    `gorm:"size:255" json:"description"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}
