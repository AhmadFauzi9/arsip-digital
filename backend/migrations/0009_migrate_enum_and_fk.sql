-- Migration Batch 9: TD-016 (ENUM role) + TD-017 (FK kelas_id SET NULL)
-- Idempotent migration script for MySQL 8.0+

-- 1. Create VIEW kelas alias to master_kelas
CREATE OR REPLACE VIEW kelas AS SELECT * FROM master_kelas;

-- 2. TD-016: ENUM role on gurus and users
SET @col_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='gurus' AND COLUMN_NAME='role');
SET @sql = IF(@col_exists = 0, 'ALTER TABLE gurus ADD COLUMN role ENUM(\'admin\',\'guru\',\'superuser\') NOT NULL DEFAULT \'guru\'', 'ALTER TABLE gurus MODIFY COLUMN role ENUM(\'admin\',\'guru\',\'superuser\') NOT NULL DEFAULT \'guru\'');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

UPDATE gurus SET role='guru' WHERE role NOT IN ('admin','guru','superuser');

-- Normalize role on users to ENUM (support admin, guru, superuser, and siswa)
ALTER TABLE users MODIFY COLUMN role ENUM('admin','guru','superuser','siswa') NOT NULL DEFAULT 'guru';

-- 3. TD-017: Add kelas_id columns if not exist
SET @col_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='arsip_ijazahs' AND COLUMN_NAME='kelas_id');
SET @sql = IF(@col_exists = 0, 'ALTER TABLE arsip_ijazahs ADD COLUMN kelas_id BIGINT UNSIGNED NULL AFTER kelas', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='skls' AND COLUMN_NAME='kelas_id');
SET @sql = IF(@col_exists = 0, 'ALTER TABLE skls ADD COLUMN kelas_id BIGINT UNSIGNED NULL AFTER kelas', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='berkas_siswas' AND COLUMN_NAME='kelas_id');
SET @sql = IF(@col_exists = 0, 'ALTER TABLE berkas_siswas ADD COLUMN kelas_id BIGINT UNSIGNED NULL AFTER kelas', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 4. Sync existing kelas string to kelas_id where matched
UPDATE arsip_ijazahs a JOIN master_kelas k ON LOWER(TRIM(a.kelas)) = LOWER(TRIM(k.nama_kelas)) SET a.kelas_id = k.id;
UPDATE skls s JOIN master_kelas k ON LOWER(TRIM(s.kelas)) = LOWER(TRIM(k.nama_kelas)) SET s.kelas_id = k.id;
UPDATE berkas_siswas b JOIN master_kelas k ON LOWER(TRIM(b.kelas)) = LOWER(TRIM(k.nama_kelas)) SET b.kelas_id = k.id;

-- 5. Clean any orphaned kelas_id
UPDATE arsip_ijazahs SET kelas_id=NULL WHERE kelas_id IS NOT NULL AND kelas_id NOT IN (SELECT id FROM master_kelas);
UPDATE skls SET kelas_id=NULL WHERE kelas_id IS NOT NULL AND kelas_id NOT IN (SELECT id FROM master_kelas);
UPDATE berkas_siswas SET kelas_id=NULL WHERE kelas_id IS NOT NULL AND kelas_id NOT IN (SELECT id FROM master_kelas);

-- 6. Add Foreign Key constraints with ON DELETE SET NULL ON UPDATE CASCADE
SET @fk_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='arsip_ijazahs' AND CONSTRAINT_NAME='fk_ijazah_kelas');
SET @sql = IF(@fk_exists > 0, 'ALTER TABLE arsip_ijazahs DROP FOREIGN KEY fk_ijazah_kelas', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
ALTER TABLE arsip_ijazahs ADD CONSTRAINT fk_ijazah_kelas FOREIGN KEY (kelas_id) REFERENCES master_kelas(id) ON DELETE SET NULL ON UPDATE CASCADE;

SET @fk_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='skls' AND CONSTRAINT_NAME='fk_skl_kelas');
SET @sql = IF(@fk_exists > 0, 'ALTER TABLE skls DROP FOREIGN KEY fk_skl_kelas', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
ALTER TABLE skls ADD CONSTRAINT fk_skl_kelas FOREIGN KEY (kelas_id) REFERENCES master_kelas(id) ON DELETE SET NULL ON UPDATE CASCADE;

SET @fk_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='berkas_siswas' AND CONSTRAINT_NAME='fk_berkas_kelas');
SET @sql = IF(@fk_exists > 0, 'ALTER TABLE berkas_siswas DROP FOREIGN KEY fk_berkas_kelas', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
ALTER TABLE berkas_siswas ADD CONSTRAINT fk_berkas_kelas FOREIGN KEY (kelas_id) REFERENCES master_kelas(id) ON DELETE SET NULL ON UPDATE CASCADE;
