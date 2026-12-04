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
		ID: 7, ExtensionName: "ext", Reason: "slow", Contact: "c", Message: "m",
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
	want := map[string]any{"id": float64(7), "extension_name": "ext", "reason": "slow", "contact": "c", "message": "m", "created_at": "2026-12-04T10:30:00Z"}
	if len(got) != 1 || len(got[0]) != len(want) {
		t.Fatalf("got %v", got)
	}
	for k, v := range want {
		if got[0][k] != v {
			t.Errorf("%s = %v, want %v", k, got[0][k], v)
		}
	}
}

func TestUninstallExport_ListerErrorIs500(t *testing.T) {
	rec := doExport(UninstallExport("t", fakeLister(nil, errors.New("boom"), nil)), "/uninstall/export", "t")
	if rec.Code != http.StatusInternalServerError {
		t.Errorf("status = %d", rec.Code)
	}
}
