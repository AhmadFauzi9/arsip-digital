---
sidebar_position: 5
title: Redis Connection
sidebar_label: redis.go
---

# 🚀 Koneksi Redis (Caching)

<Highlight color="#1a846dff">**File Path:** `backend/config/redis.go`</Highlight>

Jika MySQL adalah "Gudang Arsip Besar" yang menyimpan data selamanya namun butuh waktu untuk mencarinya, maka **Redis** adalah "Meja Kerja" atau "Ingatan Jangka Pendek" (RAM) yang super cepat.

Dalam arsitektur Arsip Digital ini, Redis memegang peran vital untuk performa:

1.  **Job Queue (Antrean Kerja):** Saat user mengupload 1000 ijazah sekaligus, kita tidak memprosesnya langsung di detik itu juga (yang akan membuat server _hang_). Kita menaruh tiketnya di Redis, lalu "Pekerja Latar Belakang" (Worker) akan mengambilnya satu per satu.
2.  **Caching:** Menyimpan data yang sering diakses agar tidak perlu bolak-balik bertanya ke database utama.

## 1. Variabel Global & Context

Berbeda dengan koneksi database biasa, komunikasi dengan Redis di Golang modern sangat bergantung pada **Context**.

Context ibarat "Stopwatch Otomatis". Setiap kali kita menyuruh Redis melakukan sesuatu (simpan/ambil), kita menyertakan stopwatch ini. Jika operasi macet atau terlalu lama, context akan memutusnya agar aplikasi tidak menunggu selamanya.

```go
package config

import (
	"context"
	"log"
	"strconv"

	"[github.com/go-redis/redis/v8](https://github.com/go-redis/redis/v8)"
)

var (
	// Pointer ke klien Redis agar bisa "dipinjam" oleh Controller/Worker lain
	RedisClient *redis.Client

	// Context latar belakang (Background) yang hidup selama aplikasi menyala
	ctx = context.Background()
)
```

---

## 2. Persiapan Konfigurasi (Parsing Tipe Data)

Bagian ini bertugas membaca bahan baku konfigurasi yang telah kita definisikan di file `.env`, yaitu: `REDIS_ADDR`, `REDIS_PASSWORD`, `REDIS_DB`, dan `REDIS_POOL_SIZE`.

