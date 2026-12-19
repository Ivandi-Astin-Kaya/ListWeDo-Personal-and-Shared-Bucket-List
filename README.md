# ListWeDo — Shared & Personal Bucket List

*Every List Has a Story to Live.*

Aplikasi bucket list personal dan bersama dengan tampilan pastel claymorphism, light/dark mode, serta bahasa Indonesia dan English.

## Fitur Saat Ini

- Registrasi dan login (username unik, password di-hash)
- Main Quest per tahun dan filter kategori
- Side Quest sebagai langkah kecil di dalam Main Quest
- XP dan level personal dengan gelar sesuai level
- Streak quest dan streak login dengan hadiah harian, milestone, dan satu hari aman per minggu
- Fokus Hari Ini untuk maksimal lima Side Quest, dengan bonus saat semua fokus selesai
- Achievement satu kali dengan hadiah XP
- Penyelesaian quest dengan What You Learn dan foto opsional
- Bonus XP untuk Main Quest; maksimal 10 Side Quest dan batas 50 XP harian untuk Side Quest yang dibuat lalu langsung diselesaikan
- XP co-op untuk Side Quest dan kontributor Main Quest
- Papan bersama, undangan, activity feed, notifikasi, dan reaksi tepuk tangan
- Light/Dark mode dan bahasa ID/EN


## Tech Stack

- Backend: PHP 7.2 (cURL, fileinfo, session)
- Database dan Storage: Supabase (PostgreSQL + Storage untuk foto)
- Frontend: HTML5, CSS3 (variabel tema), Vanilla JavaScript (fetch)
- Hosting: cPanel / Apache dengan PHP 7.2

## Instalasi

### 1. Siapkan Supabase
1. Buat project di https://supabase.com
2. Buka SQL Editor dan jalankan berurutan: `schema.sql`, `schema_coop.sql`, lalu `schema_rpg.sql`.
3. Buka Storage, buat bucket baru bernama `listwedo-photos`, dan set sebagai Public.
4. Buka Project Settings > API, salin Project URL dan service_role key.

Untuk database yang sudah berisi data, jalankan `schema_rpg.sql` satu kali setelah tabel dari `schema.sql` dan `schema_coop.sql` tersedia. Migrasi ini menambah kolom XP dan log tanpa menghapus bucket list lama.

### 2. Siapkan file konfigurasi
1. Salin `.envsample` menjadi `.env`.
2. Isi nilainya:

   SUPABASE_URL=https://PROJECT-ANDA.supabase.co
   SUPABASE_SERVICE_KEY=isi_service_role_key
   SUPABASE_ANON_KEY=isi_anon_key
   SUPABASE_BUCKET_PHOTOS=listwedo-photos
   APP_ENV=production

Catatan: service_role key bersifat rahasia. Jangan taruh di kode atau commit ke Git.

## Menjalankan di cPanel (PHP 7.2)

1. Login cPanel, buka MultiPHP Manager, pilih domain, lalu set versi PHP ke 7.2.
2. Buka Select PHP Version / Extensions dan pastikan curl, fileinfo, dan mbstring aktif.
3. Buka File Manager, lalu upload seluruh isi folder proyek (termasuk file tersembunyi `.htaccess` dan `.env`) ke `public_html/` atau subfolder, misalnya `public_html/listwedo/`.
4. Pastikan file `.env` ada di folder yang sama dengan `.htaccess`. Aktifkan "Show Hidden Files" di File Manager jika tidak terlihat.
5. Buka https://domain-anda.com/ (atau https://domain-anda.com/listwedo/) di browser.
6. Daftar akun baru, lalu mulai membuat target.

## Menjalankan di Lokal (IDE)

Prasyarat: PHP 7.2 atau lebih baru dengan ekstensi curl dan fileinfo aktif.

1. Buka terminal di folder proyek.
2. Pastikan `.env` sudah terisi.
3. Jalankan server bawaan PHP:

   php -S localhost:8000

4. Buka http://localhost:8000/frontend/index.html

## Troubleshooting

- Halaman muncul tetapi login/daftar gagal: periksa isi `.env` (SUPABASE_URL dan SUPABASE_SERVICE_KEY) dan pastikan `schema.sql` sudah dijalankan.
- Error 500 di endpoint: pastikan PHP 7.2 aktif dan ekstensi curl menyala.
- Foto gagal diunggah: pastikan bucket `listwedo-photos` bersifat Public. Format yang diterima JPG/PNG/WebP, maksimal 5 MB.
- File `.env` bisa diakses lewat URL: pastikan `.htaccess` ikut ter-upload di folder yang sama.

## Keamanan

- Username dinormalisasi (huruf kecil) dan divalidasi dengan regex, sehingga tidak ada username ganda.
- Password disimpan memakai `password_hash()` dan diverifikasi dengan `password_verify()`.
- Semua parameter query ke Supabase di-encode sehingga aman dari injection.
- Kredensial hanya ada di `.env`, yang dilindungi `.gitignore` dan `.htaccess`.
