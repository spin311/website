package services

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"net/mail"
	"strconv"
	"strings"
	"time"
)

const (
	// ConfirmWindow is how long the link in a confirmation email works.
	ConfirmWindow = 72 * time.Hour
	// maxEmailLength is the longest address SMTP can deliver to.
	maxEmailLength = 254
)

var (
	ErrInvalidToken = errors.New("invalid token")
	ErrExpiredToken = errors.New("expired token")
)

// CleanEmail returns the address in lower case, or false when it isn't a plain
// address with a domain ("Name <a@b.c>" and "a@localhost" are refused).
func CleanEmail(value string) (string, bool) {
	value = strings.ToLower(strings.TrimSpace(value))
	if value == "" || len(value) > maxEmailLength {
		return "", false
	}
	parsed, err := mail.ParseAddress(value)
	if err != nil || parsed.Address != value {
		return "", false
	}
	local, domain, _ := strings.Cut(value, "@")
	if strings.ContainsAny(local, "\" ") || strings.Contains(domain, "[") || !strings.Contains(domain, ".") {
		return "", false
	}
	return value, true
}

// NewConfirmToken signs the address, its choice and an expiry, so an address that nobody
// confirmed never has to be stored.
func NewConfirmToken(secret string, choice NewsletterChoice, now time.Time) string {
	encoded, _ := json.Marshal(choice) // a string and a bool can't fail
	payload := fmt.Sprintf("%s.%d", base64.RawURLEncoding.EncodeToString(encoded), now.Add(ConfirmWindow).Unix())
	return payload + "." + signNewsletter(secret, payload)
}

// ReadConfirmToken returns the choice in a token this server signed, and when
// the token expires.
func ReadConfirmToken(secret, token string, now time.Time) (NewsletterChoice, time.Time, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return NewsletterChoice{}, time.Time{}, ErrInvalidToken
	}
	payload := parts[0] + "." + parts[1]
	if !hmac.Equal([]byte(signNewsletter(secret, payload)), []byte(parts[2])) {
		return NewsletterChoice{}, time.Time{}, ErrInvalidToken
	}
	encoded, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return NewsletterChoice{}, time.Time{}, ErrInvalidToken
	}
	expires, err := strconv.ParseInt(parts[1], 10, 64)
	if err != nil {
		return NewsletterChoice{}, time.Time{}, ErrInvalidToken
	}
	if now.Unix() > expires {
		return NewsletterChoice{}, time.Time{}, ErrExpiredToken
	}
	var choice NewsletterChoice
	if err := json.Unmarshal(encoded, &choice); err != nil {
		return NewsletterChoice{}, time.Time{}, ErrInvalidToken
	}
	return choice, time.Unix(expires, 0), nil
}

func signNewsletter(secret, payload string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte("newsletter-confirm:" + payload))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}
