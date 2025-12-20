// FILE: config/redis.go
package config

import (
	"context"
	"log"
	"strconv"

	"github.com/go-redis/redis/v8"
)

var (
	RedisClient *redis.Client
	ctx         = context.Background()
)

// Fungsi ini membaca konfigurasi dari environment variables yang dikelola oleh env.go.
func ConnectRedisClient() {
	// 1. Ambil Alamat Redis (Host:Port)
	// Jika tidak ada di .env, gunakan default localhost standard
	redisAddr := GetEnv("REDIS_ADDR", "localhost:6379")

	// 2. Ambil Password Redis
	// Kosongkan jika tidak menggunakan password
	redisPassword := GetEnv("REDIS_PASSWORD", "")

	// 3. Ambil Index Database (0-15)
	// Karena .env mengembalikan string, kita perlu mengubahnya menjadi integer
	redisDBStr := GetEnv("REDIS_DB", "0")
	redisDB, err := strconv.Atoi(redisDBStr)
	if err != nil {
		log.Printf("WARNING: Konfigurasi REDIS_DB tidak valid (%s). Menggunakan default: 0.", redisDBStr)
		redisDB = 0
	}

	// 4. Ambil Ukuran Pool Koneksi (Connection Pool Size)
	// Ini menentukan berapa banyak koneksi yang dijaga tetap terbuka. Default: 10
	redisPoolSizeStr := GetEnv("REDIS_POOL_SIZE", "10")
	redisPoolSize, err := strconv.Atoi(redisPoolSizeStr)
	if err != nil {
		log.Printf("WARNING: Konfigurasi REDIS_POOL_SIZE tidak valid (%s). Menggunakan default: 10.", redisPoolSizeStr)
		redisPoolSize = 10
	}

	// 5. Inisialisasi Klien Redis dengan opsi yang sudah dikumpulkan
	RedisClient = redis.NewClient(&redis.Options{
		Addr:     redisAddr,
		Password: redisPassword,
		DB:       redisDB,
		PoolSize: redisPoolSize,
	})

	// 6. Tes Koneksi (Ping)
	// Memastikan aplikasi benar-benar bisa "berjabat tangan" dengan server Redis
	pong, err := RedisClient.Ping(ctx).Result()
	if err != nil {
		// Gunakan Fatalf karena jika Redis (cache) mati, aplikasi mungkin tidak berjalan optimal
		// atau ubah ke Printf jika Redis hanya opsional
		log.Fatalf("GAGAL: Tidak dapat terhubung ke Redis di %s. Error: %v", redisAddr, err)
	}

	log.Printf("SUKSES: Terhubung ke Redis di %s (DB: %d, Pool: %d). Respon: %s", redisAddr, redisDB, redisPoolSize, pong)
}
