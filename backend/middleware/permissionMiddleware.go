// FILE: backend/middleware/permissionMiddleware.go
package middleware

import (
	"errors"
	"net/http"
	"strings"

	"arsip-digital/backend/config"
	"arsip-digital/backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// BuiltinPermissionCodes dipakai untuk bootstrap (seed) dan fallback jika tabel permission belum ada.
var BuiltinPermissionCodes = []models.Permission{
	{Code: "access.manage", Name: "Kelola Akses", Description: "Kelola role & permission user (grant/revoke)."},
	{Code: "user.create", Name: "Buat Akun", Description: "Buat akun baru (register)."},
	{Code: "settings.manage", Name: "Kelola Settings", Description: "Ubah konfigurasi aplikasi."},

	{Code: "master.kelas.manage", Name: "Kelola Master Kelas", Description: "CRUD master kelas (jika dipakai)."},
	{Code: "master.tahun.manage", Name: "Kelola Master Tahun", Description: "CRUD master tahun (jika dipakai)."},

	// Placeholder menu guru (untuk tahap berikutnya)
	{Code: "guru.manage", Name: "Kelola Data Guru", Description: "CRUD data guru."},
	{Code: "wali_kelas.manage", Name: "Kelola Wali Kelas", Description: "CRUD wali kelas."},
	{Code: "koordinator.manage", Name: "Kelola Koordinator", Description: "CRUD koordinator."},
	{Code: "mapel.manage", Name: "Kelola Mapel", Description: "CRUD mapel."},
}

// BuiltinRolePermissions fallback default per role.
// superuser selalu dianggap punya semua permission.
var BuiltinRolePermissions = map[string][]string{
	"admin": {
		"access.manage",
		"user.create",
		"settings.manage",
		"master.kelas.manage",
		"master.tahun.manage",
	},
	"guru":  {},
	"siswa": {},
}

// RequirePermissions mengizinkan request jika user punya salah satu permission yang diminta.
// Superuser selalu lolos.
func RequirePermissions(anyOf ...string) gin.HandlerFunc {
	want := make([]string, 0, len(anyOf))
	for _, p := range anyOf {
		p = strings.ToLower(strings.TrimSpace(p))
		if p != "" {
			want = append(want, p)
		}
	}

	return func(c *gin.Context) {
		userData, ok := c.Get("user")
		if !ok {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
			c.Abort()
			return
		}

		user, ok := userData.(models.User)
		if !ok {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Tipe user tidak valid"})
			c.Abort()
			return
		}

		role := strings.ToLower(strings.TrimSpace(user.Role))
		if role == "superuser" {
			c.Next()
			return
		}

		perms := getPermissionsFromContext(c)
		if perms == nil {
			loaded, _ := LoadEffectivePermissions(user)
			perms = sliceToSet(loaded)
			c.Set("permissions", loaded)
		}

		if hasAnyPermission(perms, want) {
			c.Next()
			return
		}

		c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
		c.Abort()
	}
}

func hasAnyPermission(have map[string]bool, want []string) bool {
	if have == nil {
		return false
	}
	for _, p := range want {
		if have[p] || have["*"] {
			return true
		}
	}
	return false
}

func getPermissionsFromContext(c *gin.Context) map[string]bool {
	val, ok := c.Get("permissions")
	if !ok || val == nil {
		return nil
	}
	s, ok := val.([]string)
	if !ok {
		return nil
	}
	return sliceToSet(s)
}

func sliceToSet(s []string) map[string]bool {
	m := map[string]bool{}
	for _, v := range s {
		v = strings.ToLower(strings.TrimSpace(v))
		if v != "" {
			m[v] = true
		}
	}
	return m
}

// LoadEffectivePermissions: builtin(role) + DB role_permissions + DB user_permissions.
// Jika tabel belum ada → aman (fallback builtin saja).
func LoadEffectivePermissions(user models.User) ([]string, error) {
	role := strings.ToLower(strings.TrimSpace(user.Role))

	if role == "superuser" {
		return []string{"*"}, nil
	}

	set := sliceToSet(BuiltinRolePermissions[role])

	if rolePerms, err := loadRolePermissionsFromDB(role); err == nil {
		for _, p := range rolePerms {
			set[p] = true
		}
	}

	if userPerms, err := loadUserPermissionsFromDB(user.ID); err == nil {
		for _, p := range userPerms {
			set[p] = true
		}
	}

	out := make([]string, 0, len(set))
	for k := range set {
		out = append(out, k)
	}
	return out, nil
}

func loadRolePermissionsFromDB(role string) ([]string, error) {
	if role == "" {
		return nil, errors.New("role kosong")
	}

	var rows []models.RolePermission
	err := config.DB.Where("role = ?", role).Find(&rows).Error
	if err != nil {
		return nil, err
	}

	codes := make([]string, 0, len(rows))
	for _, r := range rows {
		code := strings.ToLower(strings.TrimSpace(r.PermissionCode))
		if code != "" {
			codes = append(codes, code)
		}
	}
	return codes, nil
}

func loadUserPermissionsFromDB(userID uint) ([]string, error) {
	if userID == 0 {
		return nil, errors.New("user_id kosong")
	}

	var rows []models.UserPermission
	err := config.DB.Where("user_id = ?", userID).Find(&rows).Error
	if err != nil {
		return nil, err
	}

	codes := make([]string, 0, len(rows))
	for _, r := range rows {
		code := strings.ToLower(strings.TrimSpace(r.PermissionCode))
		if code != "" {
			codes = append(codes, code)
		}
	}
	return codes, nil
}

// EnsurePermissionTables: migrate tabel permission.
func EnsurePermissionTables() error {
	return config.DB.AutoMigrate(
		&models.Permission{},
		&models.RolePermission{},
		&models.UserPermission{},
	)
}

// (Opsional) helper missing-table detector jika Anda butuh lebih defensive.
// Saat ini tidak dipakai karena error "table missing" di-handle aman via bootstrap flow.
func isMissingTableError(err error) bool {
	if err == nil {
		return false
	}
	msg := strings.ToLower(err.Error())
	if strings.Contains(msg, "doesn't exist") || strings.Contains(msg, "error 1146") {
		return true
	}
	return errors.Is(err, gorm.ErrInvalidDB)
}
