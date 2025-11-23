package helper

import (
	"archive/zip"
	"io"
	"os"
)

// CreateZipFromFiles membuat ZIP dari daftar file (fullPath) dan menyimpannya ke zipPath
func CreateZipFromFiles(zipPath string, files []string, filenamesInZip []string) error {
	zipFile, err := os.Create(zipPath)
	if err != nil {
		return err
	}
	defer zipFile.Close()

	zipWriter := zip.NewWriter(zipFile)
	defer zipWriter.Close()

	for i, filePath := range files {
		file, err := os.Open(filePath)
		if err != nil {
			continue
		}
		defer file.Close()

		writer, err := zipWriter.Create(filenamesInZip[i])
		if err != nil {
			continue
		}
		io.Copy(writer, file)
	}

	return nil
}
