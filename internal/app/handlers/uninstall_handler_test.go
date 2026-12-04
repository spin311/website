package handlers

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
	"websiteApi/internal/app/services"
	"websiteApi/internal/repository/models"

	"github.com/gorilla/mux"
)

// oversizedBody is a JSON body larger than maxBodyBytes.
func oversizedBody(fields string) string {
	return `{` + fields + `"reason":"` + strings.Repeat("a", maxBodyBytes+1) + `"}`
}

func freshLimiter() *services.RateLimiter { return services.NewRateLimiter(100, time.Second) }

func exhaustedLimiter() *services.RateLimiter {
	l := services.NewRateLimiter(1, time.Hour)
	l.Allow()
	return l
}

func TestUninstallCreate(t *testing.T) {
	okSave := func(got *models.Uninstall, calls *int) func(models.Uninstall) (models.Uninstall, models.HttpError) {
		return func(f models.Uninstall) (models.Uninstall, models.HttpError) {
			*calls++
			*got = f
			return models.Uninstall{ID: 7, EditToken: "t"}, models.NewEmptyHttpError()
		}
	}
	tests := []struct {
		name      string
		limiter   *services.RateLimiter
		body      string
		saveErr   models.HttpError
		wantCode  int
		wantBody  string
		wantCalls int
	}{
		{"valid body", freshLimiter(), `{"extension_name":"E","reason":"r","browser":"Chrome","version":"3.5.0"}`, models.HttpError{}, 200, `{"id":7,"token":"t"}`, 1},
		{"empty reason", freshLimiter(), `{"extension_name":"E","reason":""}`, models.HttpError{}, 400, "", 0},
		{"empty extension", freshLimiter(), `{"reason":"r"}`, models.HttpError{}, 400, "", 0},
		{"bad json", freshLimiter(), `{nope`, models.HttpError{}, 400, "", 0},
		{"rate limited", exhaustedLimiter(), `{"extension_name":"E","reason":"r"}`, models.HttpError{}, 429, "", 0},
		{"save fails", freshLimiter(), `{"extension_name":"E","reason":"r"}`, models.NewHttpError("boom", 500), 500, "", 1},
		{"oversized body", freshLimiter(), oversizedBody(`"extension_name":"E",`), models.HttpError{}, 400, "", 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var got models.Uninstall
			calls := 0
			save := okSave(&got, &calls)
			if !models.IsHttpErrorEmpty(tt.saveErr) {
				save = func(models.Uninstall) (models.Uninstall, models.HttpError) {
					calls++
					return models.Uninstall{}, tt.saveErr
				}
			}
			rec := httptest.NewRecorder()
			UninstallCreate(tt.limiter, save)(rec, httptest.NewRequest(http.MethodPost, "/uninstall", strings.NewReader(tt.body)))
			if rec.Code != tt.wantCode {
				t.Errorf("status = %d, want %d", rec.Code, tt.wantCode)
			}
			if calls != tt.wantCalls {
				t.Errorf("save calls = %d, want %d", calls, tt.wantCalls)
			}
			if tt.wantBody != "" && strings.TrimSpace(rec.Body.String()) != tt.wantBody {
				t.Errorf("body = %q, want %q", rec.Body.String(), tt.wantBody)
			}
			if tt.name == "valid body" && (got.Browser != "" || got.Version != "3.5.0") {
				t.Errorf("save received uncleaned fields: %+v", got)
			}
		})
	}
}