:::info Referensi Konfigurasi
Jika Anda ingin mengetahui detail fungsi setiap variabel tersebut atau cara mengisinya, silakan pelajari kembali modul **[Environment Setup - Konfigurasi Redis](../../env#2-konfigurasi-redis-caching)**.
:::

Tantangan Teknis: Perbedaan Tipe Data\
Meskipun kita berhasil mengambil nilai dari `.env`, masalahnya adalah:

- Di file `.env`, semua nilai dianggap sebagai String (Teks).
- Di konfigurasi library Redis, `DB` (index database) dan `PoolSize` wajib berupa Integer (Angka).

Oleh karena itu, kita tidak bisa langsung memasukkannya. Kita perlu melakukan konversi manual menggunakan fungsi `strconv.Atoi` (String to Ascii/Integer).

```go
func ConnectRedisClient() {
	// 1. Ambil Alamat & Password
	redisAddr := GetEnv("REDIS_ADDR", "localhost:6379")
	redisPassword := GetEnv("REDIS_PASSWORD", "")

	// 2. Konversi Database Index (String -> Int)
	// Redis punya 16 laci penyimpanan (0-15). Default: 0.
	redisDBStr := GetEnv("REDIS_DB", "0")
	redisDB, err := strconv.Atoi(redisDBStr)
	if err != nil {
		log.Printf("WARNING: Konfigurasi REDIS_DB tidak valid (%s). Menggunakan default: 0.", redisDBStr)
		redisDB = 0
	}

	// 3. Konversi Pool Size (String -> Int)
	// Pool Size = Berapa banyak kabel telepon yang kita pasang ke Redis sekaligus.
	// Semakin besar pool, semakin banyak request paralel yang bisa ditangani.
	redisPoolSizeStr := GetEnv("REDIS_POOL_SIZE", "10")
	redisPoolSize, err := strconv.Atoi(redisPoolSizeStr)
	if err != nil {
		log.Printf("WARNING: Konfigurasi REDIS_POOL_SIZE tidak valid (%s). Menggunakan default: 10.", redisPoolSizeStr)
		redisPoolSize = 10
	}
```

:::tip Konsistensi Helper
Kita tetap menggunakan fungsi helper `GetEnv` (dari modul `backend/config/env.go`) untuk menjaga konsistensi cara pengambilan variabel lingkungan.
:::

---

## 3. Inisialisasi & Tes Koneksi (Ping)

Setelah semua bahan siap, kita merakit objek klien dan melakukan tes koneksi nyata (Ping).

Kita menggunakan `log.Fatalf` (Fatal Error) di sini.

- **Logika:** "Jika Redis mati, matikan aplikasi server sekarang juga."
- **Alasan:** Karena fitur Upload Batch sangat bergantung pada antrean Redis. Jika kita membiarkan aplikasi jalan tanpa Redis, user akan mengira upload berhasil padahal data antrean hilang entah ke mana.

```go
// Inisialisasi Client
	RedisClient = redis.NewClient(&redis.Options{
		Addr:     redisAddr,
		Password: redisPassword,
		DB:       redisDB,
		PoolSize: redisPoolSize, // Menggunakan ukuran pool yang sudah dikonversi
	})

	// Tes Koneksi (Ping)
	pong, err := RedisClient.Ping(ctx).Result()
	if err != nil {
		// STOP PROGRAM jika gagal connect.
		log.Fatalf("GAGAL: Tidak dapat terhubung ke Redis di %s. Error: %v", redisAddr, err)
	}

	// Sukses
	log.Printf("SUKSES: Terhubung ke Redis di %s (DB: %d, Pool: %d). Respon: %s", redisAddr, redisDB, redisPoolSize, pong)
}
```

---

## 📝 Full Code Reference

Salin kode lengkap di bawah ini ke file `backend/config/redis.go`.

```go title="backend/config/redis.go"
package config

import (
	"context"
	"log"
	"strconv"

	"[github.com/go-redis/redis/v8](https://github.com/go-redis/redis/v8)"
)

var (
	RedisClient *redis.Client
	ctx         = context.Background()
)

func ConnectRedisClient() {
	// 1. Ambil Alamat Redis
	// Menggunakan GetEnv agar konsisten. Default: localhost:6379
	redisAddr := GetEnv("REDIS_ADDR", "localhost:6379")

	// 2. Ambil Password Redis
	// Default kosong ("") jika tidak diset di .env
	redisPassword := GetEnv("REDIS_PASSWORD", "")

	// 3. Ambil Database Index (Angka 0-15)
	// Karena GetEnv mengembalikan string, kita harus ubah ke Integer
	redisDBStr := GetEnv("REDIS_DB", "0")
	redisDB, err := strconv.Atoi(redisDBStr)
	if err != nil {
		log.Printf("WARNING: REDIS_DB di .env tidak valid (%s), menggunakan default 0.", redisDBStr)
		redisDB = 0
	}

	// Inisialisasi koneksi
	RedisClient = redis.NewClient(&redis.Options{
		Addr:     redisAddr,
		Password: redisPassword,
		DB:       redisDB,
		PoolSize: 10,
	})

	// Tes koneksi (Ping)
	pong, err := RedisClient.Ping(ctx).Result()
	if err != nil {
		// Gunakan log.Fatalf agar aplikasi berhenti jika Redis vital
		log.Fatalf("Could not connect to Redis at %s: %v", redisAddr, err)
	}

	log.Printf("Connected to Redis at %s (DB: %d): %s", redisAddr, redisDB, pong)
}
```

---
