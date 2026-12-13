package cache

import (
	"sync"
	"time"
)

type entry[V any] struct {
	value   V
	expires time.Time
}

type Cache[K comparable, V any] struct {
	mu       sync.Mutex
	ttl      time.Duration
	maxItems int
	items    map[K]entry[V]
}

func New[K comparable, V any](ttl time.Duration, maxItems int) *Cache[K, V] {
	return &Cache[K, V]{
		ttl:      ttl,
		maxItems: maxItems,
		items:    make(map[K]entry[V]),
	}
}

func (c *Cache[K, V]) Get(key K) (V, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()

	item, ok := c.items[key]
	if !ok || time.Now().After(item.expires) {
		delete(c.items, key)
		var zero V
		return zero, false
	}
	return item.value, true
}

func (c *Cache[K, V]) Set(key K, value V) {
	c.mu.Lock()
	defer c.mu.Unlock()

	if _, exists := c.items[key]; !exists && len(c.items) >= c.maxItems {
		c.evictLocked()
	}
	c.items[key] = entry[V]{value: value, expires: time.Now().Add(c.ttl)}
}

func (c *Cache[K, V]) evictLocked() {
	now := time.Now()
	var oldestKey K
	var oldest time.Time
	found := false

	for key, item := range c.items {
		if now.After(item.expires) {
			delete(c.items, key)
			continue
		}
		if !found || item.expires.Before(oldest) {
			oldestKey, oldest, found = key, item.expires, true
		}
	}

	if found && len(c.items) >= c.maxItems {
		delete(c.items, oldestKey)
	}
}

func (c *Cache[K, V]) Delete(key K) {
	c.mu.Lock()
	defer c.mu.Unlock()
	delete(c.items, key)
}
