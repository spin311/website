package services

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
	"websiteApi/internal/repository/models"
)

const testSecret = "test-secret-test-secret-test-secret"

var testNow = time.Date(2026, 12, 25, 12, 0, 0, 0, time.UTC)

func TestCleanEmail(t *testing.T) {
	for value, want := range map[string]string{
		" Player@Example.com ": "player@example.com",
		"a+games@mail.example": "a+games@mail.example",
	} {
		if got, ok := CleanEmail(value); !ok || got != want {
			t.Errorf("CleanEmail(%q) = %q, %v", value, got, ok)
		}
	}
	for _, value := range []string{"", "player", "a@localhost", "Player <a@b.com>", "a@b.com, c@d.com", "a@b.com\r\nBcc: c@d.com", "\"a b\"@c.com", "a@[127.0.0.1]", strings.Repeat("a", 250) + "@b.com"} {
		if got, ok := CleanEmail(value); ok {
			t.Errorf("CleanEmail(%q) accepted %q", value, got)
		}
	}
}

func TestConfirmToken(t *testing.T) {
	token := NewConfirmToken(testSecret, "player@example.com", testNow)
	if email, err := ReadConfirmToken(testSecret, token, testNow.Add(ConfirmWindow)); err != nil || email != "player@example.com" {
		t.Fatalf("valid token = %q, %v", email, err)
	}
	if _, err := ReadConfirmToken(testSecret, token, testNow.Add(ConfirmWindow+time.Second)); !errors.Is(err, ErrExpiredToken) {
		t.Errorf("old token: %v", err)
	}
	other := NewConfirmToken(testSecret, "other@example.com", testNow)
	mixed := strings.Split(other, ".")[0] + "." + strings.SplitN(token, ".", 2)[1]
	for name, bad := range map[string]string{
		"another address": mixed,
		"another secret":  NewConfirmToken(testSecret+"x", "player@example.com", testNow),
		"empty":           "",
		"no signature":    strings.Join(strings.Split(token, ".")[:2], "."),
	} {
		if _, err := ReadConfirmToken(testSecret, bad, testNow); !errors.Is(err, ErrInvalidToken) {
			t.Errorf("%s: %v", name, err)
		}
	}
}

func TestNewsletterLimiter(t *testing.T) {
	t.Run("one address", func(t *testing.T) {
		limiter := NewNewsletterLimiter()
		steps := []struct {
			after time.Duration
			want  NewsletterLimit
		}{
			{0, NewsletterAllowed}, {time.Minute, NewsletterRepeated},
			{10 * time.Minute, NewsletterAllowed}, {20 * time.Minute, NewsletterAllowed},
			{time.Hour, NewsletterRepeated}, {24 * time.Hour, NewsletterAllowed},
		}
		for _, step := range steps {
			if got := limiter.Check("a@b.com", "", testNow.Add(step.after)); got != step.want {
				t.Errorf("after %v = %v, want %v", step.after, got, step.want)
			}
		}
	})
	t.Run("one client", func(t *testing.T) {
		limiter := NewNewsletterLimiter()
		for i := range newsletterClientLimit {
			if got := limiter.Check(string(rune('a'+i))+"@b.com", "192.0.2.1", testNow); got != NewsletterAllowed {
				t.Fatalf("sign-up %d = %v", i, got)
			}
		}
		if got := limiter.Check("z@b.com", "192.0.2.1", testNow); got != NewsletterBlocked {
			t.Errorf("over the client's limit = %v", got)
		}
		if got := limiter.Check("z@b.com", "192.0.2.2", testNow); got != NewsletterAllowed {
			t.Errorf("another client = %v", got)
		}
	})
	t.Run("the whole day", func(t *testing.T) {
		limiter := NewNewsletterLimiter()
		for i := range newsletterDailyLimit {
			limiter.Check(string(rune('0'+i))+"@b.com", "", testNow)
		}
		if got := limiter.Check("late@b.com", "", testNow); got != NewsletterBlocked {
			t.Errorf("over the day's limit = %v", got)
		}
		if got := limiter.Check("late@b.com", "", testNow.Add(24*time.Hour)); got != NewsletterAllowed {
			t.Errorf("next day = %v", got)
		}
	})
}

