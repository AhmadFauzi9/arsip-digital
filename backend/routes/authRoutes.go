// FILE: routes/authRoutes.go
package routes

import (
	"arsip-digital/backend/controllers"
	"arsip-digital/backend/controllers/arsip_ijazahs"
	"arsip-digital/backend/controllers/arsip_skls"
	"arsip-digital/backend/controllers/berkas_siswa"
	"arsip-digital/backend/controllers/logs"
	"arsip-digital/backend/middleware"

	"github.com/gin-gonic/gin"
)

func AuthRoutes(r *gin.Engine) {
	// Prefix global untuk semua API
	api := r.Group("/api")

	// LEVEL 0: PUBLIC ROUTES (Tanpa Login)
	{
		api.POST("/login", controllers.Login)
	}

	// LEVEL 1: LOGIN WAJIB (Semua Role)
	// Middleware AuthMiddleware memastikan token valid.
	protected := api.Group("/")
	protected.Use(middleware.AuthMiddleware())
	{
		// Penting: Rute ini ditaruh di sini agar Siswa/Guru tidak error saat login.
		protected.GET("/dashboard", controllers.GetUserProfile)
	}

	// LEVEL 3: ZONA GURU & STAFF (Guru, Admin, Superuser)
	// Area kerja harian. Guru boleh Upload & Lihat, tapi TIDAK BOLEH Hapus Permanen.
	guruZone := protected.Group("/")
	guruZone.Use(middleware.RequireRoles("superuser", "admin", "guru"))

	{
		// Guru hanya diberi akses: LIHAT, DOWNLOAD, UPLOAD, EDIT.
		berkasSiswa := guruZone.Group("/berkas_siswa")
		{
			// BERKAS_SISWA
			berkasSiswa.GET("/list", berkas_siswa.GetListBerkasSiswa)
			berkasSiswa.GET("/view/:id/:type", berkas_siswa.ViewBerkasSiswa)
			berkasSiswa.GET("/view/:id/:type/:filename", berkas_siswa.ViewBerkasSiswa)
			berkasSiswa.GET("/download/:id/:type", berkas_siswa.ViewBerkasSiswa)

			// Upload
			berkasSiswa.POST("/upload_satuan", berkas_siswa.UploadSatuanBerkasSiswa)
			berkasSiswa.POST("/upload_satuan/:id", berkas_siswa.UploadSatuanBerkasSiswa)
			berkasSiswa.POST("/upload_batch", berkas_siswa.UploadBatchBerkasSiswa)
			berkasSiswa.POST("/download/zip-by-class", berkas_siswa.DownloadBerkasSiswaByClass)

			// Edit data (Update meta data masih wajar untuk guru)
			berkasSiswa.PUT("/update/:id", berkas_siswa.UpdateBerkasSiswa)

			// Cek Status Upload Background Job
			berkasSiswa.GET("/status/:job_id", controllers.GetUploadStatus)
		}

		skl := guruZone.Group("/skl")
		{
			// SKL
			skl.POST("/download/batch-zip", arsip_skls.DownloadSKLBatchZip)
			skl.GET("/download/:id", arsip_skls.DownloadSKL)
			skl.GET("/view/:id/:filename", controllers.ViewSKL)
			skl.GET("/list", arsip_skls.GetListSKL)

		}

		// Arsip Berkas Siswa (read-only)
		arsipBerkasSiswa := guruZone.Group("/arsip_berkas_siswa")
		{
			arsipBerkasSiswa.GET("/list", berkas_siswa.GetListBerkasSiswaArsip)
			arsipBerkasSiswa.GET("/view/:id/:type", berkas_siswa.ViewBerkasSiswaArsip)
			arsipBerkasSiswa.GET("/view/:id/:type/:filename", berkas_siswa.ViewBerkasSiswaArsip)
			arsipBerkasSiswa.GET("/download/:id/:type", berkas_siswa.ViewBerkasSiswaArsip)
			arsipBerkasSiswa.POST("/download/zip-by-class", berkas_siswa.DownloadArsipBerkasSiswaByClass)
		}
	}

	// LEVEL 4: ZONA ADMIN (Superuser & Admin Only)
	// Area sensitif. Guru dan Siswa akan ditolak (403 Forbidden).
	adminZone := protected.Group("/")
	adminZone.Use(middleware.RequireRoles("superuser", "admin"))

	{
		// --- User Management ---
		apiAdmin := adminZone.Group("/api")
		apiAdmin.POST("/register", controllers.Register)

		// --- Settings ---
		settings := adminZone.Group("/settings")
		settings.GET("/", controllers.GetSettings)
		settings.POST("/", controllers.UpdateSetting)

		// --- System Dashboard (Backup/Restore) ---
		dashboard := adminZone.Group("/dashboard")
		dashboard.GET("/backup/download", controllers.BackupDatabase)
		dashboard.POST("/backup/restore", controllers.RestoreDatabase)

		// --- Master Data ---
		master := adminZone.Group("/master")
		{
			master.GET("/kelas", controllers.GetAllMasterKelas)
			master.POST("/kelas", controllers.CreateMasterKelas)
			master.PUT("/kelas/:id", controllers.UpdateMasterKelas)
			master.DELETE("/kelas/:id", controllers.DeleteMasterKelas)

			master.GET("/tahun", controllers.GetAllMasterTahun)
			master.POST("/tahun", controllers.CreateMasterTahun)
			master.PUT("/tahun/:id", controllers.UpdateMasterTahun)
			master.DELETE("/tahun/:id", controllers.DeleteMasterTahun)
		}

		// --- Manajemen Berkas Siswa (Fitur Berbahaya/Hapus) ---
		// INI BAGIAN PENTING: Fitur delete dipisah ke sini agar Guru tidak bisa akses.
		berkasRestricted := adminZone.Group("/berkas_siswa")
		{
			berkasRestricted.GET("/trash", berkas_siswa.ListTrashBerkasSiswa)

			// ✅ restore satuan (tetap)
			berkasRestricted.PUT("/restore/:id", berkas_siswa.RestoreBerkasSiswa)

			// ✅ restore batch (baru)
			berkasRestricted.PUT("/restore/batch", berkas_siswa.RestoreBerkasSiswaBatch)

			// ❌ Delete per-file DIHAPUS sesuai keputusanmu
			// berkasRestricted.DELETE("/delete/:id/:file_type", berkas_siswa.SoftDeleteSingleFileBerkasSiswa)
			// berkasRestricted.DELETE("/permanent-delete/:id/:file_type", berkas_siswa.PermanentDeleteSingleFileBerkasSiswa)

			// Delete Siswa Full (soft delete => pindah ke trash table)
			berkasRestricted.DELETE("/delete/:id", berkas_siswa.SoftDeleteBerkasSiswa)

			// Permanent delete dari trash (1 item)
			berkasRestricted.DELETE("/permanent-delete/:id", berkas_siswa.PermanentDeleteBerkasSiswa)

			// ✅ Permanent delete batch dari trash (baru)
			berkasRestricted.DELETE("/delete/permanent/batch", berkas_siswa.PermanentDeleteBerkasSiswaBatch)

			// Delete Batch Kelas
			berkasRestricted.DELETE("/delete-by-class", berkas_siswa.SoftDeleteBerkasSiswaByClass)
			berkasRestricted.DELETE("/delete-permanent-by-class", berkas_siswa.DeletePermanentBerkasSiswaByClass)

			// Arsip & Rollover Tahun Ajaran
			berkasRestricted.POST("/arsipkan-kelas-9", berkas_siswa.ArsipkanBerkasSiswaKelas9)
			berkasRestricted.POST("/rollover-tahun-ajaran", berkas_siswa.RolloverTahunAjaranBerkasSiswa)
		}

		// --- Manajemen SKL (Admin Full Control) ---
		// Guru tidak mengurus SKL, hanya Admin/TU.
		skl := adminZone.Group("/skl")
		{
			skl.POST("/upload", arsip_skls.UploadSKL)
			skl.POST("/upload_batch", arsip_skls.UploadBatchSKL)
			skl.GET("/batch_status/:batch_id", controllers.CheckBatchStatus)
			skl.PUT("/update/:id", arsip_skls.UpdateSKL)
			skl.PUT("/update_batch", arsip_skls.UpdateBatchSKL)

			// Delete Actions
			skl.DELETE("/delete/:id", arsip_skls.DeleteSKL)
			skl.DELETE("/permanent/delete/:id", arsip_skls.DeleteSKL)
			skl.POST("/delete/batch", arsip_skls.DeleteSKLBatch)
		}

		// --- Manajemen Ijazah (Admin Full Control) ---
		ijazah := adminZone.Group("/ijazah")
		{
			ijazah.POST("/upload", arsip_ijazahs.UploadSatuanIjazah)
			ijazah.POST("/upload_batch", arsip_ijazahs.UploadIjazahBatch)
			ijazah.POST("/download/batch-zip", arsip_ijazahs.DownloadIjazahBatchZip)
			ijazah.GET("/download/:id", arsip_ijazahs.DownloadIjazah)
			ijazah.GET("/trash", arsip_ijazahs.ListTrashIjazah)
			ijazah.GET("/view/:id/:filename", controllers.ViewIjazah)
			ijazah.GET("/list", arsip_ijazahs.GetListIjazah)
			ijazah.GET("/batch_status/:batch_id", controllers.CheckBatchStatus)

			// Update
			ijazah.PUT("/update/:id", arsip_ijazahs.EditIjazahByAdmin)
			ijazah.PUT("/update/batch", arsip_ijazahs.UpdateBatchIjazah)

			// Restore & Delete
			ijazah.PUT("/restore/:id", arsip_ijazahs.RestoreIjazah)
			ijazah.PUT("/restore/batch", arsip_ijazahs.RestoreIjazahBatch)
			ijazah.DELETE("/delete/:id", arsip_ijazahs.SoftDeleteIjazah)
			ijazah.POST("/delete/batch", arsip_ijazahs.SoftDeleteBatchIjazah)
			ijazah.DELETE("/delete/permanent/:id", arsip_ijazahs.PermanentDeleteIjazah)
			ijazah.DELETE("/delete/permanent/batch", arsip_ijazahs.PermanentDeleteIjazahBatch)
		}

		// --- Logs (Monitoring) ---
		// Hanya admin yang perlu tahu siapa menghapus apa
		logUpload := adminZone.Group("/log_uploaded")
		{
			logUpload.GET("/log_ijazahs/list", logs.GetListLogUploadedIjazah)
			logUpload.GET("/log_skls/list", logs.GetListLogUploadedSKL)
			logUpload.DELETE("/log_ijazahs/delete/:id", logs.DeleteLogUploadedIjazah)
			logUpload.DELETE("/log_skls/delete/:id", logs.DeleteLogUploadedSKL)
			logUpload.POST("/log_ijazahs/delete/batch", logs.DeleteLogUploadedBatchFileIjazah)
			logUpload.POST("/log_skls/delete/batch", logs.DeleteLogUploadedBatchFileSKL)

			// Log Batch
			logUpload.GET("/log_batch_ijazahs/list", logs.GetLogUploadedBatchIjazah)
			logUpload.GET("/log_batch_skls/list", logs.GetLogUploadedBatchSKL)
			logUpload.DELETE("/log_batch_ijazahs/delete/:id", logs.DeleteLogUploadedBatchIjazah)
			logUpload.DELETE("/log_batch_skls/delete/:id", logs.DeleteLogUploadedBatchSKL)
			logUpload.POST("/log_batch_ijazahs/delete/batch", logs.BatchDeleteLogUploadedBatchIjazah)
			logUpload.POST("/log_batch_skls/delete/batch", logs.BatchDeleteLogUploadedBatchSKL)
		}

		logPerubahanIjazah := adminZone.Group("/log_perubahan_ijazah")
		{
			logPerubahanIjazah.GET("/list", logs.GetLogPerubahanIjazah)
			logPerubahanIjazah.POST("/delete/batch", logs.BatchDeleteLogPerubahanIjazah)
		}
	}
}
