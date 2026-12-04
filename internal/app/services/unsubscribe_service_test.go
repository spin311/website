package services

import (
	"testing"
	"time"
	"websiteApi/internal/repository/models"
)

func TestIsDuplicateSubmission(t *testing.T) {
	now := time.Date(2026, 12, 4, 12, 0, 0, 0, time.UTC)
	form := models.Uninstall{ExtensionName: "ext", Reason: "slow", Contact: "a", Message: "m"}
	same := func(age time.Duration) models.Uninstall {
		row := form
		row.CreatedAt = now.Add(-age)
		return row
	}

	tests := []struct {
		name     string
		existing models.Uninstall
		want     bool
	}{
		{"identical row 1 s ago", same(time.Second), true},
		{"identical row just inside the window", same(DuplicateWindow - time.Millisecond), true},
		{"identical row exactly at the window", same(DuplicateWindow), false},
		{"identical row long ago", same(time.Hour), false},
		{"different reason", func() models.Uninstall { r := same(time.Second); r.Reason = "other"; return r }(), false},
		{"different extension", func() models.Uninstall { r := same(time.Second); r.ExtensionName = "x"; return r }(), false},
		{"different contact", func() models.Uninstall { r := same(time.Second); r.Contact = "b"; return r }(), false},
		{"different message", func() models.Uninstall { r := same(time.Second); r.Message = ""; return r }(), false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := IsDuplicateSubmission(tt.existing, form, now); got != tt.want {
				t.Errorf("IsDuplicateSubmission() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestIsDuplicateSubmission_BuildDetails(t *testing.T) {
	now := time.Date(2026, 12, 4, 12, 0, 0, 0, time.UTC)
	form := models.Uninstall{ExtensionName: "ext", Reason: "slow", ReasonCode: "performance", Version: "1.0", Browser: "chrome", Lang: "sl", Installed: "2026-11-01"}
	for name, change := range map[string]func(*models.Uninstall){
		"reason_code": func(u *models.Uninstall) { u.ReasonCode = "other" },
		"version":     func(u *models.Uninstall) { u.Version = "2.0" },
		"browser":     func(u *models.Uninstall) { u.Browser = "edge" },
		"lang":        func(u *models.Uninstall) { u.Lang = "en" },
		"installed":   func(u *models.Uninstall) { u.Installed = "2026-10-01" },
	} {
		t.Run("different "+name, func(t *testing.T) {
			row := form
			row.CreatedAt = now.Add(-time.Second)
			change(&row)
			if IsDuplicateSubmission(row, form, now) {
				t.Error("rows with different build details are not duplicates")
			}
		})
	}
}

func TestChecksDuplicate(t *testing.T) {
	tests := []struct {
		name string
		form models.Uninstall
		want bool
	}{
		{"old page, no reason code", models.Uninstall{ExtensionName: "ext", Reason: "slow"}, true},
		{"v2 first tap with a reason code", models.Uninstall{ExtensionName: "ext", Reason: "slow", ReasonCode: "other"}, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := ChecksDuplicate(tt.form); got != tt.want {
				t.Errorf("ChecksDuplicate() = %v, want %v", got, tt.want)
			}
		})
	}
}