type fakeList struct {
	sent       []newsletterEmail
	subscribed []string
	err        error
}

func (f *fakeList) SendConfirmation(_ context.Context, email newsletterEmail) error {
	f.sent = append(f.sent, email)
	return f.err
}

func (f *fakeList) Subscribe(_ context.Context, email string) error {
	f.subscribed = append(f.subscribed, email)
	return f.err
}

func newTestService(list *fakeList) *NewsletterService {
	return NewNewsletterService(list, NewNewsletterLimiter(), models.NewsletterConfig{
		From: "Free games <games@news.example>", ReplyTo: "me@example.com", Secret: testSecret, ConfirmURL: "https://site.example/free-games/email",
	})
}

func TestNewsletterSignUpThenConfirm(t *testing.T) {
	list := &fakeList{}
	service := newTestService(list)
	if err := service.SignUp(context.Background(), "Player@Example.com", "", testNow); !models.IsHttpErrorEmpty(err) {
		t.Fatal(err)
	}
	if len(list.sent) != 1 || list.sent[0].To[0] != "player@example.com" || len(list.subscribed) != 0 {
		t.Fatalf("sent %+v, subscribed %v", list.sent, list.subscribed)
	}
	_, rest, found := strings.Cut(list.sent[0].Text, "https://site.example/free-games/email#")
	if !found {
		t.Fatalf("no link in %q", list.sent[0].Text)
	}
	token, _, _ := strings.Cut(rest, "\n")
	if err := service.Confirm(context.Background(), token, testNow); !models.IsHttpErrorEmpty(err) {
		t.Fatal(err)
	}
	if len(list.subscribed) != 1 || list.subscribed[0] != "player@example.com" {
		t.Errorf("subscribed %v", list.subscribed)
	}
}

func TestNewsletterAnswers(t *testing.T) {
	t.Run("a repeated sign-up looks the same and sends nothing", func(t *testing.T) {
		list := &fakeList{}
		service := newTestService(list)
		for range 2 {
			if err := service.SignUp(context.Background(), "a@b.com", "", testNow); !models.IsHttpErrorEmpty(err) {
				t.Fatal(err)
			}
		}
		if len(list.sent) != 1 {
			t.Errorf("sent %d emails", len(list.sent))
		}
	})
	for _, tt := range []struct {
		name string
		err  error
		want models.HttpError
	}{
		{"the day's emails are used up", &ResendStatusError{Status: 429, Path: "/emails"}, models.NewHttpError(NewsletterTryLater, 429)},
		{"Resend is down", errors.New("timeout"), models.NewHttpError(NewsletterUnavailable, 502)},
	} {
		t.Run(tt.name, func(t *testing.T) {
			if got := newTestService(&fakeList{err: tt.err}).SignUp(context.Background(), "a@b.com", "", testNow); got != tt.want {
				t.Errorf("got %v, want %v", got, tt.want)
			}
		})
	}
	list := &fakeList{}
	if got := newTestService(list).Confirm(context.Background(), "made.up.token", testNow); got.StatusCode != 410 || len(list.subscribed) != 0 {
		t.Errorf("bad token = %v, subscribed %v", got, list.subscribed)
	}
}

