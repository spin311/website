package services

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
)

const resendRootURL = "https://api.resend.com"

// ResendStatusError is a refused Resend call. It leaves out Resend's answer,
// which can name the subscriber, because errors end up in the platform's logs.
type ResendStatusError struct {
	Status int
	Path   string
}

func (e *ResendStatusError) Error() string {
	return fmt.Sprintf("resend answered %d to %s", e.Status, e.Path)
}

// NewsletterClient keeps the list in Resend: it mails the confirmation link and
// adds confirmed addresses to the segment the weekly email goes to.
type NewsletterClient struct {
	apiKey     string
	segmentID  string
	topicID    string
	baseURL    string
	httpClient *http.Client
}

func NewNewsletterClient(apiKey, segmentID, projectsTopicID string) *NewsletterClient {
	return &NewsletterClient{
		apiKey:     apiKey,
		segmentID:  segmentID,
		topicID:    projectsTopicID,
		baseURL:    resendRootURL,
		httpClient: &http.Client{Timeout: requestTimeout},
	}
}

type newsletterEmail struct {
	From    string   `json:"from"`
	To      []string `json:"to"`
	ReplyTo string   `json:"reply_to,omitempty"`
	Subject string   `json:"subject"`
	Text    string   `json:"text"`
}

// SendConfirmation mails one confirmation link.
func (c *NewsletterClient) SendConfirmation(ctx context.Context, email newsletterEmail) error {
	return c.call(ctx, http.MethodPost, "/emails", "/emails", email)
}

// Subscribe adds a confirmed address, or turns an address that once
// unsubscribed back on. Repeating it changes nothing.
func (c *NewsletterClient) Subscribe(ctx context.Context, choice NewsletterChoice) error {
	contact := "/contacts/" + url.PathEscape(choice.Email)
	subscription := "opt_out"
	if choice.Projects {
		subscription = "opt_in"
	}
	topics := []map[string]string{{"id": c.topicID, "subscription": subscription}}

	// The topic comes first: turning an old address back on must not bring back
	// project emails it didn't ask for this time
	err := c.call(ctx, http.MethodPatch, contact+"/topics", "/contacts/{email}/topics", topics)
	var refused *ResendStatusError
	if errors.As(err, &refused) && refused.Status == http.StatusNotFound {
		return c.call(ctx, http.MethodPost, "/contacts", "/contacts", map[string]any{
			"email":        choice.Email,
			"unsubscribed": false,
			"segments":     []map[string]string{{"id": c.segmentID}},
			"topics":       topics,
		})
	}
	if err != nil {
		return err
	}
	if err := c.call(ctx, http.MethodPatch, contact, "/contacts/{email}", map[string]any{"unsubscribed": false}); err != nil {
		return err
	}
	return c.call(ctx, http.MethodPost, contact+"/segments/"+url.PathEscape(c.segmentID), "/contacts/{email}/segments", nil)
}

// call sends one request. label names the path in errors without the address.
func (c *NewsletterClient) call(ctx context.Context, method, path, label string, body any) error {
	var payload io.Reader = http.NoBody
	if body != nil {
		encoded, err := json.Marshal(body)
		if err != nil {
			return fmt.Errorf("encoding %s: %w", label, err)
		}
		payload = bytes.NewReader(encoded)
	}
	request, err := http.NewRequestWithContext(ctx, method, c.baseURL+path, payload)
	if err != nil {
		return fmt.Errorf("building the request to %s failed", label)
	}
	request.Header.Set("Authorization", "Bearer "+c.apiKey)
	request.Header.Set("Content-Type", "application/json")

	response, err := c.httpClient.Do(request)
	if err != nil {
		// The error's text holds the URL, and with it the address
		return fmt.Errorf("calling resend at %s failed", label)
	}
	defer response.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(response.Body, maxErrorBodyBytes))
	if response.StatusCode < 200 || response.StatusCode >= 300 {
		return &ResendStatusError{Status: response.StatusCode, Path: label}
	}
	return nil
}
