// backend/middleware/rateLimit.go
package middleware

import (
	"arsip-digital/backend/config"
	"context"
	"fmt"
	"net/http"
	"strconv"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

type memoryLimiterItem struct {
	count     int
	resetTime time.Time
}

var (
	memStore = struct {
		sync.RWMutex
		items map[string]*memoryLimiterItem
	}{
		items: make(map[string]*memoryLimiterItem),
	}
)

func checkMemoryRateLimit(key string, limit int, window time.Duration) (allowed bool, retryAfter int) {
	memStore.Lock()
	defer memStore.Unlock()

	now := time.Now()
	item, exists := memStore.items[key]

	if !exists || now.After(item.resetTime) {
		memStore.items[key] = &memoryLimiterItem{
			count:     1,
			resetTime: now.Add(window),
		}
		return true, 0
	}

	if item.count >= limit {
		rem := int(item.resetTime.Sub(now).Seconds())
		if rem <= 0 {
			rem = 1
		}
		return false, rem
	}

	item.count++
	return true, 0
}

func checkRateLimit(key string, limit int, window time.Duration) (bool, int) {
	if config.RedisClient != nil {
		ctx, cancel := context.WithTimeout(context.Background(), 500*time.Millisecond)
		defer cancel()

		val, err := config.RedisClient.Incr(ctx, key).Result()
		if err == nil {
			if val == 1 {
				_ = config.RedisClient.Expire(ctx, key, window).Err()
			}
			if val > int64(limit) {
				ttl, _ := config.RedisClient.TTL(ctx, key).Result()
				secs := int(ttl.Seconds())
				if secs <= 0 {
					secs = int(window.Seconds())
				}
				return false, secs
			}
			return true, 0
		}
	}

	return checkMemoryRateLimit(key, limit, window)
}

// LoginRateLimit membatasi percobaan login maksimal 5x per menit per IP
func LoginRateLimit() gin.HandlerFunc {
	return func(c *gin.Context) {
		ip := c.ClientIP()
		if ip == "" {
			ip = "unknown"
		}
		key := "rate:login:" + ip

		allowed, retryAfter := checkRateLimit(key, 5, 1*time.Minute)
		if !allowed {
			c.Header("Retry-After", strconv.Itoa(retryAfter))
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
				"error": fmt.Sprintf("Terlalu banyak permintaan, coba lagi dalam %d detik", retryAfter),
			})
			return
		}

		c.Next()
	}
}

// GlobalRateLimit membatasi request API umum maksimal 60x per menit per user/IP
func GlobalRateLimit() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Abaikan OPTIONS (preflight)
		if c.Request.Method == http.MethodOptions {
			c.Next()
			return
		}

		// Identifikasi berdasarkan user jika ada, fallback ke IP
		ident := c.GetString("user_id")
		if ident == "" {
			ident = c.ClientIP()
		}
		if ident == "" {
			ident = "unknown"
		}
		key := "rate:global:" + ident

		allowed, retryAfter := checkRateLimit(key, 60, 1*time.Minute)
		if !allowed {
			c.Header("Retry-After", strconv.Itoa(retryAfter))
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
				"error": fmt.Sprintf("Terlalu banyak permintaan, coba lagi dalam %d detik", retryAfter),
			})
			return
		}

		c.Next()
	}
}