func TestUninstallUpdate(t *testing.T) {
	tests := []struct {
		name     string
		limiter  *services.RateLimiter
		body     string
		editErr  models.HttpError
		wantCode int
		wantCall bool
	}{
		{"ok", freshLimiter(), `{"token":"tok","reason":"r","reason_code":"other","message":"m","contact":"c"}`, models.HttpError{}, 200, true},
		{"empty reason", freshLimiter(), `{"token":"tok","reason":""}`, models.HttpError{}, 400, false},
		{"unknown id or wrong token", freshLimiter(), `{"token":"x","reason":"r"}`, models.NewHttpError("Not found", 404), 404, true},
		{"edit window passed", freshLimiter(), `{"token":"tok","reason":"r"}`, models.NewHttpError("old", 410), 410, true},
		{"bad json", freshLimiter(), `{`, models.HttpError{}, 400, false},
		{"oversized body", freshLimiter(), oversizedBody(`"token":"tok",`), models.HttpError{}, 400, false},
		{"rate limited", exhaustedLimiter(), `{"token":"tok","reason":"r"}`, models.HttpError{}, 429, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			called := false
			var gotID int
			var gotEdit services.UninstallEdit
			edit := func(id int, e services.UninstallEdit, now time.Time) models.HttpError {
				called, gotID, gotEdit = true, id, e
				return tt.editErr
			}
			req := httptest.NewRequest(http.MethodPut, "/uninstall/7", strings.NewReader(tt.body))
			req = mux.SetURLVars(req, map[string]string{"id": "7"})
			rec := httptest.NewRecorder()
			UninstallUpdate(tt.limiter, edit)(rec, req)
			if rec.Code != tt.wantCode {
				t.Errorf("status = %d, want %d", rec.Code, tt.wantCode)
			}
			if called != tt.wantCall {
				t.Errorf("edit called = %v, want %v", called, tt.wantCall)
			}
			if tt.name == "ok" {
				if strings.TrimSpace(rec.Body.String()) != `{"id":7}` {
					t.Errorf("body = %q", rec.Body.String())
				}
				if gotID != 7 || gotEdit.Token != "tok" || gotEdit.ReasonCode != "other" {
					t.Errorf("edit got id=%d %+v", gotID, gotEdit)
				}
			}
		})
	}
}

func TestUninstallOpenCreate(t *testing.T) {
	tests := []struct {
		name     string
		limiter  *services.RateLimiter
		body     string
		wantCode int
		wantCall bool
	}{
		{"valid", freshLimiter(), `{"extension_name":"E","version":"3.5.0","browser":"chrome"}`, 204, true},
		{"empty version", freshLimiter(), `{"extension_name":"E","version":""}`, 400, false},
		{"invalid version", freshLimiter(), `{"extension_name":"E","version":"1;drop"}`, 400, false},
		{"empty extension", freshLimiter(), `{"version":"3.5.0"}`, 400, false},
		{"bad json", freshLimiter(), `x`, 400, false},
		{"oversized body", freshLimiter(), `{"extension_name":"E","version":"` + strings.Repeat("1", maxBodyBytes+1) + `"}`, 400, false},
		{"rate limited", exhaustedLimiter(), `{"extension_name":"E","version":"3.5.0"}`, 429, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			called := false
			save := func(models.UninstallOpen) models.HttpError { called = true; return models.NewEmptyHttpError() }
			rec := httptest.NewRecorder()
			UninstallOpenCreate(tt.limiter, save)(rec, httptest.NewRequest(http.MethodPost, "/uninstall/open", strings.NewReader(tt.body)))
			if rec.Code != tt.wantCode || called != tt.wantCall {
				t.Errorf("status = %d (want %d), called = %v (want %v)", rec.Code, tt.wantCode, called, tt.wantCall)
			}
		})
	}

	t.Run("invalid lang arrives empty", func(t *testing.T) {
		var got models.UninstallOpen
		save := func(o models.UninstallOpen) models.HttpError { got = o; return models.NewEmptyHttpError() }
		rec := httptest.NewRecorder()
		UninstallOpenCreate(freshLimiter(), save)(rec, httptest.NewRequest(http.MethodPost, "/uninstall/open",
			strings.NewReader(`{"extension_name":"E","version":"1.0","lang":"../../"}`)))
		if rec.Code != 204 || got.Lang != "" || got.Version != "1.0" {
			t.Errorf("status = %d, got %+v", rec.Code, got)
		}
	})
}