func TestNewsletterClientSubscribe(t *testing.T) {
	for _, tt := range []struct {
		name        string
		patchStatus int
		want        []string
	}{
		{"new address", 404, []string{"PATCH /contacts/a+b@c.com", "POST /contacts"}},
		{"known address", 200, []string{"PATCH /contacts/a+b@c.com", "POST /contacts/a+b@c.com/segments/seg"}},
	} {
		t.Run(tt.name, func(t *testing.T) {
			var calls []string
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				calls = append(calls, r.Method+" "+r.URL.Path)
				if r.Header.Get("Authorization") != "Bearer test-key" {
					t.Error("missing key")
				}
				if r.Method == http.MethodPatch {
					w.WriteHeader(tt.patchStatus)
					return
				}
				if r.URL.Path == "/contacts" {
					body, _ := io.ReadAll(r.Body)
					var contact struct {
						Email    string
						Segments []struct{ ID string }
					}
					if err := json.Unmarshal(body, &contact); err != nil || contact.Email != "a+b@c.com" || contact.Segments[0].ID != "seg" {
						t.Errorf("contact %s", body)
					}
				}
			}))
			defer server.Close()
			client := NewNewsletterClient("test-key", "seg")
			client.baseURL = server.URL
			if err := client.Subscribe(context.Background(), "a+b@c.com"); err != nil {
				t.Fatal(err)
			}
			if strings.Join(calls, ", ") != strings.Join(tt.want, ", ") {
				t.Errorf("calls %v, want %v", calls, tt.want)
			}
		})
	}
}

func TestNewsletterErrorsNeverNameTheAddress(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(500)
		_, _ = w.Write([]byte("player@example.com is broken"))
	}))
	client := NewNewsletterClient("test-key", "seg")
	client.baseURL = server.URL
	refused := client.Subscribe(context.Background(), "player@example.com")
	server.Close()
	unreachable := client.Subscribe(context.Background(), "player@example.com")
	for _, err := range []error{refused, unreachable} {
		if err == nil || strings.Contains(err.Error(), "player") {
			t.Errorf("error %v", err)
		}
	}
}

func TestNewsletterLimiterSeesThroughSpellings(t *testing.T) {
	limiter := NewNewsletterLimiter()
	limiter.Check("victim.name@gmail.com", "", testNow)
	for _, email := range []string{"victim.name+1@gmail.com", "v.ictimname@gmail.com", "victimname@googlemail.com"} {
		if got := limiter.Check(email, "", testNow); got != NewsletterRepeated {
			t.Errorf("%s = %v", email, got)
		}
	}
	if got := limiter.Check("victim.name@example.com", "", testNow); got != NewsletterAllowed {
		t.Errorf("another provider = %v", got)
	}
	if clientKey("2001:db8:1:2::1") != clientKey("2001:db8:1:2:ffff::9") || clientKey("2001:db8:1:2::1") == clientKey("2001:db8:1:3::1") {
		t.Error("an IPv6 /64 must count as one client")
	}
	if clientKey("192.0.2.1") == clientKey("192.0.2.2") || clientKey("::ffff:192.0.2.1") != clientKey("192.0.2.1") {
		t.Error("each IPv4 address is a client")
	}
}

func TestNewsletterRetriesAndReplays(t *testing.T) {
	list := &fakeList{err: errors.New("timeout")}
	service := newTestService(list)
	service.SignUp(context.Background(), "a@b.com", "", testNow)
	list.err = nil
	if err := service.SignUp(context.Background(), "a@b.com", "", testNow); !models.IsHttpErrorEmpty(err) || len(list.sent) != 2 {
		t.Errorf("a retry after a failed send must send again: %v, %d sends", err, len(list.sent))
	}

	token := NewConfirmToken(testSecret, "a@b.com", testNow)
	list.err = errors.New("timeout")
	if err := service.Confirm(context.Background(), token, testNow); models.IsHttpErrorEmpty(err) {
		t.Error("a failed confirmation must say so")
	}
	list.err = nil
	for range 5 {
		if err := service.Confirm(context.Background(), token, testNow); !models.IsHttpErrorEmpty(err) {
			t.Fatal(err)
		}
	}
	if len(list.subscribed) != 2 {
		t.Errorf("replays reached Resend: %d calls", len(list.subscribed))
	}
}
