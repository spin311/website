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
