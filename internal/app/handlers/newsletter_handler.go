package handlers

import (
	"log"
	"net/http"
	"strings"
	"time"
	"websiteApi/internal/app/helpers"
	"websiteApi/internal/app/services"
	"websiteApi/internal/repository/models"
	"websiteApi/pkg/config"
)

// NewsletterSignUpBody is the body of POST /newsletter.
type NewsletterSignUpBody struct {
	Email    string `json:"email"`
	Projects bool   `json:"projects"` // also wants news about new projects
	Website  string `json:"website"`  // honeypot field
}

// NewsletterConfirmBody is the body of POST /newsletter/confirm.
type NewsletterConfirmBody struct {
	Token string `json:"token"`
}

// NewsletterSignUp godoc
// @Summary Sign up for the weekly free games email
// @Description Mails a confirmation link. Nothing is stored until the link is confirmed. The Message of an error is a code: invalid_email, try_later or unavailable.
// @Tags newsletter
// @Accept json
// @Param signup body NewsletterSignUpBody true "Address and choice"
// @Success 202
// @Failure 400 {object} models.HttpError
// @Failure 429 {object} models.HttpError
// @Failure 502 {object} models.HttpError
// @Failure 503 {object} models.HttpError
// @Router /newsletter [post]
func NewsletterSignUp(service *services.NewsletterService) http.HandlerFunc {
	return func(writer http.ResponseWriter, request *http.Request) {
		if service == nil {
			helpers.WriteHttpErrorResponse(writer, models.NewHttpError(services.NewsletterUnavailable, http.StatusServiceUnavailable))
			return
		}
		var body NewsletterSignUpBody
		if err := decodeBody(writer, request, &body); err != nil {
			helpers.WriteHttpErrorResponse(writer, models.NewHttpError(services.NewsletterInvalidEmail, http.StatusBadRequest))
			return
		}
		// Only a bot fills the hidden field; it gets the normal answer
		if strings.TrimSpace(body.Website) == "" {
			httpErr := service.SignUp(request.Context(), services.NewsletterChoice{Email: body.Email, Projects: body.Projects}, request.Header.Get("X-Real-IP"), time.Now())
			if !models.IsHttpErrorEmpty(httpErr) {
				helpers.WriteHttpErrorResponse(writer, httpErr)
				return
			}
		}
		writer.WriteHeader(http.StatusAccepted)
	}
}

// NewsletterConfirm godoc
// @Summary Confirm a sign-up
// @Description Adds the address in the token to the weekly free games email. The Message of an error is a code: expired, try_later or unavailable.
// @Tags newsletter
// @Accept json
// @Param confirm body NewsletterConfirmBody true "Token from the confirmation email"
// @Success 204
// @Failure 410 {object} models.HttpError
// @Failure 429 {object} models.HttpError
// @Failure 502 {object} models.HttpError
// @Failure 503 {object} models.HttpError
// @Router /newsletter/confirm [post]
func NewsletterConfirm(service *services.NewsletterService) http.HandlerFunc {
	return func(writer http.ResponseWriter, request *http.Request) {
		if service == nil {
			helpers.WriteHttpErrorResponse(writer, models.NewHttpError(services.NewsletterUnavailable, http.StatusServiceUnavailable))
			return
		}
		var body NewsletterConfirmBody
		if err := decodeBody(writer, request, &body); err != nil {
			helpers.WriteHttpErrorResponse(writer, models.NewHttpError(services.NewsletterExpired, http.StatusGone))
			return
		}
		if httpErr := service.Confirm(request.Context(), body.Token, time.Now()); !models.IsHttpErrorEmpty(httpErr) {
			helpers.WriteHttpErrorResponse(writer, httpErr)
			return
		}
		writer.WriteHeader(http.StatusNoContent)
	}
}

// NewsletterFromEnv builds the service, or returns nil while its environment
// variables aren't set.
func NewsletterFromEnv() *services.NewsletterService {
	cfg := config.GetNewsletterConfig()
	if missing := cfg.Missing(); len(missing) > 0 {
		log.Printf("Email list is off, missing: %v", missing)
		return nil
	}
	client := services.NewNewsletterClient(cfg.APIKey, cfg.SegmentID, cfg.ProjectsTopicID)
	return services.NewNewsletterService(client, services.NewNewsletterLimiter(), cfg)
}
