package models_test

import (
	"arsip-digital/backend/models"
	"encoding/json"
	"strings"
	"testing"
)

func TestArsipIjazahJSONSerialization(t *testing.T) {
	ijazah := models.ArsipIjazah{
		NamaSiswa: "Ahmad",
		NISN:      "1234567890",
		Kelas:     "9A",
	}

	bytes, err := json.Marshal(ijazah)
	if err != nil {
		t.Fatalf("Failed to marshal ArsipIjazah: %v", err)
	}

	jsonStr := string(bytes)
	t.Logf("Serialized JSON: %s", jsonStr)

	// Verifikasi field Kelas muncul sebagai PascalCase "Kelas"
	if !strings.Contains(jsonStr, `"Kelas":"9A"`) {
		t.Errorf("Expected JSON to contain '\"Kelas\":\"9A\"', got: %s", jsonStr)
	}

	// Verifikasi TIDAK ADA lagi "kelas":"9A"
	if strings.Contains(jsonStr, `"kelas":"9A"`) {
		t.Errorf("JSON should not contain lowercase '\"kelas\":\"9A\"', got: %s", jsonStr)
	}
}

func TestSKLJSONSerialization(t *testing.T) {
	skl := models.SKL{
		NamaSiswa: "Budi",
		NISN:      "0987654321",
		Kelas:     "9B",
	}

	bytes, err := json.Marshal(skl)
	if err != nil {
		t.Fatalf("Failed to marshal SKL: %v", err)
	}

	jsonStr := string(bytes)
	t.Logf("Serialized SKL JSON: %s", jsonStr)

	// Verifikasi field Kelas muncul sebagai PascalCase "Kelas"
	if !strings.Contains(jsonStr, `"Kelas":"9B"`) {
		t.Errorf("Expected JSON to contain '\"Kelas\":\"9B\"', got: %s", jsonStr)
	}
}
