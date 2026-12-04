# deploy-web-claude — patch tema gelap + blob UI (AMC Order)

File di folder ini:
- `amc-theme.css` — toggle switch animasi (matahari <-> bulan), efek blob pada tombol, dan seluruh style dark mode.
- `amc-theme.js` — logika toggle (disimpan di localStorage `amc_order_theme`) dan efek blob (cahaya mengikuti kursor, morph saat hover, jelly saat klik).
- `apply-theme-patch.py` — menyisipkan 3 baris ke `index.html` (membuat cadangan `index.html.bak`).

## Cara pasang
1. Taruh `amc-theme.css` dan `amc-theme.js` sejajar dengan `index.html` di folder deploy-web.
2. Jalankan `python3 apply-theme-patch.py` di folder itu. Atau tambahkan manual:
   - sebelum `</head>`:
     `<script>try{if(localStorage.getItem('amc_order_theme')==='dark')document.documentElement.setAttribute('data-theme','dark')}catch(e){}</script>`
     `<link rel="stylesheet" href="./amc-theme.css">`
   - sebelum `</body>`:
     `<script src="./amc-theme.js" defer></script>`
3. Deploy seperti biasa. Toggle muncul otomatis di header mobile dan bar atas dashboard desktop.

Catatan: gerakan menghormati `prefers-reduced-motion`. Warna dark dihasilkan dari CSS asli halaman, jadi komponen yang dibuat lewat inline style atau JS bisa masih terang dan perlu dicek.

---

## Deploy Cloudflare Pages via GitHub (`lexyth-kun/amc-order`)

Project statis ini siap dihubungkan langsung ke **Cloudflare Pages** dengan auto-deploy setiap ada commit baru di branch `main`:

- **Framework preset:** `None`
- **Build command:** *(kosongkan)*
- **Build output directory:** `/` *(root repo)*
- **Domain produksi:** `order.amc.web.id`

### Catatan Firebase (RTDB, Auth, Storage)
- Semua data pesanan, akun pengguna, saldo, dan konfigurasi tersimpan di **Firebase** (`amcreative-283ad`), bukan di Cloudflare Pages — sehingga re-deploy atau pindah project Cloudflare Pages ke GitHub tidak menghapus data apa pun.
- Pastikan `order.amc.web.id` (dan domain `*.pages.dev` jika ingin tes login di preview) terdaftar di **Firebase Console → Authentication → Settings → Authorized domains**.

### Fitur Transaksi Terbaru Live
- Setiap pesanan baru (QRIS, Saldo AMC, Voucher Gratis, Flash Sale, Aplikasi, Top Up Game, Buzzer) otomatis dipublikasikan secara non-PII ke `service_overrides/__latest_transactions` di Firebase RTDB dan langsung tampil real-time di urutan pertama section **Transaksi Terbaru** tanpa perlu refresh halaman.
- Saat belum ada order asli yang masuk, sistem otomatis memunculkan simulasi transaksi baru berkala tiap ±10–15 detik menggunakan produk asli dari katalog AMC (hanya di tampilan feed, tidak masuk ke database Firebase maupun Leaderboard).

