package services

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"sync"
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

// NewsletterChoice is what someone signed up for: the weekly free games email,
// and with Projects also an email when a new project is released.
type NewsletterChoice struct {
	Email    string `json:"email"`
	Projects bool   `json:"projects"`
}

// NewsletterList is the part of Resend the service needs.
type NewsletterList interface {
	SendConfirmation(ctx context.Context, email newsletterEmail) error
	Subscribe(ctx context.Context, choice NewsletterChoice) error
}

// NewsletterService runs the double opt-in of the weekly free games email.
type NewsletterService struct {
	list    NewsletterList
	limiter *NewsletterLimiter
	config  models.NewsletterConfig
	// confirming runs confirmations one at a time, so an older link can't finish after a newer one
	confirming sync.Mutex
}

func NewNewsletterService(list NewsletterList, limiter *NewsletterLimiter, config models.NewsletterConfig) *NewsletterService {
	return &NewsletterService{list: list, limiter: limiter, config: config}
}

// SignUp mails a confirmation link. A repeated sign-up gets the same answer as
// a new one and no second email, unless the choice changed.
func (s *NewsletterService) SignUp(ctx context.Context, choice NewsletterChoice, client string, now time.Time) models.HttpError {
	email, ok := CleanEmail(choice.Email)
	if !ok {
		return models.NewHttpError(NewsletterInvalidEmail, http.StatusBadRequest)
	}
	choice.Email = email
	switch s.limiter.Check(choice, client, now) {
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
		Text:    confirmationText(s.config.ConfirmURL+"#"+NewConfirmToken(s.config.Secret, choice, now), choice.Projects),
	})
	if err != nil {
		s.limiter.Undo(email)
	}
	return listError(err)
}

// Confirm adds the address of a valid token to the list. A link that was used,
// or that a newer confirmed one replaced, changes nothing.
func (s *NewsletterService) Confirm(ctx context.Context, token string, now time.Time) models.HttpError {
	choice, expires, err := ReadConfirmToken(s.config.Secret, token, now)
	if err != nil {
		return models.NewHttpError(NewsletterExpired, http.StatusGone)
	}
	s.confirming.Lock()
	defer s.confirming.Unlock()
	if s.limiter.IsConfirmed(choice.Email, expires, now) {
		return models.NewEmptyHttpError()
	}
	if err := s.list.Subscribe(ctx, choice); err != nil {
		return listError(err)
	}
	s.limiter.MarkConfirmed(choice.Email, expires)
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

func confirmationText(link string, projects bool) string {
	extra := ""
	if projects {
		extra = "You will also get an email when I release a new project, as you asked.\n\n"
	}
	return fmt.Sprintf(`Hi,

someone, hopefully you, asked for my weekly email with the PC games you can get for free. Open this link and press the button to start getting it, every Thursday:

%s

%sThe link works for 3 days. If this wasn't you, ignore this email and you won't hear from me again.

Svit Spindler
Maker of Free Game Claimer, Ljubljana, Slovenia
https://svitspindler.com
`, link, extra)
}
