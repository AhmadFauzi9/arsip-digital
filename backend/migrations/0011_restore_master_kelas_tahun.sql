-- Migration Batch 11: Restore Master Kelas & Tahun Minimalis + Auto-Seed
-- 1. Create table master_tahun_ajarans if not exists
CREATE TABLE IF NOT EXISTS master_tahun_ajarans (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  kode VARCHAR(20) NOT NULL UNIQUE,
  is_active BOOLEAN DEFAULT FALSE,
  created_at DATETIME(3) NULL,
  updated_at DATETIME(3) NULL
);

-- Seed initial years if empty
INSERT IGNORE INTO master_tahun_ajarans (kode, is_active, created_at, updated_at) VALUES 
('2023/2024', FALSE, NOW(), NOW()),
('2024/2025', TRUE, NOW(), NOW()),
('2025/2026', FALSE, NOW(), NOW());

-- Also seed hyphenated versions if any existing data uses them
INSERT IGNORE INTO master_tahun_ajarans (kode, is_active, created_at, updated_at) VALUES 
('2024-2025', TRUE, NOW(), NOW()),
('2025-2026', FALSE, NOW(), NOW()),
('2027-2028', FALSE, NOW(), NOW());

-- 2. Modify master_kelas to add tingkat, tahun_ajaran_id, wali_kelas_id
SET @col_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='master_kelas' AND COLUMN_NAME='tingkat');
SET @sql = IF(@col_exists = 0, 'ALTER TABLE master_kelas ADD COLUMN tingkat TINYINT NOT NULL DEFAULT 7 AFTER id', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='master_kelas' AND COLUMN_NAME='tahun_ajaran_id');
SET @sql = IF(@col_exists = 0, 'ALTER TABLE master_kelas ADD COLUMN tahun_ajaran_id BIGINT UNSIGNED NULL AFTER nama_kelas', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='master_kelas' AND COLUMN_NAME='wali_kelas_id');
SET @sql = IF(@col_exists = 0, 'ALTER TABLE master_kelas ADD COLUMN wali_kelas_id BIGINT UNSIGNED NULL AFTER tahun_ajaran_id', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Backfill tingkat based on nama_kelas
UPDATE master_kelas SET tingkat = 9 WHERE nama_kelas LIKE '9%' OR nama_kelas LIKE 'IX%';
UPDATE master_kelas SET tingkat = 8 WHERE nama_kelas LIKE '8%' OR nama_kelas LIKE 'VIII%';
UPDATE master_kelas SET tingkat = 7 WHERE nama_kelas LIKE '7%' OR nama_kelas LIKE 'VII%';

-- Drop single column unique key on nama_kelas if exists to allow same class in different years
SET @idx_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='master_kelas' AND INDEX_NAME='uni_master_kelas_nama_kelas');
SET @sql = IF(@idx_exists > 0, 'ALTER TABLE master_kelas DROP INDEX uni_master_kelas_nama_kelas', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Add compound unique index (nama_kelas, tahun_ajaran_id) if not exists
SET @idx_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='master_kelas' AND INDEX_NAME='uniq_kelas_tahun');
SET @sql = IF(@idx_exists = 0, 'ALTER TABLE master_kelas ADD UNIQUE KEY uniq_kelas_tahun (nama_kelas, tahun_ajaran_id)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Add FK master_kelas -> master_tahun_ajarans
SET @fk_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='master_kelas' AND CONSTRAINT_NAME='fk_master_kelas_tahun');
SET @sql = IF(@fk_exists > 0, 'ALTER TABLE master_kelas DROP FOREIGN KEY fk_master_kelas_tahun', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
ALTER TABLE master_kelas ADD CONSTRAINT fk_master_kelas_tahun FOREIGN KEY (tahun_ajaran_id) REFERENCES master_tahun_ajarans(id) ON DELETE SET NULL;

-- Add FK master_kelas -> gurus
SET @fk_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='master_kelas' AND CONSTRAINT_NAME='fk_master_kelas_wali');
SET @sql = IF(@fk_exists > 0, 'ALTER TABLE master_kelas DROP FOREIGN KEY fk_master_kelas_wali', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
ALTER TABLE master_kelas ADD CONSTRAINT fk_master_kelas_wali FOREIGN KEY (wali_kelas_id) REFERENCES gurus(id) ON DELETE SET NULL;

-- 3. Ensure FK constraints on arsip_ijazahs, skls, berkas_siswas point to master_kelas(id) with ON DELETE SET NULL
SET @fk_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='arsip_ijazahs' AND CONSTRAINT_NAME='fk_ijazah_kelas');
SET @sql = IF(@fk_exists = 0, 'ALTER TABLE arsip_ijazahs ADD CONSTRAINT fk_ijazah_kelas FOREIGN KEY (kelas_id) REFERENCES master_kelas(id) ON DELETE SET NULL ON UPDATE CASCADE', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @fk_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='skls' AND CONSTRAINT_NAME='fk_skl_kelas');
SET @sql = IF(@fk_exists = 0, 'ALTER TABLE skls ADD CONSTRAINT fk_skl_kelas FOREIGN KEY (kelas_id) REFERENCES master_kelas(id) ON DELETE SET NULL ON UPDATE CASCADE', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @fk_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='berkas_siswas' AND CONSTRAINT_NAME='fk_berkas_kelas');
SET @sql = IF(@fk_exists = 0, 'ALTER TABLE berkas_siswas ADD CONSTRAINT fk_berkas_kelas FOREIGN KEY (kelas_id) REFERENCES master_kelas(id) ON DELETE SET NULL ON UPDATE CASCADE', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
