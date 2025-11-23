// config/redis.go
package config

import (
	"context"
	"log"
	"os"

	"github.com/go-redis/redis/v8" // Import Redis
)

var (
	// Tambahkan klien Redis
	RedisClient *redis.Client
	ctx         = context.Background() // Context untuk operasi Redis
)

func ConnectDatabase() {
	// ... (kode koneksi database GORM yang sudah ada)
}

// ConnectRedisClient menginisialisasi koneksi Redis
func ConnectRedisClient() {
	redisAddr := os.Getenv("REDIS_ADDR")
	if redisAddr == "" {
		redisAddr = "localhost:6379" // Default jika tidak diset
	}

	RedisClient = redis.NewClient(&redis.Options{
		Addr:     redisAddr,
		Password: "", // No password set
		DB:       0,  // Default DB
		PoolSize: 10, // Ukuran pool koneksi
	})

	pong, err := RedisClient.Ping(ctx).Result()
	if err != nil {
		log.Fatalf("Could not connect to Redis: %v", err)
	}
	log.Printf("Connected to Redis: %s", pong)
}

// Pastikan untuk memanggil ini di main.go
