package models

// NewsletterConfig holds the settings of the weekly free games email.
type NewsletterConfig struct {
	// APIKey is a Resend key with full access: a sending key can't add contacts.
	APIKey    string
	SegmentID string
	// ProjectsTopicID is the Resend topic of the emails about new projects.
	ProjectsTopicID string
	From            string
	ReplyTo         string
	Secret          string
	ConfirmURL      string
}

// minSecretLength keeps a short, guessable secret from signing confirmation links.
const minSecretLength = 32

// Missing lists the environment variables that are still needed. The email list
// stays off until there are none, and the rest of the API runs without it.
func (c NewsletterConfig) Missing() []string {
	var missing []string
	if c.APIKey == "" {
		missing = append(missing, "NEWSLETTER_RESEND_KEY")
	}
	if c.SegmentID == "" {
		missing = append(missing, "NEWSLETTER_SEGMENT_ID")
	}
	if c.ProjectsTopicID == "" {
		missing = append(missing, "NEWSLETTER_PROJECTS_TOPIC_ID")
	}
	if c.From == "" {
		missing = append(missing, "NEWSLETTER_FROM")
	}
	// Readers see it, so it never falls back to the contact form's inbox
	if c.ReplyTo == "" {
		missing = append(missing, "NEWSLETTER_REPLY_TO")
	}
	if len(c.Secret) < minSecretLength {
		missing = append(missing, "NEWSLETTER_SECRET")
	}
	return missing
}
