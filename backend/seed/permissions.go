// backend/seed/permissions.go
package seed

import (
	"errors"
	"fmt"
	"log"
	"strings"

	"arsip-digital/backend/models"

	"gorm.io/gorm"
)

type PermSeed struct {
	Code string
	Name string
	Desc string
}

var DefaultPermissions = []PermSeed{
	{Code: "user.create", Name: "Buat Akun", Desc: "Dapat membuat akun pengguna baru"},
	{Code: "access.manage", Name: "Kelola Akses", Desc: "Dapat mengatur permission user"},
	{Code: "settings.manage", Name: "Kelola Settings", Desc: "Dapat mengatur setting aplikasi"},
	{Code: "guru.manage", Name: "Kelola Data Guru", Desc: "CRUD data guru"},
	{Code: "wali_kelas.manage", Name: "Kelola Wali Kelas", Desc: "Kelola penugasan wali kelas"},
	{Code: "koordinator.manage", Name: "Kelola Koordinator", Desc: "Kelola koordinator per unit"},
	{Code: "mapel.manage", Name: "Kelola Mapel", Desc: "Kelola master mapel per unit"},
}

var DefaultRolePermissions = map[string][]string{
	"admin": {"user.create", "access.manage", "settings.manage"},
}

func EnsurePermissions(db *gorm.DB) error {
	if db == nil {
		return fmt.Errorf("db is nil")
	}

	return db.Transaction(func(tx *gorm.DB) error {
		// 1) upsert master permissions
		for _, s := range DefaultPermissions {
			code := strings.ToLower(strings.TrimSpace(s.Code))

			var p models.Permission
			err := tx.Where("code = ?", code).First(&p).Error
			if err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					p = models.Permission{Code: code, Name: s.Name, Description: s.Desc}
					if err := tx.Create(&p).Error; err != nil {
						return fmt.Errorf("create permission %s failed: %w", code, err)
					}
				} else {
					return fmt.Errorf("query permission %s failed: %w", code, err)
				}
			} else {
				_ = tx.Model(&p).Updates(map[string]any{
					"name":        s.Name,
					"description": s.Desc,
				}).Error
			}
		}

		// 2) ensure default role-permissions (pakai PermissionCode)
		for role, codes := range DefaultRolePermissions {
			r := strings.ToLower(strings.TrimSpace(role))
			for _, c := range codes {
				code := strings.ToLower(strings.TrimSpace(c))

				var rp models.RolePermission
				err := tx.Where("role = ? AND permission_code = ?", r, code).First(&rp).Error
				if err != nil {
					if errors.Is(err, gorm.ErrRecordNotFound) {
						rp = models.RolePermission{Role: r, PermissionCode: code}
						if err := tx.Create(&rp).Error; err != nil {
							return fmt.Errorf("create role_permission %s:%s failed: %w", r, code, err)
						}
					} else {
						return fmt.Errorf("query role_permission %s:%s failed: %w", r, code, err)
					}
				}
			}
		}

		log.Println("[INIT] Permissions seeded automatically.")
		return nil
	})
}
