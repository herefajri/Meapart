// Membangkitkan config.js dari .env
// Pakai:  node build-config.js
//
// Hasilnya config.js yang berisi window.CONFIG dan dipakai oleh script.js.
// config.js TIDAK di-commit (lihat .gitignore), .env juga tidak.

const fs = require("fs");
const path = require("path");

const root = __dirname;
const envPath = path.join(root, ".env");
const outPath = path.join(root, "config.js");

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

function angka(nilai, bawaan) {
  const n = Number(nilai);
  return Number.isFinite(n) && n > 0 ? n : bawaan;
}

if (!fs.existsSync(envPath)) {
  console.error("File .env tidak ditemukan.");
  console.error("Salin dulu:  copy .env.example .env");
  process.exit(1);
}

const env = bacaEnv(fs.readFileSync(envPath, "utf8"));

const wajib = ["FIREBASE_API_KEY", "FIREBASE_DB_URL"];
const kurang = wajib.filter(k => !env[k]);
if (kurang.length) {
  console.warn("PERINGATAN: nilai berikut masih kosong di .env: " + kurang.join(", "));
  console.warn("Dashboard akan menampilkan pesan error sampai nilainya diisi.");
}

const config = {
  API_KEY: env.FIREBASE_API_KEY || "",
  DB: (env.FIREBASE_DB_URL || "").replace(/\/+$/, ""),
  ADMIN_DOMAIN: env.ADMIN_DOMAIN || "@admin.local",
  REFRESH_MS: angka(env.REFRESH_MS, 10000),
  ONLINE_BATAS: angka(env.ONLINE_BATAS, 120),
};

const isi =
  "// File ini dibuat otomatis oleh build-config.js dari .env.\n" +
  "// JANGAN diedit manual dan JANGAN di-commit. Ubah nilainya di .env, lalu jalankan ulang:\n" +
  "//   node build-config.js\n" +
  "window.CONFIG = " + JSON.stringify(config, null, 2) + ";\n";

fs.writeFileSync(outPath, isi, "utf8");

console.log("config.js dibuat.");
console.log("  API key  : " + (config.API_KEY ? "terisi (" + config.API_KEY.length + " karakter)" : "KOSONG"));
console.log("  Database : " + (config.DB || "KOSONG"));
