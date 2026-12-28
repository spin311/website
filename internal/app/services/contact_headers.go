package services

import (
	"fmt"
	"net/mail"
	"regexp"
	"strings"
	"unicode"
)

const (
	contactFormName    = "Website contact form"
	contactFormPrefix  = "Form - "
	maxDisplayNameRune = 60
	maxLocalPart       = 64
	maxDomainLabel     = 63
)

// replyAddress is stricter than RFC 5322: Resend rejects the whole mail over a
// Reply-To it can't use, which would lose the visitor's message.
var replyAddress = regexp.MustCompile(`^[A-Za-z0-9_%+-]+(\.[A-Za-z0-9_%+-]+)*@([A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$`)

// contactFrom shows the visitor's name on the configured address. The prefix
// comes first because mail lists cut long names: nobody can pose as another sender.
func contactFrom(configured, visitor string) string {
	address := configured
	if parsed, err := mail.ParseAddress(configured); err == nil {
		address = parsed.Address
	}
	name := contactFormName
	if cleaned := displayName(visitor); cleaned != "" {
		name = contactFormPrefix + cleaned
	}
	return fmt.Sprintf("%s <%s>", name, address)
}

// contactReplyTo returns the visitor's address, or "" when the contact field
// holds anything else (it is free text).
func contactReplyTo(contact string) string {
	if !replyAddress.MatchString(contact) {
		return ""
	}
	local, domain, _ := strings.Cut(contact, "@")
	if len(local) > maxLocalPart {
		return ""
	}
	for _, label := range strings.Split(domain, ".") {
		if len(label) > maxDomainLabel {
			return ""
		}
	}
	return contact
}

// displayName keeps what needs no quoting in a From header.
func displayName(value string) string {
	cleaned := strings.Map(func(r rune) rune {
		if unicode.IsLetter(r) || unicode.IsMark(r) || unicode.IsDigit(r) || r == '-' || r == '\'' {
			return r
		}
		return ' '
	}, value)
	runes := []rune(strings.Join(strings.Fields(cleaned), " "))
	if len(runes) > maxDisplayNameRune {
		runes = runes[:maxDisplayNameRune]
	}
	return strings.TrimSpace(string(runes))
}
