package services

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"
	"websiteApi/internal/repository/models"
)

const testSecret = "test-secret-test-secret-test-secret"

var testNow = time.Date(2026, 12, 25, 12, 0, 0, 0, time.UTC)

func weekly(email string) NewsletterChoice { return NewsletterChoice{Email: email} }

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
	want := NewsletterChoice{Email: "player@example.com", Projects: true}
	token := NewConfirmToken(testSecret, want, testNow)
	if got, expires, err := ReadConfirmToken(testSecret, token, testNow.Add(ConfirmWindow)); err != nil || got != want || !expires.Equal(testNow.Add(ConfirmWindow)) {
		t.Fatalf("valid token = %+v until %v, %v", got, expires, err)
	}
	if _, _, err := ReadConfirmToken(testSecret, token, testNow.Add(ConfirmWindow+time.Second)); !errors.Is(err, ErrExpiredToken) {
		t.Errorf("old token: %v", err)
	}
	other := NewConfirmToken(testSecret, weekly("other@example.com"), testNow)
	mixed := strings.Split(other, ".")[0] + "." + strings.SplitN(token, ".", 2)[1]
	for name, bad := range map[string]string{
		"another address": mixed,
		"another secret":  NewConfirmToken(testSecret+"x", weekly("player@example.com"), testNow),
		"empty":           "",
		"no signature":    strings.Join(strings.Split(token, ".")[:2], "."),
	} {
		if _, _, err := ReadConfirmToken(testSecret, bad, testNow); !errors.Is(err, ErrInvalidToken) {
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
			if got := limiter.Check(weekly("a@b.com"), "", testNow.Add(step.after)); got != step.want {
				t.Errorf("after %v = %v, want %v", step.after, got, step.want)
			}
		}
	})
	t.Run("one client", func(t *testing.T) {
		limiter := NewNewsletterLimiter()
		for i := range newsletterClientLimit {
			if got := limiter.Check(weekly(string(rune('a'+i))+"@b.com"), "192.0.2.1", testNow); got != NewsletterAllowed {
				t.Fatalf("sign-up %d = %v", i, got)
			}
		}
		if got := limiter.Check(weekly("z@b.com"), "192.0.2.1", testNow); got != NewsletterBlocked {
			t.Errorf("over the client's limit = %v", got)
		}
		if got := limiter.Check(weekly("z@b.com"), "192.0.2.2", testNow); got != NewsletterAllowed {
			t.Errorf("another client = %v", got)
		}
	})
	t.Run("the whole day", func(t *testing.T) {
		limiter := NewNewsletterLimiter()
		for i := range newsletterDailyLimit {
			limiter.Check(weekly(string(rune('0'+i))+"@b.com"), "", testNow)
		}
		if got := limiter.Check(weekly("late@b.com"), "", testNow); got != NewsletterBlocked {
			t.Errorf("over the day's limit = %v", got)
		}
		if got := limiter.Check(weekly("late@b.com"), "", testNow.Add(24*time.Hour)); got != NewsletterAllowed {
			t.Errorf("next day = %v", got)
		}
	})
}

type fakeList struct {
	sent       []newsletterEmail
	subscribed []NewsletterChoice
	err        error
}

func (f *fakeList) SendConfirmation(_ context.Context, email newsletterEmail) error {
	f.sent = append(f.sent, email)
	return f.err
}

