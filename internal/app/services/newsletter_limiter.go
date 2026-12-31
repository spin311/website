package services

import (
	"maps"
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
	// NewsletterBlocked means the sender or the whole day is over its limit, or the
	// address changed its choice too often today.
	NewsletterBlocked
)

// NewsletterLimiter stops the public form from being used to flood someone's
// inbox or to use up the day's emails. Its counts live in memory for one UTC
// day, and a confirmed address for as long as its link works. A restart resets
// them and no address is written anywhere.
type NewsletterLimiter struct {
	mu      sync.Mutex
	day     string
	total   int
	emails  map[string]int
	clients map[string]int
	last    map[string]mailedSignUp
	// confirmed holds the expiry of each address's newest confirmed link. A
	// replayed or older link stops here, also after midnight.
	confirmed map[string]time.Time
}

type mailedSignUp struct {
	at       time.Time
	projects bool
}

func NewNewsletterLimiter() *NewsletterLimiter {
	return &NewsletterLimiter{confirmed: map[string]time.Time{}}
}

// Check counts the sign-up when it is allowed. An empty client is not limited
// on its own.
func (l *NewsletterLimiter) Check(choice NewsletterChoice, client string, now time.Time) NewsletterLimit {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.startDay(now)
	email, client := inboxKey(choice.Email), clientKey(client)

	last, mailed := l.last[email]
	isSameChoice := mailed && last.projects == choice.Projects
	isMailedOut := l.emails[email] >= newsletterEmailLimit
	if isSameChoice && (isMailedOut || now.Sub(last.at) < newsletterEmailSpacing) {
		return NewsletterRepeated
	}
	// A new choice that can't be mailed today must not look accepted
	if isMailedOut || l.total >= newsletterDailyLimit || (client != "" && l.clients[client] >= newsletterClientLimit) {
		return NewsletterBlocked
	}
	l.total++
	l.emails[email]++
	l.last[email] = mailedSignUp{at: now, projects: choice.Projects}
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

// IsConfirmed reports whether this link, or a newer one for the address, was
// already confirmed.
func (l *NewsletterLimiter) IsConfirmed(email string, expires, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.startDay(now)
	newest, ok := l.confirmed[email]
	return ok && !expires.After(newest)
}

func (l *NewsletterLimiter) MarkConfirmed(email string, expires time.Time) {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.confirmed[email] = expires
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
	l.last = map[string]mailedSignUp{}
	// An expired link is refused anyway
	maps.DeleteFunc(l.confirmed, func(_ string, expires time.Time) bool { return expires.Before(now) })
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
