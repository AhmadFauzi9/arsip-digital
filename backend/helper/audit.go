package helper

import "github.com/gin-gonic/gin"

func LogAudit(c *gin.Context, action, module, targetID, detail string, targetName ...string) {
	// No-op: fitur audit log telah dihapus, riwayat ijazah dikelola via log_perubahan_ijazahs
}
