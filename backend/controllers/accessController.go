// FILE: backend/controllers/accessController.go
package controllers

import (
	"net/http"
	"sort"
	"strconv"
	"strings"

	"arsip-digital/backend/config"
	"arsip-digital/backend/middleware"
	"arsip-digital/backend/models"

	"github.com/gin-gonic/gin"
)

// BootstrapAccess idempotent: aman dipanggil berkali-kali.
func BootstrapAccess(c *gin.Context) {
	if err := middleware.EnsurePermissionTables(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal migrasi tabel akses", "details": err.Error()})
		return
	}

	// Upsert permissions
	for _, p := range middleware.BuiltinPermissionCodes {
		code := strings.ToLower(strings.TrimSpace(p.Code))
		if code == "" {
			continue
		}

		var existing models.Permission
		err := config.DB.Where("code = ?", code).First(&existing).Error
		if err != nil {
			np := models.Permission{Code: code, Name: p.Name, Description: p.Description}
			if err2 := config.DB.Create(&np).Error; err2 != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal seed permission", "details": err2.Error()})
				return
			}
			continue
		}

		existing.Name = p.Name
		existing.Description = p.Description
		_ = config.DB.Save(&existing).Error
	}

	// Seed role_permissions (default)
	for role, perms := range middleware.BuiltinRolePermissions {
		role = strings.ToLower(strings.TrimSpace(role))
		if role == "" || role == "superuser" {
			continue
		}
		for _, code := range perms {
			code = strings.ToLower(strings.TrimSpace(code))
			if code == "" {
				continue
			}
			rp := models.RolePermission{Role: role, PermissionCode: code}
			_ = config.DB.FirstOrCreate(&rp, models.RolePermission{Role: role, PermissionCode: code}).Error
		}
	}

	c.JSON(http.StatusOK, gin.H{"message": "Bootstrap access berhasil"})
}

func ListPermissions(c *gin.Context) {
	if err := middleware.EnsurePermissionTables(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memastikan tabel akses", "details": err.Error()})
		return
	}

	var perms []models.Permission
	if err := config.DB.Order("code asc").Find(&perms).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil permissions", "details": err.Error()})
		return
	}
	c.JSON(http.StatusOK, perms)
}

type AccessUserDTO struct {
	ID                   uint     `json:"id"`
	Username             string   `json:"username"`
	Email                string   `json:"email"`
	Role                 string   `json:"role"`
	ExplicitPermissions  []string `json:"explicit_permissions"`
	EffectivePermissions []string `json:"effective_permissions"`
}

func ListUsersAccess(c *gin.Context) {
	if err := middleware.EnsurePermissionTables(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memastikan tabel akses", "details": err.Error()})
		return
	}

	var users []models.User
	if err := config.DB.Order("id asc").Find(&users).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil daftar user", "details": err.Error()})
		return
	}

	// user_permissions map
	var ups []models.UserPermission
	_ = config.DB.Find(&ups).Error
	userPermMap := map[uint][]string{}
	for _, up := range ups {
		code := strings.ToLower(strings.TrimSpace(up.PermissionCode))
		if code == "" {
			continue
		}
		userPermMap[up.UserID] = append(userPermMap[up.UserID], code)
	}

	// role_permissions map
	var rps []models.RolePermission
	_ = config.DB.Find(&rps).Error
	rolePermMap := map[string][]string{}
	for _, rp := range rps {
		role := strings.ToLower(strings.TrimSpace(rp.Role))
		code := strings.ToLower(strings.TrimSpace(rp.PermissionCode))
		if role == "" || code == "" {
			continue
		}
		rolePermMap[role] = append(rolePermMap[role], code)
	}

	out := make([]AccessUserDTO, 0, len(users))
	for _, u := range users {
		role := strings.ToLower(strings.TrimSpace(u.Role))
		explicit := uniqueSorted(userPermMap[u.ID])
		effective := computeEffectivePermissions(role, explicit, rolePermMap)

		out = append(out, AccessUserDTO{
			ID:                   u.ID,
			Username:             u.Name,
			Email:                u.Email,
			Role:                 u.Role,
			ExplicitPermissions:  explicit,
			EffectivePermissions: effective,
		})
	}

	c.JSON(http.StatusOK, out)
}

type UpdateRoleInput struct {
	Role string `json:"role"`
}

func UpdateUserRole(c *gin.Context) {
	if err := middleware.EnsurePermissionTables(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memastikan tabel akses", "details": err.Error()})
		return
	}

	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil || id == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID user tidak valid"})
		return
	}

	var input UpdateRoleInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Payload tidak valid"})
		return
	}
	newRole := strings.ToLower(strings.TrimSpace(input.Role))
	if newRole == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "role wajib diisi"})
		return
	}

	allowed := map[string]bool{"superuser": true, "admin": true, "guru": true, "siswa": true}
	if !allowed[newRole] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "role tidak dikenali"})
		return
	}

	if err := config.DB.Model(&models.User{}).Where("id = ?", uint(id)).Update("role", newRole).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal update role", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Role berhasil diupdate"})
}

type ReplacePermissionsInput struct {
	Permissions []string `json:"permissions"`
}

func ReplaceUserPermissions(c *gin.Context) {
	if err := middleware.EnsurePermissionTables(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memastikan tabel akses", "details": err.Error()})
		return
	}

	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil || id == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID user tidak valid"})
		return
	}
	userID := uint(id)

	var input ReplacePermissionsInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Payload tidak valid"})
		return
	}

	seen := map[string]bool{}
	codes := make([]string, 0, len(input.Permissions))
	for _, p := range input.Permissions {
		p = strings.ToLower(strings.TrimSpace(p))
		if p == "" || seen[p] {
			continue
		}
		seen[p] = true
		codes = append(codes, p)
	}

	tx := config.DB.Begin()
	if err := tx.Where("user_id = ?", userID).Delete(&models.UserPermission{}).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal hapus permission lama", "details": err.Error()})
		return
	}

	for _, code := range codes {
		up := models.UserPermission{UserID: userID, PermissionCode: code}
		if err := tx.Create(&up).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal simpan permission", "details": err.Error()})
			return
		}
	}

	if err := tx.Commit().Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal commit", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Permission user berhasil diganti"})
}

func computeEffectivePermissions(role string, explicit []string, rolePermMap map[string][]string) []string {
	role = strings.ToLower(strings.TrimSpace(role))
	if role == "superuser" {
		return []string{"*"}
	}

	set := map[string]bool{}
	for _, p := range middleware.BuiltinRolePermissions[role] {
		set[strings.ToLower(strings.TrimSpace(p))] = true
	}
	for _, p := range rolePermMap[role] {
		p = strings.ToLower(strings.TrimSpace(p))
		if p != "" {
			set[p] = true
		}
	}
	for _, p := range explicit {
		p = strings.ToLower(strings.TrimSpace(p))
		if p != "" {
			set[p] = true
		}
	}

	out := make([]string, 0, len(set))
	for k := range set {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

func uniqueSorted(in []string) []string {
	seen := map[string]bool{}
	out := make([]string, 0, len(in))
	for _, s := range in {
		s = strings.ToLower(strings.TrimSpace(s))
		if s == "" || seen[s] {
			continue
		}
		seen[s] = true
		out = append(out, s)
	}
	sort.Strings(out)
	return out
}
