package helper

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
)

// Mengambil nilai dari tabel setting berdasarkan key
func GetSettingValue(key string) string {
	var setting models.Setting
	result := config.DB.Where("setting_key = ?", "storage_type").First(&setting)
	if result.Error != nil {
		return "" // jika tidak ditemukan, kosongkan
	}
	return setting.Value
}
