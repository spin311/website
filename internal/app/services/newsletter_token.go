package services

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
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

// NewConfirmToken signs the address and its expiry, so an address that nobody
// confirmed never has to be stored.
func NewConfirmToken(secret, email string, now time.Time) string {
	payload := fmt.Sprintf("%s.%d", base64.RawURLEncoding.EncodeToString([]byte(email)), now.Add(ConfirmWindow).Unix())
	return payload + "." + signNewsletter(secret, payload)
}

// ReadConfirmToken returns the address of a token this server signed.
func ReadConfirmToken(secret, token string, now time.Time) (string, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return "", ErrInvalidToken
	}
	payload := parts[0] + "." + parts[1]
	if !hmac.Equal([]byte(signNewsletter(secret, payload)), []byte(parts[2])) {
		return "", ErrInvalidToken
	}
	email, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return "", ErrInvalidToken
	}
	expires, err := strconv.ParseInt(parts[1], 10, 64)
	if err != nil {
		return "", ErrInvalidToken
	}
	if now.Unix() > expires {
		return "", ErrExpiredToken
	}
	return string(email), nil
}

func signNewsletter(secret, payload string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte("newsletter-confirm:" + payload))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}
