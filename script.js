// ---------- Konfigurasi ----------
// Nilai diambil dari config.js (dibuat otomatis dari .env via `node build-config.js`)
const CFG = window.CONFIG || {};
const API_KEY = CFG.API_KEY || "";
const ADMIN_DOMAIN = CFG.ADMIN_DOMAIN || "@admin.local";  // akhiran email palsu; username + ini = email di Firebase Auth
const DB = CFG.DB || "";
const REFRESH_MS = Number(CFG.REFRESH_MS) || 10000;       // perbarui tampilan tiap 10 detik
const ONLINE_BATAS = Number(CFG.ONLINE_BATAS) || 120;     // detik; lebih lama dari ini dianggap offline

if (!API_KEY || !DB) {
  console.error("config.js kosong. Isi .env lalu jalankan: node build-config.js");
  const elErr = document.getElementById("err");
  if (elErr) elErr.textContent = "Konfigurasi belum lengkap: isi .env lalu jalankan \"node build-config.js\".";
}

const jalur = () => DB + "/data/" + document.getElementById("uji").value + ".json";
const namaUji = () => document.getElementById("uji").value;

const fmtWaktu = t => new Date(t * 1000).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });

// Skala keterangan: dari "Sangat gelap" sampai "Sangat terang".
// Ubah angka `batas` saja kalau mau menyesuaikan ambang (satuan lux, batas atas).
const SKALA_LUX = [
  { batas: 10,   label: "Sangat gelap" },
  { batas: 50,   label: "Gelap" },
  { batas: 100,  label: "Agak gelap" },
  { batas: 200,  label: "Redup" },
  { batas: 350,  label: "Sedang" },
  { batas: 500,  label: "Agak terang" },
  { batas: 1000, label: "Terang" },
  { batas: 2000, label: "Sangat terang" },
];

function keterangan(lux) {
  const skala = SKALA_LUX.find(s => lux < s.batas);
  return skala ? skala.label : "Sangat terang";   // di atas 2000 lux tetap "Sangat terang"
}

const chart = new Chart(document.getElementById("chart"), {
  type: "line",
  data: { labels: [], datasets: [{ label: "Lux", data: [], borderColor: "#f59e0b",
    backgroundColor: "rgba(245,158,11,.15)", fill: true, tension: .25, pointRadius: 1 }] },
  options: { responsive: true, maintainAspectRatio: false, animation: false,
    scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { beginAtZero: true, title: { display: true, text: "lux" } } },
    plugins: { legend: { display: false } } }
});

async function ambil(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("HTTP " + r.status + " (cek Rules Firebase)");
  const d = await r.json();
  return d ? Object.values(d).filter(x => x && x.t !== undefined).sort((a, b) => a.t - b.t) : [];
}

