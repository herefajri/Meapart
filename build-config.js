// Membangkitkan config.js dari environment variable / .env
//
// Lokal:
//   node build-config.js
//   → membuat config.js di folder ini (dipakai index.html saat dibuka lokal)
//
// Untuk Vercel / build:
//   node build-config.js --out public
//   → membuat folder public/ berisi index.html, style.css, script.js, dan config.js
//
// Sumber nilai (prioritas):
//   1. Environment variable proses (mis. dari dashboard Vercel)
//   2. File .env di folder ini
//
// config.js TIDAK di-commit (lihat .gitignore).

const fs = require("fs");
const path = require("path");

const root = __dirname;

// ---------- Argumen --out <folder> ----------
const args = process.argv.slice(2);
let outDir = root;
const iOut = args.findIndex(a => a === "--out" || a === "-o");
if (iOut >= 0) {
  const nilai = args[iOut + 1];
  if (!nilai) {
    console.error("Argumen --out butuh nama folder, contoh: node build-config.js --out public");
    process.exit(1);
  }
  outDir = path.resolve(root, nilai);
}

// ---------- Baca .env ----------
function bacaEnv(teks) {
  const hasil = {};
  for (const barisAsli of teks.split(/\r?\n/)) {
    const baris = barisAsli.trim();
    if (!baris || baris.startsWith("#")) continue;

    const cocok = baris.match(/^(?:export\s+)?([A-Za-z_][\w]*)\s*=\s*(.*)$/);
    if (!cocok) continue;

    const kunci = cocok[1];
    let nilai = cocok[2].trim();

    // Buang tanda kutip pembungkus, atau komentar di belakang nilai
    if ((nilai.startsWith('"') && nilai.endsWith('"')) || (nilai.startsWith("'") && nilai.endsWith("'"))) {
      nilai = nilai.slice(1, -1);
    } else {
      nilai = nilai.replace(/\s+#.*$/, "").trim();
    }

    hasil[kunci] = nilai;
  }
  return hasil;
}

const KUNCI = ["FIREBASE_API_KEY", "FIREBASE_DB_URL", "ADMIN_DOMAIN", "REFRESH_MS", "ONLINE_BATAS"];

const env = {};
const envPath = path.join(root, ".env");
if (fs.existsSync(envPath)) {
  Object.assign(env, bacaEnv(fs.readFileSync(envPath, "utf8")));
}

// Environment variable proses menimpa isi .env (ini yang dipakai di Vercel)
for (const kunci of KUNCI) {
  if (process.env[kunci]) env[kunci] = process.env[kunci];
}

if (!fs.existsSync(envPath) && !process.env.FIREBASE_API_KEY && !process.env.FIREBASE_DB_URL) {
  console.error("Tidak ada sumber konfigurasi.");
  console.error("Lokal  : salin .env.example menjadi .env lalu isi nilainya.");
  console.error("Vercel : isi Environment Variables di dashboard project.");
  process.exit(1);
}

function angka(nilai, bawaan) {
  const n = Number(nilai);
  return Number.isFinite(n) && n > 0 ? n : bawaan;
}

const config = {
  API_KEY: env.FIREBASE_API_KEY || "",
  DB: (env.FIREBASE_DB_URL || "").replace(/\/+$/, ""),
  ADMIN_DOMAIN: env.ADMIN_DOMAIN || "@admin.local",
  REFRESH_MS: angka(env.REFRESH_MS, 10000),
  ONLINE_BATAS: angka(env.ONLINE_BATAS, 120),
};

if (!config.API_KEY || !config.DB) {
  const kosong = [];
  if (!config.API_KEY) kosong.push("FIREBASE_API_KEY");
  if (!config.DB) kosong.push("FIREBASE_DB_URL");
  console.warn("PERINGATAN: nilai berikut masih kosong: " + kosong.join(", "));
  console.warn("Dashboard akan menampilkan pesan error sampai nilainya diisi.");
}

const isi =
  "// File ini dibuat otomatis oleh build-config.js.\n" +
  "// JANGAN diedit manual dan JANGAN di-commit. Ubah nilainya di .env / Environment Variables,\n" +
  "// lalu jalankan ulang:  node build-config.js\n" +
  "window.CONFIG = " + JSON.stringify(config, null, 2) + ";\n";

// ---------- Tulis hasil ----------
fs.mkdirSync(outDir, { recursive: true });

if (outDir !== root) {
  // Mode build: salin juga file statis ke folder keluaran
  for (const nama of ["index.html", "style.css", "script.js"]) {
    const sumber = path.join(root, nama);
    if (!fs.existsSync(sumber)) {
      console.error("File tidak ditemukan: " + nama);
      process.exit(1);
    }
    fs.copyFileSync(sumber, path.join(outDir, nama));
  }
}

fs.writeFileSync(path.join(outDir, "config.js"), isi, "utf8");

const relatif = path.relative(root, outDir) || ".";
console.log("config.js dibuat di: " + relatif);
console.log("  API key  : " + (config.API_KEY ? "terisi (" + config.API_KEY.length + " karakter)" : "KOSONG"));
console.log("  Database : " + (config.DB || "KOSONG"));
if (outDir !== root) {
  console.log("  File statis disalin ke: " + relatif + "/");
}
