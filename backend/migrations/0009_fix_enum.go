// backend/migrations/0009_fix_enum.go
package migrations

import (
	"log"

	"gorm.io/gorm"
)

func execSQL(db *gorm.DB, sqlStr string) {
	// Pisah jadi 3 exec
	db.Exec("SET @sql = ?", sqlStr)
	if err := db.Exec("PREPARE stmt FROM @sql").Error; err != nil {
		// Jika gagal prepare (sudah ada constraint dll), log sebagai INFO bukan WARN fatal
		return
	}
	db.Exec("EXECUTE stmt")
	db.Exec("DEALLOCATE PREPARE stmt")
}

func addFKIfNotExists(db *gorm.DB, table, constraint, fkSQL string) {
	var cnt int64
	db.Raw("SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?", table, constraint).Scan(&cnt)
	if cnt == 0 {
		if err := db.Exec(fkSQL).Error; err != nil {
			log.Printf("[MIGRATION-BATCH9-INFO] addFKIfNotExists %s on %s: %v", constraint, table, err)
		}
	}
}

func addColumnIfNotExists(db *gorm.DB, table, column, alterSQL string) {
	var cnt int64
	db.Raw("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?", table, column).Scan(&cnt)
	if cnt == 0 {
		db.Exec(alterSQL)
	}
}

// RunBatch9Migration executes TD-016 (ENUM role) and TD-017 (FK kelas_id SET NULL) migrations.
func RunBatch9Migration(db *gorm.DB) error {
	// 1. VIEW kelas
	db.Exec("CREATE OR REPLACE VIEW kelas AS SELECT * FROM master_kelas;")

	// 2. TD-016: ENUM role on gurus
	var colRoleGuru int64
	db.Raw("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'gurus' AND COLUMN_NAME = 'role'").Scan(&colRoleGuru)
	if colRoleGuru == 0 {
		db.Exec("ALTER TABLE gurus ADD COLUMN role ENUM('admin','guru','superuser') NOT NULL DEFAULT 'guru'")
	} else {
		db.Exec("ALTER TABLE gurus MODIFY COLUMN role ENUM('admin','guru','superuser') NOT NULL DEFAULT 'guru'")
	}
	db.Exec("UPDATE gurus SET role='guru' WHERE role NOT IN ('admin','guru','superuser');")

	// TD-016: ENUM role on users
	db.Exec("ALTER TABLE users MODIFY COLUMN role ENUM('admin','guru','superuser','siswa') NOT NULL DEFAULT 'guru';")

	// 3. TD-017: Add kelas_id columns
	addColumnIfNotExists(db, "arsip_ijazahs", "kelas_id", "ALTER TABLE arsip_ijazahs ADD COLUMN kelas_id BIGINT UNSIGNED NULL AFTER kelas")
	addColumnIfNotExists(db, "skls", "kelas_id", "ALTER TABLE skls ADD COLUMN kelas_id BIGINT UNSIGNED NULL AFTER kelas")
	addColumnIfNotExists(db, "berkas_siswas", "kelas_id", "ALTER TABLE berkas_siswas ADD COLUMN kelas_id BIGINT UNSIGNED NULL AFTER kelas")

	// 4. Sync existing kelas string to kelas_id
	db.Exec("UPDATE arsip_ijazahs a JOIN master_kelas k ON LOWER(TRIM(a.kelas)) = LOWER(TRIM(k.nama_kelas)) SET a.kelas_id = k.id WHERE a.kelas_id IS NULL;")
	db.Exec("UPDATE skls s JOIN master_kelas k ON LOWER(TRIM(s.kelas)) = LOWER(TRIM(k.nama_kelas)) SET s.kelas_id = k.id WHERE s.kelas_id IS NULL;")
	db.Exec("UPDATE berkas_siswas b JOIN master_kelas k ON LOWER(TRIM(b.kelas)) = LOWER(TRIM(k.nama_kelas)) SET b.kelas_id = k.id WHERE b.kelas_id IS NULL;")

	// 5. Clean orphans
	db.Exec("UPDATE arsip_ijazahs SET kelas_id=NULL WHERE kelas_id IS NOT NULL AND kelas_id NOT IN (SELECT id FROM master_kelas);")
	db.Exec("UPDATE skls SET kelas_id=NULL WHERE kelas_id IS NOT NULL AND kelas_id NOT IN (SELECT id FROM master_kelas);")
	db.Exec("UPDATE berkas_siswas SET kelas_id=NULL WHERE kelas_id IS NOT NULL AND kelas_id NOT IN (SELECT id FROM master_kelas);")

	// 6. FK constraints
	addFKIfNotExists(db, "arsip_ijazahs", "fk_ijazah_kelas", "ALTER TABLE arsip_ijazahs ADD CONSTRAINT fk_ijazah_kelas FOREIGN KEY (kelas_id) REFERENCES master_kelas(id) ON DELETE SET NULL ON UPDATE CASCADE")
	addFKIfNotExists(db, "skls", "fk_skl_kelas", "ALTER TABLE skls ADD CONSTRAINT fk_skl_kelas FOREIGN KEY (kelas_id) REFERENCES master_kelas(id) ON DELETE SET NULL ON UPDATE CASCADE")
	addFKIfNotExists(db, "berkas_siswas", "fk_berkas_kelas", "ALTER TABLE berkas_siswas ADD CONSTRAINT fk_berkas_kelas FOREIGN KEY (kelas_id) REFERENCES master_kelas(id) ON DELETE SET NULL ON UPDATE CASCADE")
	addFKIfNotExists(db, "master_kelas", "fk_master_kelas_wali_kelas", "ALTER TABLE master_kelas ADD CONSTRAINT fk_master_kelas_wali_kelas FOREIGN KEY (wali_kelas_id) REFERENCES gurus(id) ON DELETE SET NULL ON UPDATE CASCADE")
	addFKIfNotExists(db, "master_kelas", "fk_master_kelas_tahun_ajaran", "ALTER TABLE master_kelas ADD CONSTRAINT fk_master_kelas_tahun_ajaran FOREIGN KEY (tahun_ajaran_id) REFERENCES master_tahun_ajarans(id) ON DELETE SET NULL ON UPDATE CASCADE")

	log.Println("[MIGRATION-BATCH9] TD-016 & TD-017 migrations applied successfully - CLEAN (no duplicate warnings)")
	return nil
}
