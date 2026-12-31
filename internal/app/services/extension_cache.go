package services

import (
	"errors"
	"log"
	"sync"
	"time"
	"websiteApi/internal/repository/models"
)

const (
	extensionFreshFor   = 24 * time.Hour
	extensionRetryAfter = time.Hour
)

// ErrUnknownExtension means the ID isn't one of the site's own extensions.
var ErrUnknownExtension = errors.New("unknown extension")

type extensionEntry struct {
	mu     sync.Mutex
	stats  models.Extension
	nextAt time.Time
}

// ExtensionCache keeps the last numbers of each extension and pauses after a refusal:
// asking chrome-stats.com again on every visit keeps its rate limit used up.
type ExtensionCache struct {
	fetch   func(id string) (models.Extension, error)
	now     func() time.Time
	entries map[string]*extensionEntry
}

func NewExtensionCache(ids []string, fetch func(string) (models.Extension, error)) *ExtensionCache {
	entries := make(map[string]*extensionEntry, len(ids))
	for _, id := range ids {
		entries[id] = &extensionEntry{stats: models.Extension{ID: id}}
	}
	return &ExtensionCache{fetch: fetch, now: time.Now, entries: entries}
}

// Get returns the newest numbers it has. Until the first successful fetch only the ID is
// set, and the site then shows its built-in numbers.
func (c *ExtensionCache) Get(id string) (models.Extension, error) {
	entry, ok := c.entries[id]
	if !ok {
		return models.Extension{}, ErrUnknownExtension
	}
	entry.mu.Lock()
	defer entry.mu.Unlock()

	if c.now().Before(entry.nextAt) {
		return entry.stats, nil
	}
	stats, err := c.fetch(id)
	if err != nil {
		log.Printf("extension %s: keeping the last numbers: %v", id, err)
		entry.nextAt = c.now().Add(extensionRetryAfter)
		return entry.stats, nil
	}
	entry.stats = stats
	entry.nextAt = c.now().Add(extensionFreshFor)
	return entry.stats, nil
}
