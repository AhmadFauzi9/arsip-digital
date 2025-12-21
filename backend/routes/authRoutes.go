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
	api := r.Group("/api")

	// ==========================================
	// 1. PUBLIC ROUTES (Tanpa Login)
	// ==========================================
	{
		api.POST("/register", controllers.Register) // Note: Sebaiknya register dibatasi jika aplikasi internal
		api.POST("/login", controllers.Login)
	}

	// ==========================================
	// 2. PROTECTED ROUTES (Login Wajib: Siswa, Guru, Admin, Superuser)
	// ==========================================
	// Semua user yang punya Token valid bisa akses rute di bawah ini.
	protected := api.Group("/")
	protected.Use(middleware.AuthMiddleware())
	{
		// Dashboard User (Profil diri sendiri)
		// Penting: Agar siswa/guru tidak ditendang saat login
		protected.GET("/dashboard", controllers.GetUserProfile)
	}

	// ==========================================
	// 3. ADMIN & SUPERUSER ONLY ROUTES
	// ==========================================
	// Rute di bawah ini HANYA untuk Admin dan Superuser.
	// Guru dan Siswa akan ditolak (403 Forbidden) jika mencoba akses.
	adminZone := protected.Group("/")
	adminZone.Use(middleware.RequireRoles("superuser", "admin"))
	{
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
		master.GET("/kelas", controllers.GetAllMasterKelas)
		master.POST("/kelas", controllers.CreateMasterKelas)
		master.PUT("/kelas/:id", controllers.UpdateMasterKelas)
		master.DELETE("/kelas/:id", controllers.DeleteMasterKelas)

		master.GET("/tahun", controllers.GetAllMasterTahun)
		master.POST("/tahun", controllers.CreateMasterTahun)
		master.PUT("/tahun/:id", controllers.UpdateMasterTahun)
		master.DELETE("/tahun/:id", controllers.DeleteMasterTahun)

		// --- Manajemen SKL ---
		skl := adminZone.Group("/skl")
		skl.POST("/upload", arsip_skls.UploadSKL)
		skl.POST("/upload_batch", arsip_skls.UploadBatchSKL)
		skl.POST("/download/batch-zip", arsip_skls.DownloadSKLBatchZip)
		skl.GET("/download/:id", arsip_skls.DownloadSKL)
		skl.GET("/view/:id/:filename", controllers.ViewSKL)
		skl.GET("/list", arsip_skls.GetListSKL)
		skl.GET("/batch_status/:batch_id", controllers.CheckBatchStatus)
		skl.PUT("/update/:id", arsip_skls.UpdateSKL)
		skl.PUT("/update_batch", arsip_skls.UpdateBatchSKL)
		skl.DELETE("/delete/:id", arsip_skls.DeleteSKL)
		skl.DELETE("/permanent/delete/:id", arsip_skls.DeleteSKL)
		skl.POST("/delete/batch", arsip_skls.DeleteSKLBatch)

		// --- Manajemen Ijazah ---
		ijazah := adminZone.Group("/ijazah")
		ijazah.POST("/upload", arsip_ijazahs.UploadSatuanIjazah)
		ijazah.POST("/upload_batch", arsip_ijazahs.UploadIjazahBatch)
		ijazah.POST("/download/batch-zip", arsip_ijazahs.DownloadIjazahBatchZip)
		ijazah.GET("/download/:id", arsip_ijazahs.DownloadIjazah)
		ijazah.GET("/trash", arsip_ijazahs.ListTrashIjazah)
		ijazah.GET("/view/:id/:filename", controllers.ViewIjazah)
		ijazah.PUT("/update/:id", arsip_ijazahs.EditIjazahByAdmin)
		ijazah.PUT("/update/batch", arsip_ijazahs.UpdateBatchIjazah)
		ijazah.GET("/list", arsip_ijazahs.GetListIjazah)
		ijazah.GET("/batch_status/:batch_id", controllers.CheckBatchStatus)
		ijazah.DELETE("/delete/:id", arsip_ijazahs.SoftDeleteIjazah)
		ijazah.POST("/delete/batch", arsip_ijazahs.SoftDeleteBatchIjazah)
		ijazah.DELETE("/delete/permanent/:id", arsip_ijazahs.PermanentDeleteIjazah)
		ijazah.DELETE("/delete/permanent/batch", arsip_ijazahs.PermanentDeleteIjazahBatch)
		ijazah.PUT("/restore/:id", arsip_ijazahs.RestoreIjazah)
		ijazah.PUT("/restore/batch", arsip_ijazahs.RestoreIjazahBatch)

		// --- Manajemen Berkas Siswa ---
		berkas := adminZone.Group("/berkas_siswa")
		berkas.POST("/upload_batch", berkas_siswa.UploadBatchBerkasSiswa)
		berkas.POST("/upload_satuan", berkas_siswa.UploadSatuanBerkasSiswa)
		berkas.POST("/upload_satuan/:id", berkas_siswa.UploadSatuanBerkasSiswa)
		berkas.POST("/download/zip-by-class", berkas_siswa.DownloadBerkasSiswaByClass)
		berkas.GET("/list", berkas_siswa.GetListBerkasSiswa)
		berkas.GET("/trash", berkas_siswa.ListTrashBerkasSiswa)
		berkas.GET("/download/:id/:type", berkas_siswa.ViewBerkasSiswa)
		berkas.GET("/download/:id/:type/:filename", berkas_siswa.ViewBerkasSiswa)
		berkas.GET("/view/:id/:type", berkas_siswa.ViewBerkasSiswa)
		berkas.GET("/view/:id/:type/:filename", berkas_siswa.ViewBerkasSiswa)
		berkas.PUT("/update/:id", berkas_siswa.UpdateBerkasSiswa)
		berkas.PUT("/restore/:id", berkas_siswa.RestoreBerkasSiswa)
		berkas.DELETE("/delete/:id/:file_type", berkas_siswa.SoftDeleteSingleFileBerkasSiswa)
		berkas.DELETE("/permanent-delete/:id/:file_type", berkas_siswa.PermanentDeleteSingleFileBerkasSiswa)
		berkas.DELETE("/delete/:id", berkas_siswa.SoftDeleteBerkasSiswa)
		berkas.DELETE("/permanent-delete/:id", berkas_siswa.PermanentDeleteBerkasSiswa)
		berkas.DELETE("/delete-by-class", berkas_siswa.SoftDeleteBerkasSiswaByClass)
		berkas.DELETE("/delete-permanent-by-class", berkas_siswa.DeletePermanentBerkasSiswaByClass)
		berkas.GET("/status/:job_id", controllers.GetUploadStatus)

		// --- Logs ---
		logUpload := adminZone.Group("/log_uploaded")
		logUpload.GET("/log_ijazahs/list", logs.GetListLogUploadedIjazah)
		logUpload.GET("/log_skls/list", logs.GetListLogUploadedSKL)
		logUpload.DELETE("/log_ijazahs/delete/:id", logs.DeleteLogUploadedIjazah)
		logUpload.DELETE("/log_skls/delete/:id", logs.DeleteLogUploadedSKL)
		logUpload.POST("/log_ijazahs/delete/batch", logs.DeleteLogUploadedBatchFileIjazah)
		logUpload.POST("/log_skls/delete/batch", logs.DeleteLogUploadedBatchFileSKL)
		logUpload.GET("/log_batch_ijazahs/list", logs.GetLogUploadedBatchIjazah)
		logUpload.GET("/log_batch_skls/list", logs.GetLogUploadedBatchSKL)
		logUpload.DELETE("/log_batch_ijazahs/delete/:id", logs.DeleteLogUploadedBatchIjazah)
		logUpload.DELETE("/log_batch_skls/delete/:id", logs.DeleteLogUploadedBatchSKL)
		logUpload.POST("/log_batch_ijazahs/delete/batch", logs.BatchDeleteLogUploadedBatchIjazah)
		logUpload.POST("/log_batch_skls/delete/batch", logs.BatchDeleteLogUploadedBatchSKL)

		logPerubahanIjazah := adminZone.Group("/log_perubahan_ijazah")
		logPerubahanIjazah.GET("/list", logs.GetLogPerubahanIjazah)
		logPerubahanIjazah.POST("/delete/batch", logs.BatchDeleteLogPerubahanIjazah)
	}
}
