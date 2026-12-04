package services

import (
	"errors"
	"time"
	"websiteApi/internal/repository/models"

	"gorm.io/gorm"
)

// DuplicateWindow is how long an identical submission counts as a double submit.
const DuplicateWindow = 10 * time.Second

// IsDuplicateSubmission reports whether existing is the same answer as form,
// stored less than DuplicateWindow before now.
func IsDuplicateSubmission(existing, form models.Uninstall, now time.Time) bool {
	return existing.ExtensionName == form.ExtensionName &&
		existing.Reason == form.Reason &&
		existing.Contact == form.Contact &&
		existing.Message == form.Message &&
		now.Sub(existing.CreatedAt) < DuplicateWindow
}

// SaveUninstall stores the answer unless an identical one was stored within
// DuplicateWindow. A skipped duplicate is reported as success.
func SaveUninstall(db *gorm.DB, form models.Uninstall) models.HttpError {
	var latest models.Uninstall
	err := db.Where("extension_name = ? AND reason = ? AND contact = ? AND message = ?",
		form.ExtensionName, form.Reason, form.Contact, form.Message).
		Order("id DESC").First(&latest).Error
	if err == nil {
		if IsDuplicateSubmission(latest, form, time.Now()) {
			return models.NewEmptyHttpError()
		}
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return models.NewHttpError(err.Error(), 500)
	}

	err = db.Create(&form).Error
	if err != nil {
		return models.NewHttpError(err.Error(), 500)
	}
	return models.NewEmptyHttpError()
}