async function muat() {
  const err = document.getElementById("err");
  if (!namaUji()) {
    err.textContent = "Belum ada pengujian. (Admin: login, lalu klik \"+ Tambah\".)";
    document.getElementById("rows").innerHTML = "";
    chart.data.labels = []; chart.data.datasets[0].data = []; chart.update();
    return;
  }
  try {
    const q = "?orderBy=" + encodeURIComponent('"$key"') + "&limitToLast=200";
    const data = await ambil(jalur() + q);
    err.textContent = "";
    if (!data.length) {
      err.textContent = "Belum ada data untuk pengujian ini.";
      ["now", "avg", "max", "min"].forEach(id => document.getElementById(id).textContent = "--");
      document.getElementById("nowTime").textContent = "-";
      document.getElementById("rows").innerHTML = "";
      chart.data.labels = []; chart.data.datasets[0].data = []; chart.update();
      return;
    }

    const terakhir = data[data.length - 1];
    document.getElementById("now").textContent = terakhir.lux.toFixed(1) + " lx";
    document.getElementById("nowTime").textContent = fmtWaktu(terakhir.t);

    const nilai = data.map(d => d.lux);
    document.getElementById("avg").textContent = (nilai.reduce((a, b) => a + b, 0) / nilai.length).toFixed(1);
    document.getElementById("max").textContent = Math.max(...nilai).toFixed(1);
    document.getElementById("min").textContent = Math.min(...nilai).toFixed(1);

    chart.data.labels = data.map(d => new Date(d.t * 1000).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    chart.data.datasets[0].data = nilai;
    chart.update();

    document.getElementById("rows").innerHTML = data.slice().reverse().map(d =>
      `<tr><td>${fmtWaktu(d.t)}</td><td>${d.lux.toFixed(2)}</td><td>${keterangan(d.lux)}</td></tr>`).join("");
  } catch (e) {
    err.textContent = "Gagal memuat data: " + e.message;
  }
}

// ---------- Status koneksi ----------
function setChip(id, ok, teks) {
  const el = document.getElementById(id);
  el.textContent = teks;
  el.className = "badge " + (ok ? "on" : "off");
}

async function cekStatus() {
  setChip("stNet", navigator.onLine, "Internet: " + (navigator.onLine ? "Terhubung" : "Terputus"));
  const t0 = performance.now();
  try {
    const r = await fetch(DB + "/status.json");
    if (!r.ok) throw new Error("HTTP " + r.status);
    const s = await r.json();
    const ms = Math.round(performance.now() - t0);
    setChip("stFb", true, "Firebase: Terhubung (" + ms + " ms)");

    if (!s || !s.t) {
      setChip("stEsp", false, "ESP32: belum pernah mengirim data");
      return;
    }
    const umur = Math.round(Date.now() / 1000 - s.t);
    const online = umur < ONLINE_BATAS;
    let teks = "ESP32: " + (online ? "Online" : "Offline");
    teks += online ? " · kirim ke " + s.uji : " · data terakhir " + fmtWaktu(s.t);
    if (online && s.rssi) teks += " · sinyal " + s.rssi + " dBm";
    setChip("stEsp", online, teks);
  } catch (e) {
    setChip("stFb", false, "Firebase: Gagal terhubung");
    setChip("stEsp", false, "ESP32: tidak diketahui");
  }
}
window.addEventListener("online", cekStatus);
window.addEventListener("offline", cekStatus);

document.getElementById("btnCsv").addEventListener("click", async e => {
  const btn = e.currentTarget; btn.disabled = true; btn.textContent = "Menyiapkan...";
  try {
    const semua = await ambil(jalur());
    let csv = "\uFEFFwaktu_wib,epoch,lux,keterangan\n";
    for (const d of semua) csv += `"${fmtWaktu(d.t)}",${d.t},${d.lux},"${keterangan(d.lux)}"\n`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "intensitas_cahaya_" + namaUji() + ".csv";
    a.click();
  } catch (err) { alert("Gagal export: " + err.message); }
  btn.disabled = false; btn.textContent = "Export CSV";
});

document.getElementById("btnJpg").addEventListener("click", () => {
  const src = document.getElementById("chart");
  const c = document.createElement("canvas");
  c.width = src.width; c.height = src.height;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#ffffff";            // JPG tidak punya transparan, jadi latar diberi putih
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(src, 0, 0);
  const a = document.createElement("a");
  a.href = c.toDataURL("image/jpeg", 0.95);
  a.download = "grafik_intensitas_cahaya_" + namaUji() + ".jpg";
  a.click();
});

// ---------- Kelola daftar pengujian ----------
// Nama pengujian disimpan di /pengujian/{id}/nama, datanya di /data/{id}
const metaUrl = id => DB + "/pengujian" + (id ? "/" + id : "") + ".json";
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const urut = (a, b) => a.localeCompare(b, undefined, { numeric: true });
let daftar = {};

// ---------- Login admin (Firebase Authentication, lewat REST) ----------
let idToken = null, tokenTimer = null;

function setAdmin(on) {
  document.querySelectorAll(".admin-only").forEach(el => el.hidden = !on);
  document.getElementById("btnLogin").hidden = on;
  document.getElementById("btnLogout").hidden = !on;
}

function simpanSesi(d) {
  idToken = d.idToken || d.id_token;
  const rt = d.refreshToken || d.refresh_token;
  try { localStorage.setItem("rt", rt); } catch (e) {}
  const exp = parseInt(d.expiresIn || d.expires_in, 10) || 3600;
  clearTimeout(tokenTimer);
  tokenTimer = setTimeout(segarkanToken, Math.max(60, exp - 120) * 1000);
  setAdmin(true);
}

async function login(email, pass) {
  const r = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + API_KEY, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: pass, returnSecureToken: true })
  });
  const d = await r.json();
  if (!r.ok) {
    const kode = (d.error && d.error.message) || "";
    console.log("Login error:", kode);
    if (kode.includes("API_KEY")) throw new Error("API key salah atau belum diisi di .env");
    if (kode.includes("INVALID_LOGIN_CREDENTIALS") || kode.includes("EMAIL_NOT_FOUND") || kode.includes("INVALID_PASSWORD"))
      throw new Error("Username atau password salah");
    throw new Error("Gagal login: " + kode);
  }
  simpanSesi(d);
}

async function segarkanToken() {
  let rt = null;
  try { rt = localStorage.getItem("rt"); } catch (e) {}
  if (!rt) return keluar();
  try {
    const r = await fetch("https://securetoken.googleapis.com/v1/token?key=" + API_KEY, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(rt)
    });
    if (!r.ok) throw new Error();
    simpanSesi(await r.json());
  } catch (e) { keluar(); }
}

function keluar() {
  idToken = null; clearTimeout(tokenTimer);
  try { localStorage.removeItem("rt"); } catch (e) {}
  setAdmin(false);
}

