package models

import "arsip-digital/backend/common"

type BatchJobPayload struct {
	BatchID   string                 `json:"batch_id"`
	UserID    uint                   `json:"user_id"`
	TempDir   string                 `json:"temp_dir"`
	ExcelPath string                 `json:"excel_path"`
	ZipPath   string                 `json:"zip_path"`
	SiswaList []common.DataSiswaExel `json:"siswa_list"`
}

const (
	RedisBatchJobQueue      = "ijazah_batch_queue"
	RedisBatchStatusChannel = "ijazah_batch_status"
)
