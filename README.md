# CBT Online — Aplikasi Ujian Sekolah (GitHub Pages + Google Apps Script + Google Sheets + Google Drive)

Aplikasi CBT (Computer Based Test) yang sudah dikembangkan ulang dengan:

- **Database & folder gambar dibuat otomatis**: Spreadsheet `DB CBT Online` (5 sheet lengkap dengan header) dan folder Drive `CBT_ASSETS` beserta subfolder gambar dibuat sendiri saat pertama dijalankan — tidak perlu menyiapkan satu per satu secara manual.
- **Tampilan statis `index.html`** yang bisa di-hosting gratis di **GitHub Pages**.
- **Backend `Code.gs` (Google Apps Script)** sebagai penghubung ke **Google Spreadsheet** (database) dan **Google Drive** (penyimpanan gambar).
- **Upload gambar maksimal 2 MB** → otomatis tersimpan di Google Drive dan tercatat di Spreadsheet dengan tautan format `https://lh3.googleusercontent.com/d/<FILE_ID>`.
- **Dukungan rumus matematika (KaTeX)** pada input soal, pratinjau bank soal, dan halaman ujian siswa. Teks tanggal dan karakter khusus (`<`, `>`, `&`, pecahan, akar, dll.) tampil terbaca.
- **Import soal dari Excel (.xlsx/.xls)** dengan header kolom yang fleksibel; kolom gambar boleh diisi **link Google Drive yang dibagikan** (otomatis dinormalisasi ke tautan gambar).

> Arsitektur: browser (GitHub Pages) ⇄ Web App Apps Script (`/exec`) ⇄ Google Sheets (data) + Google Drive (gambar).

---

## Daftar File

| File | Fungsi |
|---|---|
| `index.html` | Seluruh tampilan & logika aplikasi. Dipakai di GitHub Pages **dan** bisa ditempel sebagai file `Index.html` di Apps Script. |
| `Code.gs` | Backend Apps Script: baca/tulis Sheets, upload Drive, endpoint `doPost` (mode fetch GitHub), validasi gambar 2 MB. |
| `README.md` | Panduan deploy ini. |

---

# BAGIAN A — SETUP OTOMATIS DATABASE & FOLDER GAMBAR (REKOMENDASI)

Anda **tidak perlu** membuat spreadsheet atau folder secara manual. Saat backend
pertama kali dijalankan, `Code.gs` otomatis membuat:

**A.1. Google Spreadsheet `DB CBT Online`** dengan 5 sheet + baris header:

   | Nama Sheet | Kolom A–M (baris ke-1 = header) |
   |---|---|
   | `User_DB` | A Username · B Nama · C Role · D Password · E Kelas · F Tugas · G Foto · H Ruang |
   | `Jadwal_DB` | A ID · B Mapel · C Kelas · D Mulai · E Selesai · F Token · G Status · H Durasi |
   | `Bank_Soal` | A ID · B Mapel · C Tipe · D Gambar · E Pertanyaan · F OpsiA · G OpsiB · H OpsiC · I OpsiD · J OpsiE · K Kunci · L Kelas · M JawabanEssay |
   | `Hasil_Ujian` | A Waktu · B Nama · C Kelas · D Mapel · E Token · F Nilai · G Status · H TotalSoal · I Dijawab · J Benar · K DetailJawaban |
   | `Konfigurasi` | A Judul · B Logo · C WarnaMenu · D WarnaSidebar · E AlamatSekolah · F LinkUjian · G JudulKartu |

**A.2. Folder Google Drive `CBT_ASSETS`** dengan subfolder:

   - `gambar_soal` — foto/ilustrasi soal Bank Soal
   - `foto_user` — foto akun siswa/guru
   - `logo_sekolah` — logo pada halaman login dan sidebar

**A.3. Cara memicu pembuatan (pilih salah satu):**

1. **Dari aplikasi (paling mudah):** deploy backend (Bagian B) → login admin → menu **Konfigurasi** → klik tombol **"Siapkan Database & Folder Gambar Otomatis"**. Popup menampilkan judul + URL spreadsheet dan daftar folder yang dibuat.
2. **Dari editor Apps Script:** pada menu dropdown fungsi (kiri tombol Run) pilih **`setupOtomatis`** → klik **Run** sekali. Saat pertama jalan, kotak izin (authorization) akan muncul — pilih **Review permissions → pilih akun → Advanced → Go to … (unsafe) → Allow**. Setelah itu database siap dipakai.
3. **Otomatis saat dipakai:** fungsi `getKonfigurasi` dipanggil setiap halaman dibuka; bila spreadsheet/folder belum ada, pembuatan berjalan otomatis di latar pertama (pembuatan pertama wajar makan 5–10 detik).