async function tulis(url, method, body) {
  if (!idToken) throw new Error("Belum login sebagai admin");
  const r = await fetch(url + (url.includes("?") ? "&" : "?") + "auth=" + idToken, {
    method, body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!r.ok) throw new Error("HTTP " + r.status + (r.status === 401 ? " (bukan admin atau sesi habis)" : ""));
}

function tampilId() {
  const id = namaUji();
  document.getElementById("idInfo").innerHTML = id
    ? `Agar ESP32 mengirim ke pengujian ini, isi <code>NAMA_UJI = "${esc(id)}"</code> di main.py`
    : "";
}

async function muatDaftar(pilih) {
  const err = document.getElementById("err");
  try {
    const r = await fetch(metaUrl());
    if (!r.ok) throw new Error("HTTP " + r.status + " (cek Rules Firebase)");
    let d = await r.json();
    if (!d && idToken) {   // pertama kali dipakai: admin membuat 3 pengujian awal
      d = { uji1: { nama: "Pengujian 1" }, uji2: { nama: "Pengujian 2" }, uji3: { nama: "Pengujian 3" } };
      await tulis(metaUrl(), "PUT", d);
    }
    if (!d) d = {};
    daftar = d;
    const sel = document.getElementById("uji");
    const lama = pilih || sel.value;
    sel.innerHTML = Object.keys(d).sort(urut).map(id =>
      `<option value="${esc(id)}">${esc(d[id].nama)}</option>`).join("");
    if (d[lama]) sel.value = lama;
    tampilId();
  } catch (e) {
    err.textContent = "Gagal memuat daftar pengujian: " + e.message;
  }
}

document.getElementById("btnAdd").addEventListener("click", async () => {
  const nama = (prompt("Nama pengujian baru:") || "").trim();
  if (!nama) return;
  const angka = Object.keys(daftar).map(k => parseInt(k.replace("uji", ""), 10) || 0);
  const id = "uji" + (Math.max(0, ...angka) + 1);
  try {
    await tulis(metaUrl(id), "PUT", { nama });
    await muatDaftar(id);
    muat();
  } catch (e) { alert("Gagal menambah: " + e.message); }
});

document.getElementById("btnRen").addEventListener("click", async () => {
  const id = namaUji();
  if (!id) return;
  const baru = (prompt("Nama baru untuk pengujian ini:", daftar[id] ? daftar[id].nama : "") || "").trim();
  if (!baru) return;
  try {
    await tulis(DB + "/pengujian/" + id + "/nama.json", "PUT", baru);
    await muatDaftar(id);
  } catch (e) { alert("Gagal mengubah nama: " + e.message); }
});

document.getElementById("btnDel").addEventListener("click", async () => {
  const id = namaUji();
  if (!id) return;
  const nama = daftar[id] ? daftar[id].nama : id;
  if (!confirm(`Hapus "${nama}" beserta SEMUA datanya?\nData yang sudah dihapus tidak bisa dikembalikan.\n\nSaran: Export CSV dulu.`)) return;
  try {
    await tulis(DB + "/data/" + id + ".json", "DELETE");
    await tulis(metaUrl(id), "DELETE");
    await muatDaftar();
    muat();
  } catch (e) { alert("Gagal menghapus: " + e.message); }
});

document.getElementById("uji").addEventListener("change", () => { tampilId(); muat(); });

const dlg = document.getElementById("dlgLogin");
document.getElementById("btnLogin").addEventListener("click", () => {
  document.getElementById("loginErr").textContent = "";
  dlg.showModal();
});
document.getElementById("btnBatal").addEventListener("click", () => dlg.close());
document.getElementById("btnMasuk").addEventListener("click", async () => {
  const user = document.getElementById("inEmail").value.trim().toLowerCase().replace(/@.*$/, "").replace(/\s+/g, "");
  const pass = document.getElementById("inPass").value;
  try {
    if (!user) throw new Error("Username belum diisi");
    await login(user + ADMIN_DOMAIN, pass);
    document.getElementById("inPass").value = "";
    dlg.close();
    await muatDaftar();
    muat();
  } catch (e) { document.getElementById("loginErr").textContent = e.message; }
});
document.getElementById("inPass").addEventListener("keydown", e => {
  if (e.key === "Enter") document.getElementById("btnMasuk").click();
});
document.getElementById("cbLihat").addEventListener("change", e => {
  document.getElementById("inPass").type = e.target.checked ? "text" : "password";
});
dlg.addEventListener("close", () => {
  document.getElementById("cbLihat").checked = false;
  document.getElementById("inPass").type = "password";
});
document.getElementById("btnLogout").addEventListener("click", keluar);

// Pulihkan sesi admin (jika pernah login di perangkat ini), lalu muat data
(async () => { await segarkanToken(); await muatDaftar(); muat(); })();
cekStatus();
setInterval(muat, REFRESH_MS);
setInterval(cekStatus, REFRESH_MS);
