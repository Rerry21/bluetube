package cache

import (
	"testing"
	"time"
)

func TestGetAndExpiry(t *testing.T) {
	c := New[string, int](50*time.Millisecond, 10)
	c.Set("a", 1)

	if value, ok := c.Get("a"); !ok || value != 1 {
		t.Fatalf("Get(a) = %d, %v; want 1, true", value, ok)
	}

	time.Sleep(80 * time.Millisecond)

	if _, ok := c.Get("a"); ok {
		t.Fatal("expected a to be expired")
	}
}

func TestEvictsWhenFull(t *testing.T) {
	c := New[string, int](time.Minute, 2)
	c.Set("a", 1)
	time.Sleep(time.Millisecond)
	c.Set("b", 2)
	c.Set("c", 3)

	if _, ok := c.Get("a"); ok {
		t.Error("expected oldest entry a to be evicted")
	}
	if _, ok := c.Get("c"); !ok {
		t.Error("expected newest entry c to exist")
	}
}
