package services

import (
	"errors"
	"net/http"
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
		existing.ReasonCode == form.ReasonCode &&
		existing.Version == form.Version &&
		existing.Browser == form.Browser &&
		existing.Lang == form.Lang &&
		existing.Installed == form.Installed &&
		existing.Contact == form.Contact &&
		existing.Message == form.Message &&
		now.Sub(existing.CreatedAt) < DuplicateWindow
}

// SaveUninstall stores the cleaned answer with a fresh edit token. An identical
// answer stored within DuplicateWindow is returned instead of a new row.
func SaveUninstall(db *gorm.DB, form models.Uninstall) (models.Uninstall, models.HttpError) {
	form = CleanUninstall(form)
	var latest models.Uninstall
	err := db.Where("extension_name = ? AND reason = ? AND reason_code = ? AND version = ? AND browser = ? AND lang = ? AND installed = ? AND contact = ? AND message = ?",
		form.ExtensionName, form.Reason, form.ReasonCode, form.Version, form.Browser, form.Lang, form.Installed, form.Contact, form.Message).
		Order("id DESC").First(&latest).Error
	if err == nil {
		if IsDuplicateSubmission(latest, form, time.Now()) {
			return latest, models.NewEmptyHttpError()
		}
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return models.Uninstall{}, models.NewHttpError(err.Error(), http.StatusInternalServerError)
	}

	token, err := NewEditToken()
	if err != nil {
		return models.Uninstall{}, models.NewHttpError(err.Error(), http.StatusInternalServerError)
	}
	form.EditToken = token
	if err := db.Create(&form).Error; err != nil {
		return models.Uninstall{}, models.NewHttpError(err.Error(), http.StatusInternalServerError)
	}
	return form, models.NewEmptyHttpError()
}

// EditUninstall replaces reason, reason_code, message and contact of an answer
// the caller holds the token for, within EditWindow.
func EditUninstall(db *gorm.DB, id int, edit UninstallEdit, now time.Time) models.HttpError {
	var row models.Uninstall
	err := db.First(&row, id).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return models.NewHttpError("Not found", http.StatusNotFound)
	}
	if err != nil {
		return models.NewHttpError(err.Error(), http.StatusInternalServerError)
	}
	switch CanEdit(row, edit.Token, now) {
	case http.StatusNotFound:
		return models.NewHttpError("Not found", http.StatusNotFound)
	case http.StatusGone:
		return models.NewHttpError("Edit window has passed", http.StatusGone)
	}

	edit = CleanEdit(edit)
	err = db.Model(&row).Updates(map[string]any{
		"reason":      edit.Reason,
		"reason_code": edit.ReasonCode,
		"message":     edit.Message,
		"contact":     edit.Contact,
		"edited_at":   now,
	}).Error
	if err != nil {
		return models.NewHttpError(err.Error(), http.StatusInternalServerError)
	}
	return models.NewEmptyHttpError()
}

// SaveOpen stores one count of the uninstall page being opened.
func SaveOpen(db *gorm.DB, open models.UninstallOpen) models.HttpError {
	open = CleanOpen(open)
	if err := db.Create(&open).Error; err != nil {
		return models.NewHttpError(err.Error(), http.StatusInternalServerError)
	}
	return models.NewEmptyHttpError()
}
