package services

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"time"
	"websiteApi/internal/repository/models"
)

// Codes the website turns into a translated message.
const (
	NewsletterInvalidEmail = "invalid_email"
	NewsletterTryLater     = "try_later"
	NewsletterExpired      = "expired"
	NewsletterUnavailable  = "unavailable"
)

// NewsletterList is the part of Resend the service needs.
type NewsletterList interface {
	SendConfirmation(ctx context.Context, email newsletterEmail) error
	Subscribe(ctx context.Context, email string) error
}

// NewsletterService runs the double opt-in of the weekly free games email.
type NewsletterService struct {
	list    NewsletterList
	limiter *NewsletterLimiter
	config  models.NewsletterConfig
}

func NewNewsletterService(list NewsletterList, limiter *NewsletterLimiter, config models.NewsletterConfig) *NewsletterService {
	return &NewsletterService{list: list, limiter: limiter, config: config}
}

// SignUp mails a confirmation link. A repeated sign-up gets the same answer as
// a new one and no second email.
func (s *NewsletterService) SignUp(ctx context.Context, address, client string, now time.Time) models.HttpError {
	email, ok := CleanEmail(address)
	if !ok {
		return models.NewHttpError(NewsletterInvalidEmail, http.StatusBadRequest)
	}
	switch s.limiter.Check(email, client, now) {
	case NewsletterRepeated:
		return models.NewEmptyHttpError()
	case NewsletterBlocked:
		return models.NewHttpError(NewsletterTryLater, http.StatusTooManyRequests)
	}

	err := s.list.SendConfirmation(ctx, newsletterEmail{
		From:    s.config.From,
		To:      []string{email},
		ReplyTo: s.config.ReplyTo,
		Subject: "Confirm your free games email",
		Text:    confirmationText(s.config.ConfirmURL + "#" + NewConfirmToken(s.config.Secret, email, now)),
	})
	if err != nil {
		s.limiter.Undo(email)
	}
	return listError(err)
}

// Confirm adds the address of a valid token to the list.
func (s *NewsletterService) Confirm(ctx context.Context, token string, now time.Time) models.HttpError {
	email, err := ReadConfirmToken(s.config.Secret, token, now)
	if err != nil {
		return models.NewHttpError(NewsletterExpired, http.StatusGone)
	}
	if s.limiter.IsConfirmed(email, now) {
		return models.NewEmptyHttpError()
	}
	if err := s.list.Subscribe(ctx, email); err != nil {
		return listError(err)
	}
	s.limiter.MarkConfirmed(email, now)
	return models.NewEmptyHttpError()
}

func listError(err error) models.HttpError {
	if err == nil {
		return models.NewEmptyHttpError()
	}
	log.Printf("newsletter: %v", err)
	var refused *ResendStatusError
	if errors.As(err, &refused) && refused.Status == http.StatusTooManyRequests {
		return models.NewHttpError(NewsletterTryLater, http.StatusTooManyRequests)
	}
	return models.NewHttpError(NewsletterUnavailable, http.StatusBadGateway)
}

func confirmationText(link string) string {
	return fmt.Sprintf(`Hi,

someone, hopefully you, asked for my weekly email with the PC games you can get for free. Open this link and press the button to start getting it, every Thursday:

%s

The link works for 3 days. If this wasn't you, ignore this email and you won't hear from me again.

Svit Spindler
Maker of Free Game Claimer, Ljubljana, Slovenia
https://svitspindler.com
`, link)
}
