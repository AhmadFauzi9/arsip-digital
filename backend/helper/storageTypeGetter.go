// helper/storageTypeGetter.go
package helper

func GetCurrentStorageType() string {
	val := GetSettingValue("storage_type") // langsung panggil, tidak perlu import helper lagi
	if val == "" {
		return "DROPBOX" // default
	}
	return val
}
