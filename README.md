# LEVELSGO Frontend — Vercel

Paket ini hanya frontend statis: web user dan panel admin. Semua data,
saldo, hasil spin, inventory, klaim, top up, referral, foto upload, dan
pengaturan situs tetap berasal dari backend Node.js + SQLite di VPS.
Tidak ada database dan tidak boleh ada secret di paket ini.

Struktur sumber:

```text
index.html              web user
panel-source/index.html sumber panel admin (bukan alamat publik)
config.js               alamat API + jalur panel admin (publik!)
build.mjs               build Vercel: panel hanya keluar di jalur rahasia
vercel.json             build, output dist, header keamanan/cache
404.html                halaman tidak ditemukan
dist/                   hasil build (dibuat Vercel / npm run build)
```

Routing halaman memakai hash (`#/case/<id>`, `#/inventory`,
`#/referral`, dan menu admin `#/<menu>`), jadi refresh tetap di halaman
yang sama tanpa rewrite khusus di Vercel.

## 1. Siapkan backend VPS dulu

Backend harus bisa dibuka lewat subdomain API, contoh
`https://api.domainkamu.com`.

DNS di registrar/Cloudflare:

```text
A    api    IP-PUBLIK-VPS
```

Di VPS, backend jalan lokal di port 8080 dan Caddy memberi HTTPS:

```text
api.domainkamu.com {
    reverse_proxy 127.0.0.1:8080
}
```

Environment backend (systemd `Environment=` / `EnvironmentFile=`):

```ini
HOST=127.0.0.1
PORT=8080
FRONTEND_ORIGINS=https://domainkamu.com,https://www.domainkamu.com
```

`FRONTEND_ORIGINS` adalah allowlist CORS persis. Origin yang tidak
terdaftar tidak diberi izin membaca API dari browser. Kalau memakai
domain preview Vercel untuk tes, tambahkan origin preview itu sementara,
lalu hapus lagi. Jangan memakai `*` untuk produksi.

Tes dari luar VPS:

```bash
curl https://api.domainkamu.com/api/health
curl https://api.domainkamu.com/api/settings/public
```

Port 8080 jangan dibuka langsung ke internet; publik hanya lewat Caddy
HTTPS. Buat akun admin pertama dan atur nama situs/QR/RTP dari panel
sebelum alamat web disebar.

## 2. Atur alamat API dan jalur panel admin

Cara paling gampang: edit `config.js` sebelum deploy.

```js
window.LEVELSGO_API_BASE = "https://api.domainkamu.com";
window.LEVELSGO_ADMIN_PATH = "/panel-levelsgo-8x2k";
```

Ganti `/panel-levelsgo-8x2k` dengan jalur acak pilihanmu sendiri.
Panel admin hasil build hanya ada di jalur itu; `/admin` tidak dibuat
dan mengembalikan 404. Jalur rahasia mengurangi tebakan bot, tetapi
kunci utamanya tetap password admin kuat. API admin tetap wajib token
admin dan login admin dibatasi percobaannya di backend.

Alternatif tanpa edit file: di Vercel Project → Settings →
Environment Variables, isi:

```text
LEVELSGO_API_BASE=https://api.domainkamu.com
LEVELSGO_ADMIN_PATH=/panel-levelsgo-8x2k
```

Environment Variables menang atas `config.js` saat build. Sesudah
mengganti salah satunya, redeploy frontend.

**Peringatan:** `config.js` dan semua file frontend bisa dibaca siapa
pun. Jangan pernah menaruh password, token, API key, JWT secret, kunci
stok, password SMTP, atau kredensial lain di frontend Vercel. Secret
hanya tinggal di backend VPS.

## 3. Deploy ke Vercel

Pilih salah satu:

- Import folder ini sebagai project Vercel. Framework Preset: **Other**.
  Build Command dan Output Directory sudah dibaca dari `vercel.json`
  (`node build.mjs`, output `dist`).
- Atau upload/extract zip ini ke repo Git lalu import repo tersebut.
  Root Directory harus folder yang berisi `vercel.json` ini.

Tidak ada dependency npm yang perlu diinstall. Build hanya menyalin
HTML, membuat `dist/config.js`, dan menaruh panel admin di jalur rahasia.

Tes lokal sebelum deploy:

```bash
npm run build
# hasil: dist/index.html, dist/config.js, dist/<jalur-panel>/index.html
```

## 4. Pasang domain utama di Vercel

Di Vercel Project → Settings → Domains, tambahkan:

```text
domainkamu.com
www.domainkamu.com
```

Ikuti persis record DNS yang ditampilkan Vercel untuk domainmu
(biasanya A untuk domain utama dan CNAME untuk `www`). Jangan menebak
nilai DNS bila dashboard memberi nilai lain. Record `api` tetap A ke IP
VPS, terpisah dari record domain utama ke Vercel.

Contoh pembagian akhirnya:

```text
domainkamu.com       -> Vercel (web user)
www.domainkamu.com   -> Vercel (web user)
api.domainkamu.com   -> VPS + Caddy (backend API + uploads)
```

Kalau DNS memakai Cloudflare, record `api` sebaiknya DNS only supaya
Caddy bisa menerbitkan sertifikat HTTPS sendiri. Untuk domain utama,
ikuti petunjuk Vercel; bila memakai proxy Cloudflare, pastikan mode
SSL tidak menimbulkan redirect loop.

## 5. Urutan tes sesudah deploy

1. Buka `https://api.domainkamu.com/api/health` — harus menjawab JSON.
2. Buka `https://domainkamu.com` — nama/logo situs tampil tanpa kedip
   nama bawaan; kunjungan pertama memakai placeholder netral sesaat,
   sesudah itu cache pengaturan membuat refresh langsung benar.
3. Buka `https://domainkamu.com/<jalur-panel-rahasia>/` — login admin.
   Pastikan `https://domainkamu.com/admin` adalah 404.
4. Dari panel: cek nama situs, upload logo/foto case/QR/banner, lalu
   refresh web user. Foto harus dimuat dari domain API.
5. Daftar user tes, top up + upload bukti, admin klik
   **Selesai — Saldo Masuk**, spin, klaim, referral, dan WD.
6. Aktifkan Mode Maintenance sebentar: web user Vercel harus tertutup,
   panel admin tetap bisa masuk dan mematikannya.
7. Matikan maintenance, lalu buat Backup Data dari panel dan download
   salinannya ke luar VPS.

Kalau browser menampilkan error CORS, hampir selalu penyebabnya
`FRONTEND_ORIGINS` di backend belum memuat persis origin frontend
(termasuk `https://` dan tanpa path), atau backend belum restart
sesudah env diubah.

## Catatan alamat panel backend

Backend VPS juga masih bisa menyajikan panel cadangan di domain API
pada alamat yang diatur menu Pengaturan → Alamat Panel Admin. Itu
terpisah dari jalur panel Vercel di atas dan tidak ditampilkan ke web
user. Mengganti alamat di panel tidak memindahkan panel Vercel;
panel Vercel diganti lewat `LEVELSGO_ADMIN_PATH` + redeploy.
