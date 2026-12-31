package services

import (
	"errors"
	"sync"
	"testing"
	"time"
	"websiteApi/internal/repository/models"
)

type fakeSource struct {
	calls int
	users int
	err   error
}

func (f *fakeSource) fetch(id string) (models.Extension, error) {
	f.calls++
	return models.Extension{ID: id, UserCount: f.users}, f.err
}

func newTestCache(source *fakeSource) (*ExtensionCache, *time.Time) {
	now := time.Date(2026, 12, 31, 12, 0, 0, 0, time.UTC)
	cache := NewExtensionCache([]string{"a"}, source.fetch)
	cache.now = func() time.Time { return now }
	return cache, &now
}

func users(t *testing.T, cache *ExtensionCache) int {
	t.Helper()
	stats, err := cache.Get("a")
	if err != nil {
		t.Fatalf("Get returned an error: %v", err)
	}
	return stats.UserCount
}

func TestAsksTheSourceOnceWhileFresh(t *testing.T) {
	source := &fakeSource{users: 100}
	cache, now := newTestCache(source)
	var wg sync.WaitGroup
	for range 20 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, _ = cache.Get("a")
		}()
	}
	wg.Wait()
	*now = now.Add(extensionFreshFor - time.Second)
	if got := users(t, cache); got != 100 || source.calls != 1 {
		t.Fatalf("got %d users after %d calls, want 100 after 1", got, source.calls)
	}
}

func TestRefreshesWhenOld(t *testing.T) {
	source := &fakeSource{users: 100}
	cache, now := newTestCache(source)
	users(t, cache)
	source.users = 200
	*now = now.Add(extensionFreshFor)
	if got := users(t, cache); got != 200 {
		t.Fatalf("got %d users, want 200", got)
	}
}

func TestKeepsLastNumbersWhenRefused(t *testing.T) {
	source := &fakeSource{users: 100}
	cache, now := newTestCache(source)
	users(t, cache)
	source.users, source.err = 0, errors.New("status 429")
	*now = now.Add(extensionFreshFor)
	if got := users(t, cache); got != 100 {
		t.Fatalf("got %d users, want the last 100", got)
	}
	users(t, cache)
	if source.calls != 2 {
		t.Fatalf("got %d calls, want 2: no retry before the pause ends", source.calls)
	}
}

func TestRecoversAfterFailedStart(t *testing.T) {
	source := &fakeSource{err: errors.New("status 429")}
	cache, now := newTestCache(source)
	if got := users(t, cache); got != 0 {
		t.Fatalf("got %d users, want none", got)
	}
	source.users, source.err = 100, nil
	*now = now.Add(extensionRetryAfter)
	if got := users(t, cache); got != 100 {
		t.Fatalf("got %d users, want 100", got)
	}
}

func TestRejectsOtherExtensions(t *testing.T) {
	source := &fakeSource{}
	cache, _ := newTestCache(source)
	if _, err := cache.Get("other"); !errors.Is(err, ErrUnknownExtension) || source.calls != 0 {
		t.Fatalf("got err %v after %d calls, want ErrUnknownExtension after 0", err, source.calls)
	}
}
