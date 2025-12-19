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

// Rute API untuk autentikasi (POST register & login)
func AuthRoutes(r *gin.Engine) {
	api := r.Group("/api")
	{
		api.POST("/register", controllers.Register)
		api.POST("/login", controllers.Login)

		settings := api.Group("/settings")
		settings.GET("/", controllers.GetSettings)
		settings.POST("/", controllers.UpdateSetting)

		// Grup rute yang memerlukan autentikasi
		protected := api.Group("/")
		protected.Use(middleware.AuthMiddleware())
		protected.Use(middleware.AdminAuth())
		protected.Use(middleware.RequireRoles("admin", "karyawan"))
		protected.GET("/dashboard", controllers.GetUserProfile)

		// --> api/dashboard
		dashboard := protected.Group("/dashboard")
		dashboard.GET("/backup/download", controllers.BackupDatabase)
		dashboard.POST("/backup/restore", controllers.RestoreDatabase)

		// --> api/skl/
		skl := protected.Group("/skl")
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

		// --> api/ijazah/
		ijazah := protected.Group("/ijazah")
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

		// ✅ --> api/berkas_siswa/
		berkas := protected.Group("/berkas_siswa")
		berkas.POST("/upload_batch", berkas_siswa.UploadBatchBerkasSiswa)
		berkas.POST("/upload_satuan", berkas_siswa.UploadSatuanBerkasSiswa)
		berkas.POST("/upload_satuan/:id", berkas_siswa.UploadSatuanBerkasSiswa)
		berkas.POST("/download/zip-by-class", berkas_siswa.DownloadBerkasSiswaByClass)
		berkas.GET("/list", berkas_siswa.GetListBerkasSiswa)
		berkas.GET("/trash", berkas_siswa.ListTrashBerkasSiswa)

		berkas.GET("/download/:id/:type", berkas_siswa.ViewBerkasSiswa)
		berkas.GET("/download/:id/:type/:filename", berkas_siswa.ViewBerkasSiswa)

		// Route View tetap ke ViewBerkasSiswa
		berkas.GET("/view/:id/:type", berkas_siswa.ViewBerkasSiswa)
		berkas.GET("/view/:id/:type/:filename", berkas_siswa.ViewBerkasSiswa)

		berkas.PUT("/update/:id", berkas_siswa.UpdateBerkasSiswa)
		berkas.PUT("/restore/:id", berkas_siswa.RestoreBerkasSiswa)
		// Soft Delete File by ID
		berkas.DELETE("/delete/:id/:file_type", berkas_siswa.SoftDeleteSingleFileBerkasSiswa)
		// Permanent Delete File by ID
		berkas.DELETE("/permanent-delete/:id/:file_type", berkas_siswa.PermanentDeleteSingleFileBerkasSiswa)
		// Soft Delete Metadata by ID
		berkas.DELETE("/delete/:id", berkas_siswa.SoftDeleteBerkasSiswa)
		// Permanent Delete Metadata & File by ID
		berkas.DELETE("/permanent-delete/:id", berkas_siswa.PermanentDeleteBerkasSiswa)
		// Soft Delete by Class/Tingkat
		berkas.DELETE("/delete-by-class", berkas_siswa.SoftDeleteBerkasSiswaByClass)
		// Bulk Permanent Delete by Class/Tingkat
		berkas.DELETE("/delete-permanent-by-class", berkas_siswa.DeletePermanentBerkasSiswaByClass)
		berkas.GET("/status/:job_id", controllers.GetUploadStatus)

		// --> api/log_uploaded
		logUpload := protected.Group("/log_uploaded")
		// Log Uploaded File Ijazah & SKL
		logUpload.GET("/log_ijazahs/list", logs.GetListLogUploadedIjazah)
		logUpload.GET("/log_skls/list", logs.GetListLogUploadedSKL)
		logUpload.DELETE("/log_ijazahs/delete/:id", logs.DeleteLogUploadedIjazah)
		logUpload.DELETE("/log_skls/delete/:id", logs.DeleteLogUploadedSKL)
		logUpload.POST("/log_ijazahs/delete/batch", logs.DeleteLogUploadedBatchFileIjazah)
		logUpload.POST("/log_skls/delete/batch", logs.DeleteLogUploadedBatchFileSKL)
		// Log Uploaded Batch Ijazah & SKL
		logUpload.GET("/log_batch_ijazahs/list", logs.GetLogUploadedBatchIjazah)
		logUpload.GET("/log_batch_skls/list", logs.GetLogUploadedBatchSKL)
		logUpload.DELETE("/log_batch_ijazahs/delete/:id", logs.DeleteLogUploadedBatchIjazah)
		logUpload.DELETE("/log_batch_skls/delete/:id", logs.DeleteLogUploadedBatchSKL)
		logUpload.POST("/log_batch_ijazahs/delete/batch", logs.BatchDeleteLogUploadedBatchIjazah)
		logUpload.POST("/log_batch_skls/delete/batch", logs.BatchDeleteLogUploadedBatchSKL)

		// --> api/log_perubahan_ijazah
		logPerubahanIjazah := protected.Group("/log_perubahan_ijazah")
		logPerubahanIjazah.GET("/list", logs.GetLogPerubahanIjazah)
		// Anda perlu membuat controller untuk batch delete (contoh: BatchDeleteLogPerubahanIjazah)
		logPerubahanIjazah.POST("/delete/batch", logs.BatchDeleteLogPerubahanIjazah)

		// --> api/master
		kelas := protected.Group("/master")
		kelas.GET("/kelas", controllers.GetAllMasterKelas)
		kelas.POST("/kelas", controllers.CreateMasterKelas)
		kelas.PUT("/kelas/:id", controllers.UpdateMasterKelas)
		kelas.DELETE("/kelas/:id", controllers.DeleteMasterKelas)

		tahun := protected.Group("/master")
		tahun.GET("/tahun", controllers.GetAllMasterTahun)
		tahun.POST("/tahun", controllers.CreateMasterTahun)
		tahun.PUT("/tahun/:id", controllers.UpdateMasterTahun)
		tahun.DELETE("/tahun/:id", controllers.DeleteMasterTahun)

	}
}
