package services

import (
	"net/http"
	"net/url"
	"testing"
)

func TestCheckReadToken(t *testing.T) {
	tests := []struct {
		name       string
		configured string
		provided   string
		want       int
	}{
		{"unset env disables the endpoint", "", "anything", http.StatusServiceUnavailable},
		{"unset env disables even with empty header", "", "", http.StatusServiceUnavailable},
		{"missing header is unauthorized", "secret", "", http.StatusUnauthorized},
		{"wrong token is unauthorized", "secret", "wrong", http.StatusUnauthorized},
		{"prefix of the token is unauthorized", "secret", "secre", http.StatusUnauthorized},
		{"right token is ok", "secret", "secret", http.StatusOK},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := CheckReadToken(tt.configured, tt.provided); got != tt.want {
				t.Errorf("CheckReadToken() = %d, want %d", got, tt.want)
			}
		})
	}
}

func TestParseExportParams(t *testing.T) {
	tests := []struct {
		name        string
		query       string
		wantAfterID int
		wantLimit   int
		wantErr     bool
	}{
		{"defaults", "", 0, 1000, false},
		{"explicit values", "after_id=42&limit=50", 42, 50, false},
		{"after_id zero is allowed", "after_id=0", 0, 1000, false},
		{"limit lower bound", "limit=1", 0, 1, false},
		{"limit upper bound", "limit=1000", 0, 1000, false},
		{"negative after_id", "after_id=-1", 0, 0, true},
		{"non numeric after_id", "after_id=abc", 0, 0, true},
		{"empty after_id", "after_id=", 0, 0, true},
		{"limit zero", "limit=0", 0, 0, true},
		{"limit too large", "limit=1001", 0, 0, true},
		{"non numeric limit", "limit=x", 0, 0, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			values, err := url.ParseQuery(tt.query)
			if err != nil {
				t.Fatal(err)
			}
			afterID, limit, err := ParseExportParams(values)
			if (err != nil) != tt.wantErr {
				t.Fatalf("err = %v, wantErr %v", err, tt.wantErr)
			}
			if tt.wantErr {
				return
			}
			if afterID != tt.wantAfterID || limit != tt.wantLimit {
				t.Errorf("got (%d, %d), want (%d, %d)", afterID, limit, tt.wantAfterID, tt.wantLimit)
			}
		})
	}
}
