package services

import (
	"encoding/hex"
	"net/http"
	"strings"
	"testing"
	"time"
	"unicode/utf8"
	"websiteApi/internal/repository/models"
)

func TestCleanUninstall(t *testing.T) {
	kept := []struct{ field, value string }{
		{"version", "3.5.0"}, {"version", "4.3.0.1"}, {"browser", "edge"}, {"lang", "en-US"},
		{"lang", "zh_CN"}, {"lang", "sl"}, {"installed", "2026-12-04"}, {"reason_code", "fgc_game_missed"},
	}
	dropped := []struct{ field, value string }{
		{"version", "3.5.0-beta"}, {"version", "1.2.3.4.5"}, {"browser", "Chrome"}, {"browser", "safari"},
		{"lang", "en US"}, {"lang", "<script>"}, {"installed", "2026-13-01"}, {"installed", "2026-12-4"},
		{"installed", "2026-02-30"}, {"reason_code", "bogus_code"},
	}
	get := func(u models.Uninstall, field string) string {
		switch field {
		case "version":
			return u.Version
		case "browser":
			return u.Browser
		case "lang":
			return u.Lang
		case "installed":
			return u.Installed
		}
		return u.ReasonCode
	}
	set := func(field, value string) models.Uninstall {
		u := models.Uninstall{ExtensionName: "ext", Reason: "r"}
		switch field {
		case "version":
			u.Version = value
		case "browser":
			u.Browser = value
		case "lang":
			u.Lang = value
		case "installed":
			u.Installed = value
		default:
			u.ReasonCode = value
		}
		return u
	}
	for _, tt := range kept {
		t.Run("keeps "+tt.field+" "+tt.value, func(t *testing.T) {
			if got := get(CleanUninstall(set(tt.field, tt.value)), tt.field); got != tt.value {
				t.Errorf("got %q, want %q", got, tt.value)
			}
		})
	}
	for _, tt := range dropped {
		t.Run("drops "+tt.field+" "+tt.value, func(t *testing.T) {
			if got := get(CleanUninstall(set(tt.field, tt.value)), tt.field); got != "" {
				t.Errorf("got %q, want empty", got)
			}
		})
	}

	t.Run("truncates a long message to 5000 runes", func(t *testing.T) {
		got := CleanUninstall(models.Uninstall{Message: strings.Repeat("a", 6000)})
		if n := utf8.RuneCountInString(got.Message); n != MaxMessageRunes {
			t.Errorf("runes = %d", n)
		}
	})
	t.Run("truncates multibyte text without splitting a character", func(t *testing.T) {
		long := strings.Repeat("ž", 300)
		got := CleanUninstall(models.Uninstall{Contact: long, ExtensionName: long, Reason: long})
		for name, v := range map[string]string{"contact": got.Contact, "extension": got.ExtensionName, "reason": got.Reason} {
			if n := utf8.RuneCountInString(v); n != MaxFieldRunes || !utf8.ValidString(v) {
				t.Errorf("%s: runes = %d valid = %v", name, n, utf8.ValidString(v))
			}
		}
	})
	t.Run("keeps short text unchanged", func(t *testing.T) {
		got := CleanUninstall(models.Uninstall{Message: "hello"})
		if got.Message != "hello" {
			t.Errorf("message = %q", got.Message)
		}
	})
}

func TestCleanUninstall_DropsEditedAt(t *testing.T) {
	sent := time.Date(2026, 12, 4, 12, 0, 0, 0, time.UTC)
	got := CleanUninstall(models.Uninstall{ExtensionName: "E", Reason: "r", EditedAt: &sent})
	if got.EditedAt != nil {
		t.Errorf("EditedAt = %v, want nil: a POST must not set it", got.EditedAt)
	}
}

func TestCleanOpen(t *testing.T) {
	tests := []struct {
		name string
		in   models.UninstallOpen
		want models.UninstallOpen
	}{
		{"valid values are kept",
			models.UninstallOpen{ExtensionName: "Free Game Claimer", Version: "3.5.0", Browser: "chrome", Lang: "en-US", Installed: "2026-12-04"},
			models.UninstallOpen{ExtensionName: "Free Game Claimer", Version: "3.5.0", Browser: "chrome", Lang: "en-US", Installed: "2026-12-04"}},
		{"hostile values become empty",
			models.UninstallOpen{ExtensionName: "x", Version: "1;drop", Browser: "Chrome", Lang: "../../", Installed: "2026-99-99"},
			models.UninstallOpen{ExtensionName: "x"}},
		{"long extension name is cut to 255 runes",
			models.UninstallOpen{ExtensionName: strings.Repeat("ž", 300)},
			models.UninstallOpen{ExtensionName: strings.Repeat("ž", 255)}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := CleanOpen(tt.in); got != tt.want {
				t.Errorf("got %+v, want %+v", got, tt.want)
			}
		})
	}
}

func TestCleanEdit(t *testing.T) {
	got := CleanEdit(UninstallEdit{Token: "t", Reason: "r", ReasonCode: "bogus", Message: strings.Repeat("a", 6000), Contact: strings.Repeat("ž", 300)})
	if got.Token != "t" || got.ReasonCode != "" ||
		utf8.RuneCountInString(got.Message) != MaxMessageRunes || utf8.RuneCountInString(got.Contact) != MaxFieldRunes {
		t.Errorf("got token=%q code=%q", got.Token, got.ReasonCode)
	}
}

func TestAllowedReasonCodes(t *testing.T) {
	want := []string{"not_needed", "stopped_working", "performance", "missing_feature", "unclear",
		"other", "msr_no_points", "msr_account_worry", "fgc_game_missed", "prolific_reinstall"}
	if len(AllowedReasonCodes) != len(want) {
		t.Fatalf("got %v", AllowedReasonCodes)
	}
	for i := range want {
		if AllowedReasonCodes[i] != want[i] {
			t.Errorf("code %d = %q, want %q", i, AllowedReasonCodes[i], want[i])
		}
	}
}

func TestNewEditToken(t *testing.T) {
	a, err := NewEditToken()
	if err != nil {
		t.Fatal(err)
	}
	b, _ := NewEditToken()
	if _, err := hex.DecodeString(a); err != nil || len(a) != 64 {
		t.Errorf("token %q is not 64 hex characters", a)
	}
	if a == b {
		t.Error("two tokens are equal")
	}
}

func TestCanEdit(t *testing.T) {
	created := time.Date(2026, 12, 4, 12, 0, 0, 0, time.UTC)
	row := models.Uninstall{EditToken: "right", CreatedAt: created}
	tests := []struct {
		name  string
		row   models.Uninstall
		token string
		age   time.Duration
		want  int
	}{
		{"right token at 59 minutes", row, "right", 59 * time.Minute, http.StatusOK},
		{"wrong token", row, "wrong", time.Minute, http.StatusNotFound},
		{"empty stored token never matches", models.Uninstall{CreatedAt: created}, "", time.Minute, http.StatusNotFound},
		{"right token at 61 minutes", row, "right", 61 * time.Minute, http.StatusGone},
		{"wrong token after the window is still 404", row, "wrong", 2 * time.Hour, http.StatusNotFound},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := CanEdit(tt.row, tt.token, created.Add(tt.age)); got != tt.want {
				t.Errorf("CanEdit() = %d, want %d", got, tt.want)
			}
		})
	}
}
