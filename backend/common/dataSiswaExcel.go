// common/dataSiswaExcel.go
package common

import "time"

// DataSiswaExel adalah hasil parsing Excel
type DataSiswaExel struct {
	Nama         string
	NISN         string `gorm:"unique"`
	TempatLahir  string
	TanggalLahir time.Time
	Kelas        string
	Tahun        string
	Keterangan   string
	NoKeputusan  string
	NoIjazah     string
}
