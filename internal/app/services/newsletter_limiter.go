package services

import (
	"net/netip"
	"strings"
	"sync"
	"time"
)

const (
	// Resend's free plan sends 100 emails a day, and the contact form shares them.
	newsletterDailyLimit   = 80
	newsletterEmailLimit   = 3
	newsletterClientLimit  = 5
	newsletterEmailSpacing = 10 * time.Minute
)

// NewsletterLimit is what the limiter decided about one sign-up.
type NewsletterLimit int

const (
	NewsletterAllowed NewsletterLimit = iota
	// NewsletterRepeated means this address was mailed a moment ago or often enough today.
	NewsletterRepeated
	// NewsletterBlocked means the sender or the whole day is over its limit.
	NewsletterBlocked
)

// NewsletterLimiter stops the public form from being used to flood someone's
// inbox or to use up the day's emails. Its counts live in memory for one UTC
// day, so a restart resets them and no address is written anywhere.
type NewsletterLimiter struct {
	mu      sync.Mutex
	day     string
	total   int
	emails  map[string]int
	clients map[string]int
	last    map[string]time.Time
	// confirmed holds the addresses confirmed today, so a replayed link stops here
	confirmed map[string]bool
}

func NewNewsletterLimiter() *NewsletterLimiter {
	return &NewsletterLimiter{}
}

// Check counts the sign-up when it is allowed. An empty client is not limited
// on its own.
func (l *NewsletterLimiter) Check(email, client string, now time.Time) NewsletterLimit {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.startDay(now)
	email, client = inboxKey(email), clientKey(client)

	last, mailed := l.last[email]
	if l.emails[email] >= newsletterEmailLimit || (mailed && now.Sub(last) < newsletterEmailSpacing) {
		return NewsletterRepeated
	}
	if l.total >= newsletterDailyLimit || (client != "" && l.clients[client] >= newsletterClientLimit) {
		return NewsletterBlocked
	}
	l.total++
	l.emails[email]++
	l.last[email] = now
	if client != "" {
		l.clients[client]++
	}
	return NewsletterAllowed
}

// Undo forgets an address whose email could not be sent, so trying again isn't
// mistaken for a repeat. The day's and the client's counts stay.
func (l *NewsletterLimiter) Undo(email string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	email = inboxKey(email)
	if l.emails[email] > 0 {
		l.emails[email]--
	}
	delete(l.last, email)
}

// IsConfirmed reports whether the address was already confirmed today.
func (l *NewsletterLimiter) IsConfirmed(email string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.startDay(now)
	return l.confirmed[email]
}

func (l *NewsletterLimiter) MarkConfirmed(email string, now time.Time) {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.startDay(now)
	l.confirmed[email] = true
}

func (l *NewsletterLimiter) startDay(now time.Time) {
	day := now.UTC().Format(time.DateOnly)
	if day == l.day {
		return
	}
	l.day = day
	l.total = 0
	l.emails = map[string]int{}
	l.clients = map[string]int{}
	l.last = map[string]time.Time{}
	l.confirmed = map[string]bool{}
}

// inboxKey is the same for every spelling that reaches one inbox: a+x@b.c is
// a@b.c, and Gmail ignores dots.
func inboxKey(email string) string {
	local, domain, _ := strings.Cut(email, "@")
	local, _, _ = strings.Cut(local, "+")
	if domain == "googlemail.com" {
		domain = "gmail.com"
	}
	if domain == "gmail.com" {
		local = strings.ReplaceAll(local, ".", "")
	}
	return local + "@" + domain
}

// clientKey counts an IPv6 network as one client: a household gets a whole /64.
func clientKey(client string) string {
	address, err := netip.ParseAddr(client)
	if err != nil {
		return client
	}
	address = address.Unmap()
	if address.Is4() {
		return address.String()
	}
	network, err := address.WithZone("").Prefix(64)
	if err != nil {
		return client
	}
	return network.String()
}
