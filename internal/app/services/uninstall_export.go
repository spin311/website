package services

import (
	"crypto/subtle"
	"errors"
	"net/http"
	"net/url"
	"strconv"
	"time"
	"websiteApi/internal/repository/models"

	"gorm.io/gorm"
)

const (
	DefaultExportLimit = 1000
	MaxExportLimit     = 1000
)

// UninstallExport is the read-only shape of an uninstall row for the export
// endpoint. The model hides id and created_at from JSON, so it can't be reused.
type UninstallExport struct {
	ID            int        `json:"id"`
	ExtensionName string     `json:"extension_name"`
	Reason        string     `json:"reason"`
	ReasonCode    string     `json:"reason_code"`
	Version       string     `json:"version"`
	Browser       string     `json:"browser"`
	Lang          string     `json:"lang"`
	Installed     string     `json:"installed"`
	Contact       string     `json:"contact"`
	Message       string     `json:"message"`
	CreatedAt     time.Time  `json:"created_at"`
	EditedAt      *time.Time `json:"edited_at"`
}

// UninstallOpenExport is the read-only shape of an uninstall page open.
type UninstallOpenExport struct {
	ID            int       `json:"id"`
	ExtensionName string    `json:"extension_name"`
	Version       string    `json:"version"`
	Browser       string    `json:"browser"`
	Lang          string    `json:"lang"`
	Installed     string    `json:"installed"`
	CreatedAt     time.Time `json:"created_at"`
}

// UninstallOpenLister returns up to limit opens with id > afterID, ordered by id.
type UninstallOpenLister func(afterID, limit int) ([]UninstallOpenExport, error)

// UninstallLister returns up to limit rows with id > afterID, ordered by id.
type UninstallLister func(afterID, limit int) ([]UninstallExport, error)

// CheckReadToken returns 200 when provided matches configured, 503 when no
// token is configured (endpoint disabled) and 401 otherwise.
func CheckReadToken(configured, provided string) int {
	if configured == "" {
		return http.StatusServiceUnavailable
	}
	if subtle.ConstantTimeCompare([]byte(configured), []byte(provided)) != 1 {
		return http.StatusUnauthorized
	}
	return http.StatusOK
}

// ParseExportParams reads after_id (int >= 0, default 0) and limit
// (1..MaxExportLimit, default DefaultExportLimit) from the query string.
func ParseExportParams(values url.Values) (afterID, limit int, err error) {
	limit = DefaultExportLimit
	if values.Has("after_id") {
		afterID, err = strconv.Atoi(values.Get("after_id"))
		if err != nil || afterID < 0 {
			return 0, 0, errors.New("after_id must be an integer >= 0")
		}
	}
	if values.Has("limit") {
		limit, err = strconv.Atoi(values.Get("limit"))
		if err != nil || limit < 1 || limit > MaxExportLimit {
			return 0, 0, errors.New("limit must be an integer between 1 and 1000")
		}
	}
	return afterID, limit, nil
}

// NewUninstallLister reads rows from the database.
func NewUninstallLister(db *gorm.DB) UninstallLister {
	return func(afterID, limit int) ([]UninstallExport, error) {
		var rows []models.Uninstall
		err := db.Where("id > ?", afterID).Order("id ASC").Limit(limit).Find(&rows).Error
		if err != nil {
			return nil, err
		}
		out := make([]UninstallExport, 0, len(rows))
		for _, r := range rows {
			out = append(out, UninstallExport{
				ID:            r.ID,
				ExtensionName: r.ExtensionName,
				Reason:        r.Reason,
				ReasonCode:    r.ReasonCode,
				Version:       r.Version,
				Browser:       r.Browser,
				Lang:          r.Lang,
				Installed:     r.Installed,
				Contact:       r.Contact,
				Message:       r.Message,
				CreatedAt:     r.CreatedAt.UTC(),
				EditedAt:      utcOrNil(r.EditedAt),
			})
		}
		return out, nil
	}
}

func utcOrNil(t *time.Time) *time.Time {
	if t == nil {
		return nil
	}
	u := t.UTC()
	return &u
}

// NewUninstallOpenLister reads opens from the database.
func NewUninstallOpenLister(db *gorm.DB) UninstallOpenLister {
	return func(afterID, limit int) ([]UninstallOpenExport, error) {
		var rows []models.UninstallOpen
		err := db.Where("id > ?", afterID).Order("id ASC").Limit(limit).Find(&rows).Error
		if err != nil {
			return nil, err
		}
		out := make([]UninstallOpenExport, 0, len(rows))
		for _, r := range rows {
			out = append(out, UninstallOpenExport{
				ID:            r.ID,
				ExtensionName: r.ExtensionName,
				Version:       r.Version,
				Browser:       r.Browser,
				Lang:          r.Lang,
				Installed:     r.Installed,
				CreatedAt:     r.CreatedAt.UTC(),
			})
		}
		return out, nil
	}
}
