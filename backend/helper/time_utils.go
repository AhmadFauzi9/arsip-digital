package helper

import (
	"fmt"
	"strings"
	"time"
)

// GetStartTimeFromBatchID mengekstrak waktu dari format batch ID seperti "batch_20250722144201_PD1nk"
func GetStartTimeFromBatchID(batchID string) time.Time {
	parts := strings.Split(batchID, "_")
	if len(parts) < 2 {
		return time.Now() // fallback
	}

	timeStr := parts[1]
	t, err := time.Parse("20060102150405", timeStr)
	if err != nil {
		fmt.Println("Gagal parse batchID:", err)
		return time.Now()
	}
	return t
}
