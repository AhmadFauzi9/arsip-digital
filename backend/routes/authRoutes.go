// FILE: backend/routes/authRoutes.go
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
	api.Use(middleware.GlobalRateLimit())

	// PUBLIC
	{
		api.POST("/login", middleware.LoginRateLimit(), controllers.Login)
		api.POST("/logout", controllers.Logout)
	}

	// Register berbasis permission (API-001: r.POST /api/register langsung)
	r.POST("/api/register", middleware.AuthMiddleware(), middleware.RequirePermissions("user.create"), controllers.Register)

	// LOGIN WAJIB
	protected := api.Group("/")
	protected.Use(middleware.AuthMiddleware())
	{
		protected.GET("/dashboard", controllers.GetUserProfile)
		protected.GET("/dashboard/stats", controllers.DashboardStats)
		protected.GET("/session/ping", func(c *gin.Context) {
			c.JSON(200, gin.H{"message": "Session aktif"})
		})

		// Add Access (RBAC halus)
		access := protected.Group("/access")
		access.Use(middleware.RequirePermissions("access.manage"))
		{
			access.POST("/bootstrap", controllers.BootstrapAccess)
			access.GET("/permissions", controllers.ListPermissions)
			access.GET("/users", controllers.ListUsersAccess)
			access.PUT("/users/:id/role", controllers.UpdateUserRole)
			access.PUT("/users/:id/permissions", controllers.ReplaceUserPermissions)
		}

		// Master Data Dropdowns & Statistik (Dapat diakses oleh semua pengguna terautentikasi: Guru, Admin, Superuser)
		master := protected.Group("/master")
		{
			master.GET("/kelas", controllers.GetAllMasterKelas)
			master.GET("/kelas/export/excel", controllers.ExportMasterKelasExcel)
			master.GET("/tahun", controllers.GetAllMasterTahun)
			master.GET("/tahun/export/excel", controllers.ExportMasterTahunExcel)
			master.GET("/statistik", controllers.GetMasterStatistik)
			master.GET("/jabatan", controllers.GetAllMasterJabatan)
			master.GET("/jabatan/list", controllers.GetAllMasterJabatan)
		}
	}

	// ZONA GURU & STAFF
	guruZone := protected.Group("/")
	guruZone.Use(middleware.RequireRoles("superuser", "admin", "guru"))
	{
		berkasSiswa := guruZone.Group("/berkas_siswa")
		{
			berkasSiswa.GET("/list", berkas_siswa.GetListBerkasSiswa)
			berkasSiswa.GET("/view/:id/:type", berkas_siswa.ViewBerkasSiswa)
			berkasSiswa.GET("/view/:id/:type/:filename", berkas_siswa.ViewBerkasSiswa)
			berkasSiswa.GET("/download/:id/:type", berkas_siswa.ViewBerkasSiswa)

			berkasSiswa.POST("/upload_satuan", berkas_siswa.UploadSatuanBerkasSiswa)
			berkasSiswa.POST("/upload_satuan/:id", berkas_siswa.UploadSatuanBerkasSiswa)
			berkasSiswa.POST("/upload_batch", berkas_siswa.UploadBatchBerkasSiswa)
			berkasSiswa.POST("/download/zip-by-class", berkas_siswa.DownloadBerkasSiswaByClass)

			berkasSiswa.PUT("/update/:id", berkas_siswa.UpdateBerkasSiswa)
			berkasSiswa.GET("/status/:job_id", controllers.GetUploadStatus)
		}

		skl := guruZone.Group("/skl")
		{
			skl.POST("/download/batch-zip", arsip_skls.DownloadSKLBatchZip)
			skl.GET("/download/:id", arsip_skls.DownloadSKL)
			skl.GET("/view/:id/:filename", controllers.ViewSKL)
			skl.GET("/list", arsip_skls.GetListSKL)
		}

		arsipBerkasSiswa := guruZone.Group("/arsip_berkas_siswa")
		{
			arsipBerkasSiswa.GET("/list", berkas_siswa.GetListBerkasSiswaArsip)
			arsipBerkasSiswa.GET("/view/:id/:type", berkas_siswa.ViewBerkasSiswaArsip)
			arsipBerkasSiswa.GET("/view/:id/:type/:filename", berkas_siswa.ViewBerkasSiswaArsip)
			arsipBerkasSiswa.GET("/download/:id/:type", berkas_siswa.ViewBerkasSiswaArsip)
			arsipBerkasSiswa.POST("/download/zip-by-class", berkas_siswa.DownloadArsipBerkasSiswaByClass)
		}
	}

	// ZONA ADMIN
	adminZone := protected.Group("/")
	adminZone.Use(middleware.RequireRoles("superuser", "admin"))
	{
		settings := adminZone.Group("/settings")
		settings.GET("/", controllers.GetSettings)
		settings.POST("/", controllers.UpdateSetting)

		dashboard := adminZone.Group("/dashboard")
		dashboard.GET("/backup/download", controllers.BackupDatabase)
		dashboard.POST("/backup/restore", controllers.RestoreDatabase)

		// ===== MENU GURU (Admin Only) =====
		guru := adminZone.Group("/guru")
		{
			guru.GET("/list", controllers.GetGuruList)
			guru.GET("/:id", controllers.GetGuruByID)
			guru.PUT("/:id", controllers.UpdateGuru)
		}

		masterAdmin := adminZone.Group("/master")
		{
			masterAdmin.PUT("/kelas/:id/wali", controllers.UpdateWaliKelas) // update wali kelas
			masterAdmin.PUT("/tahun/:id/active", controllers.SetActiveTahun) // set tahun aktif
			masterAdmin.PUT("/tahun/:id", controllers.UpdateMasterTahun)     // edit kode tahun
		}

		berkasRestricted := adminZone.Group("/berkas_siswa")
		{
			berkasRestricted.GET("/trash", berkas_siswa.ListTrashBerkasSiswa)
			berkasRestricted.PUT("/restore/:id", berkas_siswa.RestoreBerkasSiswa)
			berkasRestricted.PUT("/restore/batch", berkas_siswa.RestoreBerkasSiswaBatch)

			berkasRestricted.DELETE("/delete/:id", berkas_siswa.SoftDeleteBerkasSiswa)
			berkasRestricted.DELETE("/permanent-delete/:id", berkas_siswa.PermanentDeleteBerkasSiswa)
			berkasRestricted.DELETE("/delete/permanent/batch", berkas_siswa.PermanentDeleteBerkasSiswaBatch)

			berkasRestricted.DELETE("/delete-by-class", berkas_siswa.SoftDeleteBerkasSiswaByClass)
			berkasRestricted.DELETE("/delete-permanent-by-class", berkas_siswa.DeletePermanentBerkasSiswaByClass)

			berkasRestricted.POST("/arsipkan-kelas-9", berkas_siswa.ArsipkanBerkasSiswaKelas9)
			berkasRestricted.POST("/rollover-tahun-ajaran", berkas_siswa.RolloverTahunAjaranBerkasSiswa)
		}

		skl := adminZone.Group("/skl")
		{
			skl.POST("/upload", arsip_skls.UploadSKL)
			skl.POST("/upload_batch", arsip_skls.UploadBatchSKL)
			skl.GET("/template", arsip_skls.DownloadTemplateExcelSKL)
			skl.GET("/batch_status/:batch_id", controllers.CheckBatchStatus)
			skl.PUT("/update/:id", arsip_skls.UpdateSKL)
			skl.PUT("/update_batch", arsip_skls.UpdateBatchSKL)

			// API-010 & API-005: Trash & Deletion SKL
			skl.GET("/trash", arsip_skls.ListTrashSKL)
			skl.PUT("/restore/:id", arsip_skls.RestoreSKL)
			skl.DELETE("/delete/:id", arsip_skls.SoftDeleteSKL)
			skl.DELETE("/delete/permanent/:id", arsip_skls.PermanentDeleteSKL)
			skl.DELETE("/permanent/delete/:id", arsip_skls.PermanentDeleteSKL) // alias
			skl.POST("/delete/batch", arsip_skls.DeleteSKLBatch)
		}

		ijazah := adminZone.Group("/ijazah")
		{
			ijazah.POST("/upload", arsip_ijazahs.UploadSatuanIjazah)
			ijazah.POST("/upload_batch", arsip_ijazahs.UploadIjazahBatch)
			ijazah.GET("/template", arsip_ijazahs.DownloadTemplateExcelIjazah)
			ijazah.POST("/download/batch-zip", arsip_ijazahs.DownloadIjazahBatchZip)
			ijazah.GET("/download/:id", arsip_ijazahs.DownloadIjazah)
			ijazah.GET("/trash", arsip_ijazahs.ListTrashIjazah)
			ijazah.GET("/view/:id/:filename", controllers.ViewIjazah)
			ijazah.GET("/list", arsip_ijazahs.GetListIjazah)
			ijazah.GET("/batch_status/:batch_id", controllers.CheckBatchStatus)

			ijazah.PUT("/update/:id", arsip_ijazahs.EditIjazahByAdmin)
			ijazah.PUT("/update/batch", arsip_ijazahs.UpdateBatchIjazah)

			ijazah.PUT("/restore/:id", arsip_ijazahs.RestoreIjazah)
			ijazah.PUT("/restore/batch", arsip_ijazahs.RestoreIjazahBatch)
			ijazah.DELETE("/delete/:id", arsip_ijazahs.SoftDeleteIjazah)
			ijazah.POST("/delete/batch", arsip_ijazahs.SoftDeleteBatchIjazah)
			ijazah.DELETE("/delete/permanent/:id", arsip_ijazahs.PermanentDeleteIjazah)
			ijazah.DELETE("/delete/permanent/batch", arsip_ijazahs.PermanentDeleteIjazahBatch)
		}

		logUpload := adminZone.Group("/log_uploaded")
		{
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
		}

		logPerubahanIjazah := adminZone.Group("/log_perubahan_ijazah")
		{
			logPerubahanIjazah.GET("/list", logs.GetLogPerubahanIjazah)
			logPerubahanIjazah.POST("/delete/batch", logs.BatchDeleteLogPerubahanIjazah)
		}
	}
}