**A.4. Memakai spreadsheet lama yang sudah berisi data (opsional):**

- Isi `SPREADSHEET_ID` di `Code.gs` dengan ID spreadsheet lama (lihat contoh di baris paling atas file).
- Data lama **tidak ditimpa**: sheet/header yang belum ada akan dilengkapi otomatis; sheet yang sudah terisi dibiarkan apa adanya.
- ID spreadsheet hasil pembuatan otomatis dan ID folder disimpan di **ScriptProperties** (Apps Script → Project Settings → Script Properties), sehingga tidak dibuat ulang pada pemanggilan berikutnya.

> Menemukan spreadsheet baru: buka [drive.google.com](https://drive.google.com) → cari `DB CBT Online`, atau salin URL dari popup tombol Setup Otomatis.

---

# BAGIAN B — DEPLOY GOOGLE APPS SCRIPT (backend)

1. Buka [script.google.com](https://script.google.com) → **New project**, beri nama `CBT Backend`.
2. Pada proyek Apps Script yang sudah ada (file lama bernama `Kode.gs`), ganti seluruh isi file tersebut dengan isi **`Code.gs`** dari repositori ini. Nama file `.gs` boleh tetap `Kode.gs` atau diubah ke `Code.gs` — yang penting isinya sama persis. Pada proyek baru, tempel ke file `Code.gs`.
3. Baris teratas `Code.gs` berisi `SPREADSHEET_ID`:
   ```js
   const SPREADSHEET_ID = ""; // kosongkan agar spreadsheet baru dibuat otomatis
   ```
   - **Kosongkan `""`** → spreadsheet `DB CBT Online` dan folder `CBT_ASSETS` dibuat otomatis (Bagian A).
   - **Isi ID spreadsheet lama** (contoh: `"1AbC...XYZ"`) → data lama dipakai; sheet/folder yang kurang dilengkapi otomatis tanpa menimpa isi.
4. **(Opsional, tidak wajib)** Buat file HTML bernama `Index` bila ingin membuka aplikasi langsung dari dalam Apps Script. Jika halaman sepenuhnya dihost di GitHub Pages, **CUKUP `Code.gs` di Apps Script**; `doGet` akan menampilkan pesan "Backend aktif" dan semua fungsi dipanggil dari GitHub Pages lewat `doPost`.
5. Simpan proyek (Ctrl+S), lalu **beri izin awal**: pilih fungsi **`setupOtomatis`** di dropdown → **Run** → ketika kotak izin muncul, setujui (Review permissions → Advanced → Go to project → Allow). Langkah ini wajib agar backend boleh membuat spreadsheet dan folder Drive.
6. **Deploy → New deployment → jenis: Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
   - Klik **Deploy** → izinkan akses sesuai permintaan.
7. Salin **Web App URL** yang dihasilkan, bentuknya:
   `https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxx/exec`
   (URL inilah yang akan dipakai oleh halaman GitHub Pages).

> Catatan keamanan: `Code.gs` hanya mengizinkan fungsi tertentu (`WEB_ALLOWED_FUNCTIONS`) dipanggil dari luar; sheet dan gambar tidak bisa diakses sembarangan.

---

# BAGIAN C — DEPLOY KE GITHUB PAGES (langkah demi langkah)

### C1. Buat repository GitHub
1. Buka [github.com](https://github.com) → **New repository**.
2. Isi nama, mis. `cbt-online`; visibilitas **Public** (Pages gratis untuk repo publik) → **Create repository**.

### C2. Unggah file
1. Di halaman repo, klik **Add file → Upload files**.
2. Seret **`index.html`**, **`Code.gs`**, dan **`README.md`** ke area upload.
3. Sebelum commit, **edit `index.html`** (klik ikon pensil pada file) dan isi URL backend pada konstanta `GAS_WEB_APP_URL` (cari di file dengan pencarian teks) pada blok script:

   ```js
   const GAS_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxx/exec";
   ```

   - Jika kosong `""`, aplikasi berfungsi penuh hanya saat dibuka dari dalam Apps Script (Bagian B).
   - Jika diisi, aplikasi dari GitHub Pages otomatis memanggil backend lewat `fetch`.
4. Klik **Commit changes**.
5. Buka situs GitHub Pages, lalu tekan **Ctrl+Shift+R** (hard refresh) agar tidak memuat `index.html` versi lama dari cache.
   - Cek cepat: pada halaman login, kalau backend belum terhubung akan muncul **kotak kuning** berisi petunjuk pengisian `GAS_WEB_APP_URL` (versi final). Jika yang muncul error `...prosesLogin is not a function` di console, berarti file lama yang ter-cache/ter-push — unggah ulang `index.html` final ini.

### C3. Aktifkan GitHub Pages
1. Buka **Settings** repo → menu **Pages** (kolom kiri).
2. Pada **Build and deployment → Source**, pilih **Deploy from a branch**.
3. **Branch:** `main`, folder `/ (root)` → **Save**.
4. Tunggu 1–2 menit, muat ulang halaman Pages. Di bagian atas akan muncul:
   `Your site is live at https://USERNAME.github.io/cbt-online/`
5. Buka URL tersebut — halaman login CBT akan tampil.

### C4. (Alternatif) lewat Git CLI
```bash
git init
git add index.html Code.gs README.md
git commit -m "CBT Online: GitHub Pages frontend + GAS backend"
git branch -M main
git remote add origin https://github.com/USERNAME/cbt-online.git
git push -u origin main
```
Lalu lakukan C3 di pengaturan repo.

### C5. Uji coba
1. Login Guru/Admin (centang **Login sebagai Guru / Admin**, token boleh dikosongkan).
2. Buka menu **Konfigurasi** → klik **"Siapkan Database & Folder Gambar Otomatis"** sekali. Popup menampilkan URL spreadsheet (`DB CBT Online`) dan folder `CBT_ASSETS`; bila sudah pernah dibuat, popup tetap muncul dengan data yang sama (tidak menduplikat).
3. Cek menu **Bank Soal**: tambah soal dengan rumus, unggah gambar (≤2 MB), lalu cek gambar muncul di Google Drive folder `CBT_ASSETS/gambar_soal` dan tautannya tersimpan di sheet `Bank_Soal` kolom D.
4. Login siswa dengan token jadwal → rumus dan gambar soal tampil rapi.

---

# BAGIAN D — PANDUAN FITUR BARU

### D1. Upload gambar (maksimal 2 MB)
- Folder tujuan dibuat otomatis oleh tombol **Setup Otomatis** (menu Konfigurasi) atau langsung saat upload pertama; ID folder disimpan di ScriptProperties sehingga tidak berulang.
- Menu **Bank Soal → Input Soal Manual**: pilih file gambar, atau tempel link Drive pada kolom **"Atau Tempel Link Gambar Drive"**.
- Menu **Manajemen User** (foto akun) dan **Konfigurasi** (logo) juga menerapkan batas 2 MB.
- Validasi ada di browser **dan** di server. File > 2 MB ditolak dengan pesan jelas; kompres dulu bila perlu (mis. lewat situs kompres JPEG/PNG, atau turunkan resolusi).
- File tersimpan otomatis di Drive: folder `CBT_ASSETS/` dengan subfolder `gambar_soal`, `foto_user`, `logo_sekolah`.
- Tautan yang disimpan ke Spreadsheet: `https://lh3.googleusercontent.com/d/<FILE_ID>` (siap ditampilkan di `<img>`).

### D2. Menulis rumus matematika
Gunakan pembatas berikut di kolom Pertanyaan, Opsi, maupun file Excel:

| Maksud | Contoh ketikan | Hasil |
|---|---|---|
| Rumus sejajar | `$\frac{2}{3} + \frac{1}{6}$` | pecahan |
| Pangkat | `$x^2 + 2x + 1 = 0$` | x² + 2x + 1 = 0 |
| Akar | `$\sqrt{16} = 4$` | akar |
| Rumus baru baris | `$$\int_0^1 x\,dx = \frac{1}{2}$$` | rumus tengah |
| Kurung sel | `$A = \pi r^2$` | phi r kuadrat |

- Di form Input Soal Manual ada **pratinjau langsung** di bawah kolom soal.
- Teks biasa/tanggal diketik langsung, mis. `17 Agustus 1945` atau `Pukul 08.00 WIB` — tidak rusak di halaman ujian.
- Jika rumus tidak dirender: pastikan perangkat terhubung internet (KaTeX dimuat dari CDN jsDelivr) dan pembatas `$` dibuka-tutup sepasang.

### D3. Import soal dari Excel
1. Klik **Unduh Template Excel** pada menu Bank Soal. Template berisi contoh soal PG biasa, contoh rumus matematika, contoh soal essay bertanggal, dan contoh baris berisi link Drive. Sheet kedua (`Petunjuk`) berisi aturan pengisian.
2. Kolom yang **wajib**: `Mapel`, `Tipe`, `Pertanyaan`, `Kelas`. Kolom lain boleh kosong.
3. `Tipe` diisi `PG` atau `Essay` (`Pilihan Ganda`, `Esai`, `Uraian` juga dikenali).
4. Kolom `Gambar (URL)` boleh diisi link Drive yang sudah dibagikan (Anyone with link), contoh:
   `https://drive.google.com/file/d/1ContohID123456/view?usp=sharing`
   — otomatis diubah menjadi `https://lh3.googleusercontent.com/d/1ContohID123456`.
5. Header boleh bermacam nama (mis. `Opsi A`, `opsiA`, `Jawaban A`); dikenali otomatis.
6. Klik **Unggah & Import** → jumlah soal berhasil dan jumlah baris yang dilewati ditampilkan.

---

# BAGIAN E — PEMELIHARAAN & UPDATE

- **Mengubah tampilan (HTML/CSS/JS):** edit `index.html` di repo → commit → GitHub Pages rebuild otomatis (≤1–2 menit). Tidak perlu menyentuh Apps Script.
- **Mengubah aturan backend ( Sheets/Drive/validasi):** edit `Code.gs` di Apps Script → **Deploy → Manage deployments → ikon pensil (Edit) → Version: New version → Deploy**. URL `/exec` tetap sama, versi baru langsung aktif.
- **Ganti spreadsheet:** isi `SPREADSHEET_ID` di `Code.gs` dengan ID spreadsheet tujuan → deploy versi baru → jalankan tombol **Setup Otomatis** sekali untuk melengkapi sheet/folder yang kurang. ID spreadsheet dan folder hasil auto-provisioning tersimpan di **ScriptProperties** (Project Settings → Script Properties): `DB_SPREADSHEET_ID`, `FOLDER_ROOT_ID`, `FOLDER_SOAL_ID`, `FOLDER_FOTO_ID`, `FOLDER_LOGO_ID`.
- **Tombol Setup Otomatis aman dijalankan berulang:** spreadsheet/folder yang sudah ada dipakai kembali; tidak ada data lama yang dihapus atau ditimpa.
- **Backup rutin:** buka Spreadsheet → **File → Download → Microsoft Excel (.xlsx)**.

---

# BAGIAN F — TROUBLESHOOTING

| Gejala | Penyebab & solusi |
|---|---|
| Login dari GitHub Pages tidak pernah merespons | `GAS_WEB_APP_URL` kosong / salah. Isi dengan URL `/exec`; pastikan deployment akses **Anyone**. |
| Console muncul `...prosesLogin is not a function` atau `...getKonfigurasi is not a function` saat dibuka di GitHub Pages | Halaman yang ter-push masih **versi lama** (belum memuat shim fetch) atau halaman lama ter-cache. Urutan perbaikan: (1) pastikan `index.html` final ini yang di-commit — buka file di repo, cari teks `_buatShimRun` dan `const GAS_WEB_APP_URL`; (2) isi `GAS_WEB_APP_URL` dengan URL `/exec`; (3) commit ulang; (4) buka dengan **Ctrl+Shift+R** atau mode Incognito; (5) di Apps Script lakukan **Manage deployments → Edit → New version → Deploy**. |
| Tombol login membeku di "MEMPROSES ACCESS..." tanpa pesan | Browser memuat `index.html` versi lama. Hard refresh (Ctrl+Shift+R); bila tetap, hapus file lama di repo dan unggah ulang `index.html` final. Versi final menampilkan pesan kesalahan pada kotak kuning di atas tombol login dan mengembalikan tombol ke "MASUK". |
| Alert **"Gagal menjangkau .../exec (Failed to fetch)"** saat login | Browser memblokir request sebelum respons. Urutkan pemeriksaan: (1) deployment akses **Anyone**; (2) URL memakai akhiran **`/exec`**, bukan `/dev`; (3) **Manage deployments → Edit → New version → Deploy** untuk Code.gs terbaru; (4) tidak ada salah ketik/spasi/kurung pada URL. Tekan **F12 → Network**, klik login, lihat baris POST `exec` yang merah: dialihkan ke `accounts.google.com` = poin 1; status 404/405 = poin 3; nama domain tak dikenal = poin 4. |
| Buka URL `/exec` langsung di tab baru muncul **"Page not found" / 404** (dan situs GitHub Pages `Failed to fetch`) | Deployment web app **tidak terbit, sudah dihapus, atau URL salah salin** (token `AKfycb...` tidak dikenal). Perbaikan: Apps Script → **Deploy → Manage deployments**; bila daftar kosong, **New deployment → Web app** (Execute as `Me`, akses **Anyone**) → salin URL `/exec` baru; bila ada deployment, klik **Edit → New version**, pastikan URL di dialog sama dengan yang dipakai. URL deployment yang dihapus tidak bisa dipulihkan — harus buat deployment baru. |
| Banner kuning **"Format GAS_WEB_APP_URL tidak valid"** | Isi konstanta `GAS_WEB_APP_URL` persis pola `https://script.google.com/macros/s/AKfycb.../exec` (tanpa tanda kutip tambahan, tanpa spasi di depan/belakang), commit ulang, lalu Ctrl+Shift+R. |
| Muncul error CORS / gagal fetch | Deployment harus **Anyone**; gunakan URL akhir `/exec` (bukan URL editor `.../dev`); muat ulang dengan Ctrl+Shift+R atau mode Incognito bila ada ekstensi (ad blocker) yang memblokir `script.google.com`. |
| Gambar tidak tampak | File Drive harus berbagi **Anyone with link** (server mengaturnya otomatis saat upload). Untuk link manual dari Excel, pastikan file sudah dibagikan publik. |
| Upload gambar ditolak > 2 MB | Kompres gambar dulu; batas 2 MB diterapkan di browser dan server. |
| Rumus tampak sebagai teks `$...$` | Periksa sepasang tanda `$`, muat ulang halaman (CDN KaTeX butuh internet), pastikan tidak ada spasi pembuka `$ ` di awal. |
| Soal baru tidak muncul setelah simpan | Refresh menu Bank Soal; pastikan kolom Mapel, Kelas, dan Pertanyaan terisi. |
| Data kosong padahal sheet ada | Pastikan nama sheet persis (`Bank_Soal`, `User_DB`, dll.); sheet yang hilang akan dibuat ulang oleh tombol **Setup Otomatis**. |
| Spreadsheet `DB CBT Online` / folder `CBT_ASSETS` belum muncul | Klik tombol **Siapkan Database & Folder Gambar Otomatis** (menu Konfigurasi), atau jalankan fungsi `setupOtomatis` di editor Apps Script, lalu deploy versi baru. |
| Setup Otomatis gagal: Permission denied / DriveApp error / ScriptAppError | Izin backend belum diberikan. Jalankan `setupOtomatis` dari editor (pilih fungsi → Run) → Review permissions → Allow; lalu **Manage deployments → Edit → New version**. |
| Folder `CBT_ASSETS` terlihat kosong | Subfolder terisi saat upload gambar pertama (`gambar_soal`, `foto_user`, `logo_sekolah`); kosong adalah kondisi normal sebelum ada unggahan. |
| Setelah ubah `Code.gs` perubahan tidak berlaku | Lakukan **Manage deployments → Edit → New version** (deploy ulang versi baru). |

---

# Catatan Teknis Singkat

- Mode native (dari editor/`/exec` Apps Script) memakai `google.script.run`; mode GitHub Pages memakai shim `fetch` ke `doPost(e)` dengan daftar fungsi yang diizinkan (`WEB_ALLOWED_FUNCTIONS`).
- `doOptions(e)` menangani preflight CORS; semua respons `doPost` memuat header `Access-Control-Allow-Origin: *`.
- Escaping HTML diterapkan pada teks soal, opsi, dan tabel pengguna agar karakter `< > & '` tidak merusak tampilan ujian.
- KaTeX (auto-render) dipakai pada halaman ujian siswa, daftar bank soal admin, dan pratinjau form input.
- **Auto-provisioning:** `getSheets()` meresolusi spreadsheet dari ScriptProperties (`DB_SPREADSHEET_ID`) → konstanta `SPREADSHEET_ID` → membuat `DB CBT Online` baru; `ensureSheets_()` memastikan 5 sheet + header tanpa menimpa data lama; `provisionFolders_()` mencari/membuat folder `CBT_ASSETS` beserta subfolder; fungsi `setupOtomatis()` adalah pemicu manual (tombol Konfigurasi / Run di editor) dan masuk `WEB_ALLOWED_FUNCTIONS` untuk mode GitHub Pages.
