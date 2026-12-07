# Dashboard Intensitas Cahaya (BH1750)

Dashboard web untuk memantau intensitas cahaya dari sensor BH1750 yang dikirim ESP32 ke Firebase Realtime Database.

## Isi folder

| File | Fungsi |
|---|---|
| `index.html` | Struktur halaman |
| `style.css` | Tampilan |
| `script.js` | Logika: baca database, grafik, login admin, export CSV/JPG |
| `build-config.js` | Membuat `config.js` dari `.env` (lokal) atau Environment Variables (Vercel) |
| `vercel.json` | Pengaturan build & deploy di Vercel |

File `config.js` **dibuat otomatis** dan tidak disimpan di repo, karena berisi API key.

## Menjalankan di lokal

1. Buat file `.env` di folder ini, lalu isi nilainya:
   ```
   FIREBASE_API_KEY=...
   FIREBASE_DB_URL=https://...firebasedatabase.app
   ```
   (Variabel lain opsional; lihat daftar di bagian Vercel.)
2. Buat `config.js`:
   ```powershell
   node build-config.js
   ```
3. Buka `index.html` di browser (bisa langsung dari file, atau lewat server lokal).

Kalau nilai di `.env` berubah, jalankan ulang `node build-config.js`.

## Deploy ke Vercel

1. Push ke GitHub.
2. Vercel → **Add New** → **Project** → import repo ini.
3. Framework Preset: **Other**. Build Command dan Output Directory otomatis dibaca dari `vercel.json`.
4. Tambahkan **Environment Variables** (Production, Preview, Development):
   - `FIREBASE_API_KEY` (wajib)
   - `FIREBASE_DB_URL` (wajib)
   - `ADMIN_DOMAIN` (opsional, default `@admin.local`)
   - `REFRESH_MS` (opsional, default `10000`)
   - `ONLINE_BATAS` (opsional, default `120`)
5. **Deploy**. Setiap `git push` ke `main` akan otomatis deploy ulang.

Kalau Environment Variable diubah, jalankan **Redeploy** — nilainya hanya dibaca saat build.

## Keamanan

API key Firebase Web memang terlihat oleh pengunjung (memang begitu desainnya). Pengamanan sebenarnya ada di **Firebase Realtime Database Rules** dan Firebase Authentication, bukan di API key.