func (f *fakeList) Subscribe(_ context.Context, choice NewsletterChoice) error {
	f.subscribed = append(f.subscribed, choice)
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
	if err := service.SignUp(context.Background(), weekly("Player@Example.com"), "", testNow); !models.IsHttpErrorEmpty(err) {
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
	if len(list.subscribed) != 1 || list.subscribed[0] != weekly("player@example.com") {
		t.Errorf("subscribed %v", list.subscribed)
	}
}

func TestNewsletterAnswers(t *testing.T) {
	t.Run("a repeated sign-up looks the same and sends nothing", func(t *testing.T) {
		list := &fakeList{}
		service := newTestService(list)
		for range 2 {
			if err := service.SignUp(context.Background(), weekly("a@b.com"), "", testNow); !models.IsHttpErrorEmpty(err) {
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
			if got := newTestService(&fakeList{err: tt.err}).SignUp(context.Background(), weekly("a@b.com"), "", testNow); got != tt.want {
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
	const optIn, optOut = `[{"id":"topic","subscription":"opt_in"}]`, `[{"id":"topic","subscription":"opt_out"}]`
	for _, tt := range []struct {
		name     string
		isKnown  bool
		projects bool
		want     []string
	}{
		{"new address", false, false, []string{
			"PATCH /contacts/a+b@c.com/topics " + optOut,
			`POST /contacts {"email":"a+b@c.com","segments":[{"id":"seg"}],"topics":` + optOut + `,"unsubscribed":false}`,
		}},
		{"new address that wants project news", false, true, []string{
			"PATCH /contacts/a+b@c.com/topics " + optIn,
			`POST /contacts {"email":"a+b@c.com","segments":[{"id":"seg"}],"topics":` + optIn + `,"unsubscribed":false}`,
		}},
		{"known address loses the topic before it is turned back on", true, false, []string{
			"PATCH /contacts/a+b@c.com/topics " + optOut,
			`PATCH /contacts/a+b@c.com {"unsubscribed":false}`,
			"POST /contacts/a+b@c.com/segments/seg ",
		}},
	} {
		t.Run(tt.name, func(t *testing.T) {
			var calls []string
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				body, _ := io.ReadAll(r.Body)
				calls = append(calls, r.Method+" "+r.URL.Path+" "+string(body))
				if r.Header.Get("Authorization") != "Bearer test-key" {
					t.Error("missing key")
				}
				if r.Method == http.MethodPatch && !tt.isKnown {
					w.WriteHeader(http.StatusNotFound)
				}
			}))
			defer server.Close()
			client := NewNewsletterClient("test-key", "seg", "topic")
			client.baseURL = server.URL
			if err := client.Subscribe(context.Background(), NewsletterChoice{Email: "a+b@c.com", Projects: tt.projects}); err != nil {
				t.Fatal(err)
			}
			if got, want := strings.Join(calls, "\n"), strings.Join(tt.want, "\n"); got != want {
				t.Errorf("calls\n%s\nwant\n%s", got, want)
			}
		})
	}
}

func TestNewsletterLimiterRefusesTheFourthChoice(t *testing.T) {
	limiter := NewNewsletterLimiter()
	for i := range newsletterEmailLimit {
		choice := NewsletterChoice{Email: "a@b.com", Projects: i%2 == 0}
		if got := limiter.Check(choice, "", testNow); got != NewsletterAllowed {
			t.Fatalf("choice %d = %v", i, got)
		}
	}
	if got := limiter.Check(NewsletterChoice{Email: "a@b.com", Projects: true}, "", testNow); got != NewsletterRepeated {
		t.Errorf("the mailed choice again = %v", got)
	}
	if got := limiter.Check(weekly("a@b.com"), "", testNow); got != NewsletterBlocked {
		t.Errorf("another choice = %v, it must not look accepted", got)
	}
}

func TestNewsletterClientStopsWhenTheTopicFails(t *testing.T) {
	calls := 0
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		calls++
		w.WriteHeader(http.StatusInternalServerError)
	}))
	defer server.Close()
	client := NewNewsletterClient("test-key", "seg", "topic")
	client.baseURL = server.URL
	if err := client.Subscribe(context.Background(), weekly("a@b.com")); err == nil || calls != 1 {
		t.Errorf("err %v after %d calls: the address must not be turned on", err, calls)
	}
}

func TestNewsletterChangedChoice(t *testing.T) {
	list := &fakeList{}
	service := newTestService(list)
	both := NewsletterChoice{Email: "a@b.com", Projects: true}
	signUp := func(choice NewsletterChoice, now time.Time) string {
		t.Helper()
		sent := len(list.sent)
		if err := service.SignUp(context.Background(), choice, "", now); !models.IsHttpErrorEmpty(err) || len(list.sent) != sent+1 {
			t.Fatalf("%+v: %v, %d emails", choice, err, len(list.sent))
		}
		_, rest, _ := strings.Cut(list.sent[sent].Text, "#")
		token, _, _ := strings.Cut(rest, "\n")
		return token
	}
	confirm := func(token string, now time.Time) {
		t.Helper()
		if err := service.Confirm(context.Background(), token, now); !models.IsHttpErrorEmpty(err) {
			t.Fatal(err)
		}
	}

	first := signUp(weekly("a@b.com"), testNow)
	second := signUp(both, testNow.Add(time.Minute))
	if strings.Contains(list.sent[0].Text, "new project") || !strings.Contains(list.sent[1].Text, "new project") {
		t.Error("the email must name project news only when it was asked for")
	}
	confirm(first, testNow.Add(2*time.Minute))
	confirm(second, testNow.Add(3*time.Minute))
	confirm(first, testNow.Add(24*time.Hour))
	if want := []NewsletterChoice{weekly("a@b.com"), both}; !slices.Equal(list.subscribed, want) {
		t.Errorf("subscribed %+v, want %+v: the newest sign-up wins, also the next day", list.subscribed, want)
	}
}

func TestNewsletterErrorsNeverNameTheAddress(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(500)
		_, _ = w.Write([]byte("player@example.com is broken"))
	}))
	client := NewNewsletterClient("test-key", "seg", "topic")
	client.baseURL = server.URL
	refused := client.Subscribe(context.Background(), weekly("player@example.com"))
	server.Close()
	unreachable := client.Subscribe(context.Background(), weekly("player@example.com"))
	for _, err := range []error{refused, unreachable} {
		if err == nil || strings.Contains(err.Error(), "player") {
			t.Errorf("error %v", err)
		}
	}
}

func TestNewsletterLimiterSeesThroughSpellings(t *testing.T) {
	limiter := NewNewsletterLimiter()
	limiter.Check(weekly("victim.name@gmail.com"), "", testNow)
	for _, email := range []string{"victim.name+1@gmail.com", "v.ictimname@gmail.com", "victimname@googlemail.com"} {
		if got := limiter.Check(weekly(email), "", testNow); got != NewsletterRepeated {
			t.Errorf("%s = %v", email, got)
		}
	}
	if got := limiter.Check(weekly("victim.name@example.com"), "", testNow); got != NewsletterAllowed {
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
	service.SignUp(context.Background(), weekly("a@b.com"), "", testNow)
	list.err = nil
	if err := service.SignUp(context.Background(), weekly("a@b.com"), "", testNow); !models.IsHttpErrorEmpty(err) || len(list.sent) != 2 {
		t.Errorf("a retry after a failed send must send again: %v, %d sends", err, len(list.sent))
	}

	token := NewConfirmToken(testSecret, weekly("a@b.com"), testNow)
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
