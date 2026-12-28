package services

import (
	"context"
	"net/mail"
	"strings"
	"testing"
)

func TestContactFromShowsTheVisitorOnTheConfiguredAddress(t *testing.T) {
	cases := map[string]struct {
		configured, visitor, want string
	}{
		"visitor's name":           {"site@example.com", "José Añador", "Form - José Añador <site@example.com>"},
		"no name":                  {"site@example.com", "", "Website contact form <site@example.com>"},
		"only symbols":             {"site@example.com", "<>,;", "Website contact form <site@example.com>"},
		"configured with a name":   {"Site <site@example.com>", "Ana", "Form - Ana <site@example.com>"},
		"address inside the name":  {"site@example.com", "PayPal <pay@paypal.com>", "Form - PayPal pay paypal com <site@example.com>"},
		"quotes, commas and parts": {"site@example.com", `"Ann", (Bob)`, "Form - Ann Bob <site@example.com>"},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			got := contactFrom(tc.configured, tc.visitor)
			if got != tc.want {
				t.Errorf("contactFrom = %q, want %q", got, tc.want)
			}
			if _, err := mail.ParseAddress(got); err != nil {
				t.Errorf("%q is not a valid address: %v", got, err)
			}
		})
	}
}

func TestContactFromShortensLongNames(t *testing.T) {
	got := contactFrom("site@example.com", strings.Repeat("ž", 200))
	want := "Form - " + strings.Repeat("ž", maxDisplayNameRune) + " <site@example.com>"
	if got != want {
		t.Errorf("contactFrom = %q, want %q", got, want)
	}
}

func TestContactReplyToAcceptsOnlyOnePlainAddress(t *testing.T) {
	for _, contact := range []string{"john@example.com", "a.b+c@mail.example.co.uk"} {
		if got := contactReplyTo(contact); got != contact {
			t.Errorf("contactReplyTo(%q) = %q, want it unchanged", contact, got)
		}
	}
	for _, contact := range []string{"", "discord: ana", "a@b", "a@b.com, c@d.com", "a@b.com;", "Ana <a@b.com>",
		"a..b@example.com", ".a@example.com", "a@-example.com", "ž@example.com", "a b@example.com",
		strings.Repeat("a", 65) + "@example.com", "a@" + strings.Repeat("b", 64) + ".com"} {
		if got := contactReplyTo(contact); got != "" {
			t.Errorf("contactReplyTo(%q) = %q, want none", contact, got)
		}
	}
}

func TestSendSetsReplyToAndStillDeliversWithoutOne(t *testing.T) {
	service, sender := newServiceWithFake(nil)

	service.Send(context.Background(), validEmail())
	if sender.lastMessage.ReplyTo != "john@example.com" {
		t.Errorf("ReplyTo = %q, want the visitor's address", sender.lastMessage.ReplyTo)
	}

	email := validEmail()
	email.Contact = "discord: john"
	service.Send(context.Background(), email)
	if sender.callCount != 2 || sender.lastMessage.ReplyTo != "" {
		t.Errorf("calls = %d, ReplyTo = %q, want a second mail without Reply-To", sender.callCount, sender.lastMessage.ReplyTo)
	}
}
