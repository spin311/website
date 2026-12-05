package handlers

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
	"websiteApi/internal/app/services"
)

type listCall struct{ afterID, limit int }

func fakeLister(rows []services.UninstallExport, err error, calls *[]listCall) services.UninstallLister {
	return func(afterID, limit int) ([]services.UninstallExport, error) {
		if calls != nil {
			*calls = append(*calls, listCall{afterID, limit})
		}
		return rows, err
	}
}

func doExport(h http.HandlerFunc, target, token string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodGet, target, nil)
	if token != "" {
		req.Header.Set("X-Read-Token", token)
	}
	rec := httptest.NewRecorder()
	h(rec, req)
	return rec
}

func TestUninstallExport_AuthAndParams(t *testing.T) {
	tests := []struct {
		name       string
		configured string
		token      string
		target     string
		want       int
	}{
		{"disabled when env unset", "", "x", "/uninstall/export", http.StatusServiceUnavailable},
		{"missing token", "s3cret", "", "/uninstall/export", http.StatusUnauthorized},
		{"wrong token", "s3cret", "nope", "/uninstall/export", http.StatusUnauthorized},
		{"bad token wins over bad params", "s3cret", "nope", "/uninstall/export?limit=0", http.StatusUnauthorized},
		{"bad limit", "s3cret", "s3cret", "/uninstall/export?limit=1001", http.StatusBadRequest},
		{"bad after_id", "s3cret", "s3cret", "/uninstall/export?after_id=-5", http.StatusBadRequest},
		{"ok", "s3cret", "s3cret", "/uninstall/export", http.StatusOK},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := doExport(UninstallExport(tt.configured, fakeLister(nil, nil, nil)), tt.target, tt.token)
			if rec.Code != tt.want {
				t.Errorf("status = %d, want %d", rec.Code, tt.want)
			}
			if strings.Contains(rec.Body.String(), "s3cret") {
				t.Error("response leaks the token")
			}
		})
	}
}

func TestUninstallExport_EmptyResultIsEmptyArray(t *testing.T) {
	rec := doExport(UninstallExport("t", fakeLister(nil, nil, nil)), "/uninstall/export", "t")
	if got := strings.TrimSpace(rec.Body.String()); got != "[]" {
		t.Errorf("body = %q, want []", got)
	}
}

func TestUninstallExport_PassesParamsAndShapesRows(t *testing.T) {
	var calls []listCall
	rows := []services.UninstallExport{{
		ID: 7, ExtensionName: "ext", Reason: "slow", ReasonCode: "performance", Version: "3.5.0", Browser: "chrome",
		Lang: "sl", Installed: "2026-11-01", Contact: "c", Message: "m",
		CreatedAt: time.Date(2026, 12, 4, 10, 30, 0, 0, time.UTC),
	}}
	rec := doExport(UninstallExport("t", fakeLister(rows, nil, &calls)), "/uninstall/export?after_id=6&limit=10", "t")
	if len(calls) != 1 || calls[0] != (listCall{6, 10}) {
		t.Fatalf("calls = %v", calls)
	}
	if ct := rec.Header().Get("Content-Type"); !strings.HasPrefix(ct, "application/json") {
		t.Errorf("content type = %q", ct)
	}
	var got []map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	want := map[string]any{"id": float64(7), "extension_name": "ext", "reason": "slow", "reason_code": "performance",
		"version": "3.5.0", "browser": "chrome", "lang": "sl", "installed": "2026-11-01",
		"contact": "c", "message": "m", "created_at": "2026-12-04T10:30:00Z", "edited_at": nil}
	if len(got) != 1 || len(got[0]) != len(want) {
		t.Fatalf("got %v", got)
	}
	for k, v := range want {
		if got, ok := got[0][k]; !ok || got != v {
			t.Errorf("%s = %v (present %v), want %v", k, got, ok, v)
		}
	}
	if _, ok := got[0]["edit_token"]; ok {
		t.Error("export has an edit_token key")
	}
}

func TestUninstallExport_EditedAtIsRFC3339(t *testing.T) {
	edited := time.Date(2026, 12, 4, 11, 0, 0, 0, time.UTC)
	rec := doExport(UninstallExport("t", fakeLister([]services.UninstallExport{{ID: 1, EditedAt: &edited}}, nil, nil)), "/uninstall/export", "t")
	var got []map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if got[0]["edited_at"] != "2026-12-04T11:00:00Z" {
		t.Errorf("edited_at = %v", got[0]["edited_at"])
	}
}

func fakeOpensLister(rows []services.UninstallOpenExport) services.UninstallOpenLister {
	return func(afterID, limit int) ([]services.UninstallOpenExport, error) { return rows, nil }
}

func TestUninstallOpensExport(t *testing.T) {
	rows := []services.UninstallOpenExport{{
		ID: 3, ExtensionName: "ext", Version: "3.5.0", Browser: "edge", Lang: "en", Installed: "2026-11-01",
		CreatedAt: time.Date(2026, 12, 4, 10, 30, 0, 0, time.UTC),
	}}
	tests := []struct {
		name       string
		configured string
		token      string
		want       int
	}{
		{"disabled without a configured token", "", "x", http.StatusServiceUnavailable},
		{"wrong token", "s3cret", "nope", http.StatusUnauthorized},
		{"ok", "s3cret", "s3cret", http.StatusOK},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := doExport(UninstallOpensExport(tt.configured, fakeOpensLister(rows)), "/uninstall/opens/export", tt.token)
			if rec.Code != tt.want {
				t.Fatalf("status = %d, want %d", rec.Code, tt.want)
			}
			if tt.want != http.StatusOK {
				return
			}
			var got []map[string]any
			if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
				t.Fatal(err)
			}
			want := map[string]any{"id": float64(3), "extension_name": "ext", "version": "3.5.0", "browser": "edge",
				"lang": "en", "installed": "2026-11-01", "created_at": "2026-12-04T10:30:00Z"}
			if len(got) != 1 || len(got[0]) != len(want) {
				t.Fatalf("got %v", got)
			}
			for k, v := range want {
				if got[0][k] != v {
					t.Errorf("%s = %v, want %v", k, got[0][k], v)
				}
			}
		})
	}
}

func TestUninstallExport_ListerErrorIs500(t *testing.T) {
	rec := doExport(UninstallExport("t", fakeLister(nil, errors.New("boom"), nil)), "/uninstall/export", "t")
	if rec.Code != http.StatusInternalServerError {
		t.Errorf("status = %d", rec.Code)
	}
}
