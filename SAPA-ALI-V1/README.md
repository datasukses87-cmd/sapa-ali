# SAPA ALI V1

Aplikasi aspirasi dan pengaduan masyarakat dengan frontend statis (Netlify), backend Google Apps Script, dan database Google Sheets.

## Fitur V1
- Form publik: nama, RW, RT dinamis, WhatsApp opsional, komentar.
- Pemetaan 10 RW dan 35 RT sesuai konfigurasi pemilik aplikasi.
- Nomor tiket otomatis setelah laporan berhasil dikirim.
- Dashboard satu admin utama.
- Statistik laporan dan grafik per RW.
- Filter pencarian, RW, dan status.
- Detail laporan, ubah status, catatan admin.
- Ekspor data CSV yang dapat dibuka di Excel.
- Status hanya dikelola admin; tidak ada pelacakan publik.

## Struktur
- `index.html` — halaman masyarakat.
- `admin.html` — login dan dashboard admin.
- `css/style.css` — tampilan responsive merah-putih-kuning.
- `js/config.js` — URL backend.
- `js/app.js` — formulir publik.
- `js/admin.js` — dashboard admin.
- `backend/Code.gs` — backend Apps Script.
- `assets/logo-sapa-ali.webp` — logo yang diberikan pemilik aplikasi.

## A. Menyiapkan Google Sheets
1. Buat Google Spreadsheet baru dengan nama `DATABASE SAPA ALI`.
2. Salin ID spreadsheet dari URL. ID adalah bagian di antara `/d/` dan `/edit`.
3. Buka Extensions > Apps Script.
4. Hapus kode contoh, lalu tempel seluruh isi `backend/Code.gs`.
5. Buka Project Settings > Script Properties > Add script property.
6. Tambahkan:
   - Property: `SPREADSHEET_ID`
   - Value: ID spreadsheet Anda.
7. Simpan.
8. Pilih fungsi `setupDatabase` lalu klik Run dan berikan izin.
9. Buka Execution log. Catat username `admin` dan password sementara yang dibuat otomatis. Simpan secara aman.

`setupDatabase()` membuat sheet `LAPORAN`, `ADMIN`, `KONFIGURASI`, dan `LOG_AKTIVITAS`.

## B. Deploy Google Apps Script
1. Klik Deploy > New deployment.
2. Pilih type `Web app`.
3. Execute as: `Me`.
4. Who has access: `Anyone`.
5. Klik Deploy dan selesaikan otorisasi.
6. Salin URL Web App yang berakhiran `/exec`.
7. Buka URL tersebut. Respons yang diharapkan: `{"ok":true,"app":"SAPA ALI","message":"API aktif"}`.

Jika kode backend diubah, buka Deploy > Manage deployments > Edit > New version > Deploy. Gunakan URL deployment yang aktif.

## C. Menghubungkan frontend
1. Buka `js/config.js`.
2. Ganti `PASTE_URL_WEB_APP_APPS_SCRIPT_DI_SINI` dengan URL `/exec` hasil deployment.
3. Simpan file.

## D. Deploy Netlify
1. Pastikan seluruh struktur folder tetap utuh.
2. Masuk ke Netlify dan pilih Add new site > Deploy manually.
3. Seret folder `SAPA-ALI-V1` (atau isi foldernya) ke area deploy.
4. Tunggu sampai Netlify memberikan URL website.
5. Buka URL publik untuk menguji formulir.
6. Buka `https://alamat-situs-anda/admin.html` untuk login admin.

## E. Pengujian
- Coba kirim satu laporan uji dengan kombinasi RW/RT yang sesuai.
- Pastikan nomor tiket muncul.
- Pastikan baris masuk ke sheet `LAPORAN`.
- Login admin, cek laporan, buka detail, ubah status, dan simpan catatan.
- Pastikan statistik dan status berubah.
- Coba filter dan export CSV.

## Keamanan dan batasan yang perlu diperhatikan
- Jangan membagikan URL spreadsheet atau akses edit spreadsheet kepada publik.
- Backend berjalan menggunakan akun Google pemilik deployment.
- Login admin menggunakan password hash + salt dan token sesi CacheService selama 6 jam.
- Password awal hanya ditampilkan di Execution log saat admin pertama dibuat. Simpan sebelum menutup log.
- V1 belum menyediakan antarmuka ganti password; untuk penggunaan publik jangka panjang, tambahkan fitur rotasi password admin dan pembatasan percobaan login.
- Endpoint Apps Script yang dipublikasikan dapat menerima permintaan dari internet. Validasi backend sudah dilakukan, tetapi proteksi spam tingkat lanjut (captcha/rate limit persisten) belum termasuk V1.
- Nomor WhatsApp dan komentar bersifat data pribadi/berpotensi sensitif. Batasi akses spreadsheet dan tetapkan kebijakan retensi data.
- Uji komunikasi browser ke Apps Script setelah deployment. Jika browser menampilkan masalah CORS atau redirect, gunakan hosting/proxy backend yang mendukung CORS atau sesuaikan arsitektur sebelum dipakai operasional.

## Konfigurasi wilayah
Pemetaan RW/RT ada di `js/app.js` dan `backend/Code.gs`. Jika berubah, perbarui kedua tempat agar validasi frontend dan backend tetap sama.
