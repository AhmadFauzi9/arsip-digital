// helper/folders.go
package helper

import (
	"strings"

	"github.com/dropbox/dropbox-sdk-go-unofficial/v6/dropbox/files"
)

func PastikanFolderDropbox(folderPath string) error {
	cfg, err := GetDropboxConfig()
	if err != nil {
		return err
	}
	client := files.New(cfg)

	if !strings.HasPrefix(folderPath, "/") {
		folderPath = "/" + folderPath
	}
	_, err = client.CreateFolderV2(files.NewCreateFolderArg(folderPath))
	if err != nil && !strings.Contains(err.Error(), "conflict/") {
		return err
	}
	return nil
}
