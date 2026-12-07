# Meapart — Dashboard Intensitas Cahaya (BH1750)

Dashboard web statis untuk memantau intensitas cahaya dari sensor BH1750 yang dikirim ESP32 ke Firebase Realtime Database.

Seluruh aplikasi ada di **satu file**: `index.html` (HTML + CSS + JavaScript inline).

## Isi repo

| File | Fungsi |
|---|---|
| `index.html` | Aplikasi lengkap |
| `vercel.json` | Pengaturan URL di Vercel (opsional) |

## Menjalankan

Buka `index.html` langsung di browser, atau lewat Live Server / server statis apa pun.

## Konfigurasi

Ada di bagian atas blok `<script>` dalam `index.html`:

```js
const API_KEY = "....";                       // Firebase Web API Key
const DB = "https://....firebasedatabase.app"; // Realtime Database URL
const ADMIN_DOMAIN = "@admin.local";           // akhiran email login admin
const REFRESH_MS = 10000;                      // interval refresh tampilan
const ONLINE_BATAS = 120;                      // detik sebelum ESP32 dianggap offline
```

## Deploy ke Vercel

1. Push ke GitHub.
2. Vercel → **Add New** → **Project** → import repo.
3. Framework Preset: **Other**, tanpa Build Command, Output Directory biarkan default.
4. **Deploy**.

Setiap `git push` ke `main` otomatis deploy ulang.

## Keterangan intensitas

| Lux | Keterangan |
|---:|---|
| < 10 | Sangat gelap |
| 10 – 49 | Gelap |
| 50 – 99 | Agak gelap |
| 100 – 199 | Redup |
| 200 – 349 | Sedang |
| 350 – 499 | Agak terang |
| 500 – 999 | Terang |
| ≥ 1000 | Sangat terang |

Skalanya bisa diubah pada konstanta `SKALA_LUX` di `index.html`.

## Keamanan

API key Firebase Web memang terlihat oleh pengunjung. Pengamanan sebenarnya ada di **Realtime Database Rules** dan Firebase Authentication.
