package handlers

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"websiteApi/internal/app/services"
	"websiteApi/internal/repository/models"
)

func post(handler http.HandlerFunc, body string) *httptest.ResponseRecorder {
	recorder := httptest.NewRecorder()
	handler(recorder, httptest.NewRequest(http.MethodPost, "/newsletter", strings.NewReader(body)))
	return recorder
}

func TestNewsletterHandlers(t *testing.T) {
	// No list behind it: these requests must be answered before Resend is reached
	service := services.NewNewsletterService(nil, services.NewNewsletterLimiter(), models.NewsletterConfig{Secret: "test-secret-test-secret-test-secret"})
	for _, tt := range []struct {
		name    string
		handler http.HandlerFunc
		body    string
		status  int
		message string
	}{
		{"off without settings", NewsletterSignUp(nil), `{"email":"a@b.com"}`, 503, "unavailable"},
		{"confirm is off too", NewsletterConfirm(nil), `{"token":"x"}`, 503, "unavailable"},
		{"not an address", NewsletterSignUp(service), `{"email":"nope"}`, 400, "invalid_email"},
		{"not JSON", NewsletterSignUp(service), `nope`, 400, "invalid_email"},
		{"a bot sees success", NewsletterSignUp(service), `{"email":"a@b.com","website":"spam"}`, 202, ""},
		{"a made up token", NewsletterConfirm(service), `{"token":"x"}`, 410, "expired"},
	} {
		t.Run(tt.name, func(t *testing.T) {
			got := post(tt.handler, tt.body)
			if got.Code != tt.status || !strings.Contains(got.Body.String(), tt.message) {
				t.Errorf("got %d %s", got.Code, got.Body)
			}
		})
	}
}

func TestNewsletterFromEnvIsOffWithoutSettings(t *testing.T) {
	for _, name := range []string{"NEWSLETTER_RESEND_KEY", "NEWSLETTER_SEGMENT_ID", "NEWSLETTER_PROJECTS_TOPIC_ID", "NEWSLETTER_FROM", "NEWSLETTER_REPLY_TO", "NEWSLETTER_SECRET"} {
		t.Setenv(name, "")
	}
	if NewsletterFromEnv() != nil {
		t.Error("the list must stay off until every setting is there")
	}
}
