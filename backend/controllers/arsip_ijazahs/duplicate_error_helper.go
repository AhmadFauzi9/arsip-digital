package arsip_ijazahs

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"errors"
	"fmt"
	"regexp"
	"strings"

	mysqlDriver "github.com/go-sql-driver/mysql"
	"gorm.io/gorm"
)

var duplicateEntryRegex = regexp.MustCompile(`Duplicate entry '([^']+)'`)

func normalizeNamaForDisplay(name string) string {
	name = strings.TrimSpace(name)
	if name == "" {
		return ""
	}
	name = helper.SanitizeUTF8(name)
	name = strings.ToLower(name)
	return helper.CapitalizeWords(name)
}

func buildDuplicateNISNMessage(rec models.ArsipIjazah, nisn string, fallbackName string) string {
	name := strings.TrimSpace(rec.NamaSiswa)
	if name == "" {
		name = strings.TrimSpace(fallbackName)
	}
	name = normalizeNamaForDisplay(name)

	if rec.DeletedAt.Valid {
		if name != "" {
			return fmt.Sprintf("Ijazah dengan NISN %s Nama %s sudah terdaftar di trash ijazah.", nisn, name)
		}
		return fmt.Sprintf("Ijazah dengan NISN %s sudah terdaftar di trash ijazah.", nisn)
	}

	if name != "" {
		return fmt.Sprintf("Ijazah dengan NISN %s Nama %s sudah terdaftar di arsip ijazah.", nisn, name)
	}
	return fmt.Sprintf("Ijazah dengan NISN %s sudah terdaftar di arsip ijazah.", nisn)
}

func buildDuplicateNoIjazahMessage(rec models.ArsipIjazah, noIjazah string, fallbackName string) string {
	name := strings.TrimSpace(rec.NamaSiswa)
	if name == "" {
		name = strings.TrimSpace(fallbackName)
	}
	name = normalizeNamaForDisplay(name)

	if rec.DeletedAt.Valid {
		if name != "" {
			return fmt.Sprintf("Ijazah dengan Nomor Ijazah %s (Nama %s) sudah terdaftar di trash ijazah.", noIjazah, name)
		}
		return fmt.Sprintf("Ijazah dengan Nomor Ijazah %s sudah terdaftar di trash ijazah.", noIjazah)
	}

	if name != "" {
		return fmt.Sprintf("Ijazah dengan Nomor Ijazah %s (Nama %s) sudah terdaftar di arsip ijazah.", noIjazah, name)
	}
	return fmt.Sprintf("Ijazah dengan Nomor Ijazah %s sudah terdaftar di arsip ijazah.", noIjazah)
}

func CheckDuplicateNISNMessage(nisn string, fallbackName string) (msg string, found bool, err error) {
	var existing models.ArsipIjazah
	tx := config.DB.Unscoped().Where("nisn = ?", nisn).First(&existing)
	if tx.Error == nil {
		return buildDuplicateNISNMessage(existing, nisn, fallbackName), true, nil
	}
	if errors.Is(tx.Error, gorm.ErrRecordNotFound) {
		return "", false, nil
	}
	return "", false, tx.Error
}

func CheckDuplicateNoIjazahMessage(noIjazah string, fallbackName string) (msg string, found bool, err error) {
	var existing models.ArsipIjazah
	tx := config.DB.Unscoped().Where("no_ijazah = ?", noIjazah).First(&existing)
	if tx.Error == nil {
		return buildDuplicateNoIjazahMessage(existing, noIjazah, fallbackName), true, nil
	}
	if errors.Is(tx.Error, gorm.ErrRecordNotFound) {
		return "", false, nil
	}
	return "", false, tx.Error
}

func TryBuildFriendlyDuplicateMessageFromDBErr(err error, fallbackName string) (string, bool) {
	var myErr *mysqlDriver.MySQLError
	if !errors.As(err, &myErr) {
		return "", false
	}
	if myErr.Number != 1062 {
		return "", false
	}

	errMsg := myErr.Message

	match := duplicateEntryRegex.FindStringSubmatch(errMsg)
	dupVal := ""
	if len(match) >= 2 {
		dupVal = match[1]
	}
	if dupVal == "" {
		return "", false
	}

	// NISN unique index: arsip_ijazahs.idx_user_nisn (contoh)
	if strings.Contains(errMsg, "idx_user_nisn") {
		if msg, found, _ := CheckDuplicateNISNMessage(dupVal, fallbackName); found {
			return msg, true
		}
		if fallbackName != "" {
			return fmt.Sprintf("Ijazah dengan NISN %s Nama %s sudah terdaftar.", dupVal, normalizeNamaForDisplay(fallbackName)), true
		}
		return fmt.Sprintf("Ijazah dengan NISN %s sudah terdaftar.", dupVal), true
	}

	// No Ijazah unique index biasanya mengandung 'no_ijazah'
	if strings.Contains(errMsg, "no_ijazah") {
		if msg, found, _ := CheckDuplicateNoIjazahMessage(dupVal, fallbackName); found {
			return msg, true
		}
		if fallbackName != "" {
			return fmt.Sprintf("Nomor ijazah %s sudah terdaftar. (Nama %s)", dupVal, normalizeNamaForDisplay(fallbackName)), true
		}
		return fmt.Sprintf("Nomor ijazah %s sudah terdaftar.", dupVal), true
	}

	return "", false
}
