package services

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"net/http"
	"regexp"
	"slices"
	"time"
	"websiteApi/internal/repository/models"
)

const (
	// EditWindow is how long after saving an answer it can still be edited.
	EditWindow      = time.Hour
	MaxMessageRunes = 5000
	MaxFieldRunes   = 255
)

// AllowedReasonCodes are the reason_code values the survey page sends.
var AllowedReasonCodes = []string{
	"not_needed", "stopped_working", "performance", "missing_feature", "unclear",
	"other", "msr_no_points", "msr_account_worry", "fgc_game_missed", "prolific_reinstall",
}

var (
	versionPattern = regexp.MustCompile(`^[0-9]{1,4}(\.[0-9]{1,4}){0,3}$`)
	langPattern    = regexp.MustCompile(`^[A-Za-z]{2,3}([-_][A-Za-z0-9]{1,8})?$`)
	datePattern    = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)
	browsers       = []string{"chrome", "firefox", "edge"}
)

// UninstallEdit is the body of PUT /uninstall/{id}.
type UninstallEdit struct {
	Token      string `json:"token"`
	Reason     string `json:"reason"`
	ReasonCode string `json:"reason_code"`
	Message    string `json:"message"`
	Contact    string `json:"contact"`
}

func truncateRunes(s string, max int) string {
	runes := []rune(s)
	if len(runes) <= max {
		return s
	}
	return string(runes[:max])
}

func cleanVersion(s string) string {
	if versionPattern.MatchString(s) {
		return s
	}
	return ""
}

func cleanBrowser(s string) string {
	if slices.Contains(browsers, s) {
		return s
	}
	return ""
}

func cleanLang(s string) string {
	if langPattern.MatchString(s) {
		return s
	}
	return ""
}

func cleanInstalled(s string) string {
	if !datePattern.MatchString(s) {
		return ""
	}
	if _, err := time.Parse("2006-01-02", s); err != nil {
		return ""
	}
	return s
}

func cleanReasonCode(s string) string {
	if slices.Contains(AllowedReasonCodes, s) {
		return s
	}
	return ""
}

// CleanUninstall applies the field rules and length limits. An invalid value
// becomes "" and never rejects the answer.
func CleanUninstall(form models.Uninstall) models.Uninstall {
	form.ExtensionName = truncateRunes(form.ExtensionName, MaxFieldRunes)
	form.Reason = truncateRunes(form.Reason, MaxFieldRunes)
	form.ReasonCode = cleanReasonCode(form.ReasonCode)
	form.Version = cleanVersion(form.Version)
	form.Browser = cleanBrowser(form.Browser)
	form.Lang = cleanLang(form.Lang)
	form.Installed = cleanInstalled(form.Installed)
	form.Contact = truncateRunes(form.Contact, MaxFieldRunes)
	form.Message = truncateRunes(form.Message, MaxMessageRunes)
	form.EditedAt = nil
	return form
}

// CleanOpen applies the same field rules to an open.
func CleanOpen(open models.UninstallOpen) models.UninstallOpen {
	open.ExtensionName = truncateRunes(open.ExtensionName, MaxFieldRunes)
	open.Version = cleanVersion(open.Version)
	open.Browser = cleanBrowser(open.Browser)
	open.Lang = cleanLang(open.Lang)
	open.Installed = cleanInstalled(open.Installed)
	return open
}

// CleanEdit applies the field rules to an edit. The token is left as sent.
func CleanEdit(edit UninstallEdit) UninstallEdit {
	edit.Reason = truncateRunes(edit.Reason, MaxFieldRunes)
	edit.ReasonCode = cleanReasonCode(edit.ReasonCode)
	edit.Message = truncateRunes(edit.Message, MaxMessageRunes)
	edit.Contact = truncateRunes(edit.Contact, MaxFieldRunes)
	return edit
}

// NewEditToken returns 32 random bytes, hex-encoded (64 characters).
func NewEditToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

// CanEdit returns 200 when token opens the row and the row is at most
// EditWindow old, 404 for a wrong token (or a row without one) and 410 when the
// window has passed.
func CanEdit(row models.Uninstall, token string, now time.Time) int {
	if row.EditToken == "" || subtle.ConstantTimeCompare([]byte(row.EditToken), []byte(token)) != 1 {
		return http.StatusNotFound
	}
	if now.Sub(row.CreatedAt) > EditWindow {
		return http.StatusGone
	}
	return http.StatusOK
}
