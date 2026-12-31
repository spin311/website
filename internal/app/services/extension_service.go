package services

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"time"
	"websiteApi/internal/repository/models"
	"websiteApi/pkg/config"
)

// SiteExtensionIDs are the Chrome Web Store IDs the website asks about (extensionInfo.ts in the site).
var SiteExtensionIDs = []string{
	"mndghaafpgiinfecbbbcppppiblmjepk",
	"ocmmbfdhomnkljmjkmafegefcgcfkefo",
	"mlicfddkgjkeajfgkihplfbgpmbonbao",
}

var extensionClient = &http.Client{Timeout: 5 * time.Second}

// FetchExtension reads an extension's user count and rating from chrome-stats.com.
func FetchExtension(extensionId string) (models.Extension, error) {
	address := "https://chrome-stats.com/api/detail?id=" + url.QueryEscape(extensionId)
	req, err := http.NewRequest(http.MethodGet, address, nil)
	if err != nil {
		return models.Extension{}, err
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36")
	req.Header.Set("Accept", "application/json")
	req.Header.Set("x-api-key", config.GetEnvString("CHROME_STATS_API_KEY"))

	resp, err := extensionClient.Do(req)
	if err != nil {
		return models.Extension{}, err
	}
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode != http.StatusOK {
		return models.Extension{}, fmt.Errorf("chrome-stats.com answered %d", resp.StatusCode)
	}
	var extension models.Extension
	if err := json.NewDecoder(resp.Body).Decode(&extension); err != nil {
		return models.Extension{}, err
	}
	if extension.UserCount == 0 {
		return models.Extension{}, fmt.Errorf("chrome-stats.com sent no user count")
	}
	return extension, nil
}
