package models

import "gorm.io/gorm"

type Koordinator struct {
	gorm.Model

	MasterKoordinatorID uint              `gorm:"not null;index;uniqueIndex:uk_koord" json:"master_koordinator_id"`
	MasterKoordinator   MasterKoordinator `gorm:"foreignKey:MasterKoordinatorID" json:"master_koordinator"`

	GuruID uint `gorm:"not null;index;uniqueIndex:uk_koord" json:"guru_id"`
	Guru   Guru `gorm:"foreignKey:GuruID" json:"guru"`

	// format: "2025-2026"
	TahunAjaran string `gorm:"type:varchar(20);not null;index;uniqueIndex:uk_koord" json:"tahun_ajaran"`
}
