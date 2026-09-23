# Pemetaan Penyimpanan & Pengelolaan Berkas (Storage & File Management Map)

## Status

Status Audit: COMPLETED — analisis penyedia penyimpanan lokal, alur upload/serve/delete, dan batasan operasional selesai diaudit

## Abstraksi Penyedia Terkonfirmasi (Confirmed Provider Abstraction)

`backend/helper/storageHandler.go` mendisposisikan kunci-kunci persis berikut:

| Kunci Penyimpanan (Storage Key) | Berkas Bukti Implementasi | Operasi yang Diekspos |
|---|---|---|
| `DROPBOX` | `backend/helper/dropbox.go` | Upload, download, delete, move, rename; terdapat helper bootstrap OAuth |
| `GOOGLE_DRIVE` | `backend/helper/uploadToDrive.go`, `folders.go` | Upload, download, delete, move, rename, ensure folder |
| `IDCLOUDHOST` | `backend/helper/idCloudHost.go`, `folders.go` | Upload, download, delete, move, rename, ensure folder |

Repositori mendukung penyedia-penyedia ini di dalam kode. **BELUM DAPAT DIPASTIKAN** penyedia mana yang aktif atau dapat dijangkau di lingkungan aktual.

## Pemilihan Penyimpanan (Storage Selection)

1. Pemanggil dapat mengirimkan `storage_type` pada beberapa kontroler unggah ijazah/SKL.
2. Jika tidak disertakan, banyak kontroler memanggil `helper.GetCurrentStorageType()`, yang membaca rekaman `settings` dengan `setting_key` yang di-hardcode ke `storage_type`.
3. Jika masih kosong, kontroler beralih (fallback) ke `DEFAULT_STORAGE_TYPE` lalu ke `DROPBOX`.
4. `backend/main.go` menyisipkan `settings(storage_type=DROPBOX)` hanya jika baris tersebut belum ada.

### Risiko Konsistensi Penting: STOR-001 (Important Consistency Risk)

**POTENTIAL / strongly evidenced issue.** Rekaman individual memuat `StorageType`, tetapi beberapa path lihat/unduh/hapus beralih (fallback) ke `DEFAULT_STORAGE_TYPE` saat field rekaman tersebut kosong. `backend/worker/batchFileHandler.go` juga mengabaikan pengaturan basis data dan hanya menggunakan `DEFAULT_STORAGE_TYPE`/`DROPBOX`. Jika penyedia diubah setelah pengunggahan historis, rekaman yang tidak memiliki nilai penyedia valid dapat terkirim ke penyedia yang salah. Hal ini memerlukan konfirmasi per-kontroler dan keputusan pemilik mengenai perilaku migrasi penyedia.

## Pola Referensi Dokumen Terkonfirmasi (Confirmed Document-Reference Patterns)

- Rekaman ijazah dan SKL menyimpan `NamaFile`, `LinkDrive`, `DriveFileID`, dan `StorageType`.
- Rekaman siswa aktif menyimpan tiga slot berkas yang dialokasikan terpisah: ijazah depan, ijazah belakang, dan kartu keluarga (`KK`), masing-masing dengan nama berkas, tautan (link), dan `DriveFileID`; field ijazah tunggal versi lama secara eksplisit diberi label legacy pada komentar model.
- Rekaman arsip dan tempat sampah (trash) mempertahankan referensi dokumen dengan struktur serupa.
- Tidak ditemukan implementasi penyimpanan berkas lokal yang persisten pada kode sumber yang ditinjau. Berkas yang diunggah ditulis sementara ke path temporary lokal sebelum diunggah ke cloud.

## Validasi Terkonfirmasi (Bukan Jaminan Keamanan Penuh)

- `backend/helper/validationFile.go` memeriksa signature awal untuk PDF (`%PDF`) dan ZIP/XLSX (`PK`); ini hanya berupa validasi magic-header dasar.
- Unggah satuan SKL memeriksa `.pdf`, batas ukuran maksimum yang ditentukan environment (default 1 MB), menyimpannya ke folder temp, lalu memeriksa signature PDF sebelum pemrosesan OCR dan pengunggahan ke cloud (`uploadSKLSatuanController.go`).
- Alur batch memeriksa ekstensi berkas dan mengekstrak ZIP untuk sementara waktu. Keamanan ekstraksi ZIP, batas ukuran permintaan (request-size limits), dan setiap kontroler dokumen belum ditinjau.

## Perilaku Pengarsipan & Penghapusan (Archiving and Deletion Behavior)

- `services.ArchiveKelas9...` memindahkan berkas yang tersimpan di Dropbox ke folder arsip, lalu menulis rekaman arsip dan menghapus rekaman aktif di dalam transaksi basis data. Efek samping pada penyedia cloud tidak dapat di-rollback oleh transaksi basis data; penanganan kegagalan/kondisi campuran (mixed-state) memerlukan tinjauan khusus.
- Service yang sama hanya memindahkan berkas fisik saat `StorageType == DROPBOX`; rekaman untuk penyedia lain disalin/diarsipkan di basis data tanpa pemindahan berkas fisik yang sesuai pada logika yang ditinjau.
- `worker.CleanupExpiredIjazahs` menghapus secara permanen rekaman ijazah yang di-soft-delete lebih dari tiga bulan dan memanggil fungsi penghapusan khusus Google Drive (`DeleteFileFromDrive`) tanpa menggunakan `StorageType` masing-masing rekaman. Fungsi ini tidak dipanggil dari `backend/main.go` ataupun rute yang terdaftar pada bukti yang diperiksa, sehingga penjadwalan aktif berstatus **TIDAK DITEMUKAN sejauh ini**.

## Berkas Bukti (Evidence)

- `backend/helper/storageHandler.go`
- `backend/helper/storageTypeGetter.go`
- `backend/helper/settings.go`
- `backend/helper/{dropbox.go,dropbox_oauth.go,uploadToDrive.go,idCloudHost.go,folders.go}`
- `backend/models/{arsip_ijazahs.go,skl.go,berkas_siswa.go,berkas_siswa_arsip.go,berkas_siswa_trash.go}`
- `backend/services/berkas_siswa_rollover.go`
- `backend/worker/retentionCleaner.go`
- panggilan terkait penyimpanan yang diidentifikasi pada kontroler backend

