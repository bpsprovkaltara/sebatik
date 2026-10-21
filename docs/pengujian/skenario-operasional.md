# Skenario operasional SEBATIK — Admin, Operator, dan Verifikator

Dokumen ini berisi skenario uji manual untuk proses bisnis SEBATIK, difokuskan
pada operasi **CRUD** dan **kesesuaian UI** dari sisi **admin**, **operator**,
dan **verifikator**. Disusun sebagai tabel test case yang siap dijalankan
tester manual (UAT) lewat antarmuka web — tanpa perlu menyentuh API langsung,
kecuali skenario yang memang dicatat sebagai API-level.

## 1. Tujuan

1. Memastikan seluruh operasi CRUD berperan berjalan sesuai aturan bisnis.
2. Memastikan antarmuka menampilkan panel, tombol, dan status yang sesuai peran.
3. Memastikan alur tata kelola `OPERATOR -> MENUNGGU_VERIFIKASI -> VERIFIKATOR -> DISETUJUI / DITOLAK` berfungsi ujung-ke-ujung.
4. Menjaga nilai publik hanya berubah lewat jalur yang disetujui.

## 2. Prasyarat & penyiapan lingkungan uji

| Item | Keterangan |
|---|---|
| Aplikasi | Backend berjalan (`python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000`), frontend terbuka di `http://localhost:8000` |
| Basis data | Skema sudah migrasi (`alembic upgrade head`) dan berisi daftar master 86 indikator |
| Akun uji | Dibuat lewat seed: `python -m backend.app.cli seed --tampilkan-sandi` |
| Contoh akun | 1× ADMIN, 1× VERIFIKATOR (wilayah `65`), 1× OPERATOR (wilayah `6501`), 1× OPERATOR kedua (wilayah `6502` untuk uji pemisahan wilayah) |
| Sandi awal | Seluruh akun seed berbendera **wajib ganti sandi** saat login pertama |
| Peramban | Chrome/Edge terkini; mode penyamaran untuk uji sesi terpisah |
| Data uji bukti | Satu berkas PDF ≤ 10 MB dan satu berkas bukan-format didukung (mis. `.docx`) |
| Data uji Excel | Satu `.xlsx` sah (sheet `Basis Data Indikator` + `Data Target-Realisasi`) dan satu `.xls` lama |

Praktik saat menguji: jalankan dari akun yang sedang diuji; verifikasi efek
melalui UI (riwayat usulan, audit, dasbor publik), bukan lewat basis data.

## 3. Cara membaca tabel

Setiap kasus memakai kolom berikut:

| Kolom | Arti |
|---|---|
| ID | Kode unik `MODUL-NN`; `P` = positif, `N` = negatif/edge |
| Skenario | Apa yang diuji |
| Langkah | Urutan tindakan lewat UI |
| Hasil diharapkan | Keadaan UI + efek pada data |
| Prioritas | P1 kritis / P2 utama / P3 rendah |

Catat status eksekusi di kolom paling kanan: **Lulus / Gagal / Blokir**
(Blokir bila ada bug yang menghentikan langkah berikutnya).

---

## Modul A — Autentikasi & sesi

Halaman: `#/masuk` (form login + layar wajib ganti sandi).

| ID | Skenario | Langkah | Hasil diharapkan | Pr. |
|---|---|---|---|---|
| A-P01 | Login berhasil (admin) | Isi username/sandi admin benar → klik **Masuk** | Notifikasi hijau "Login berhasil." lalu ruang kerja ADMIN terbuka (form Tambahkan pengguna, daftar akun, unggah Excel, antrean, audit, IndikatorManager) | P1 |
| A-P02 | Login berhasil (operator) | Login operator `6501` | Ruang kerja OPERATOR: form "Kirim data indikator" + "Riwayat usulan" + panel "Alur operator"; tanpa panel admin | P1 |
| A-P03 | Login berhasil (verifikator) | Login verifikator `65` | Ruang kerja VERIFIKATOR: panel "Antrean verifikasi" dengan tabel usulan + tombol putus | P1 |
| A-N01 | Login dengan sandi salah | Username benar, sandi salah → **Masuk** | Pesan "Username atau kata sandi salah" (merah), tetap di form login | P1 |
| A-P04 | Tombol mata tampil/sembunyikan sandi | Klik ikon mata pada kolom sandi | Sandi tampil sebagai teks; klik lagi kembali tersembunyi | P3 |
| A-P05 | Akun seed wajib ganti sandi | Login dengan akun seed baru | Tidak masuk ruang kerja; muncul layar "Ganti kata sandi dulu" (kicker "Keamanan akun"), form sandi lama + baru + ulang | P1 |
| A-P06 | Ganti sandi berhasil | Isi sandi lama benar, baru (12–128 karakter), ulang sama → **Simpan kata sandi** | Notifikasi hijau "Kata sandi diganti. Ruang kerja terbuka." lalu ruang kerja peran terbuka | P1 |
| A-N02 | Konfirmasi sandi baru beda | Isi `password_baru` ≠ `password_ulang` → Simpan | Pesan "Konfirmasi kata sandi baru belum sama." tanpa permintaan terkirim | P2 |
| A-N03 | Sandi baru terlalu pendek | `password_baru` < 12 karakter | Permintaan ditolak, pesan syarat sandi (min. 12 karakter) | P2 |
| A-N04 | Sandi lama salah | Ganti sandi dengan `password_lama` salah | Ditolak 401, pesan "Kata sandi saat ini salah", tidak berubah | P2 |
| A-N05 | Pembatasan laju login | 5× login gagal (username+sandi salah) dalam 1 menit, lalu percobaan ke-6 | Percobaan ke-6 ditolak 429 (pembatasan laju), pesan dari server; setelah jeda 1 menit login benar kembali bisa | P2 |
| A-P07 | Logout | Login lalu klik **Keluar** di bilah atas | Kembali ke form login; halaman `#/masuk` tidak lagi menampilkan ruang kerja; cookie sesi segar terhapus | P1 |
| A-P08 | Sesi segar otomatis | Biarkan ruang kerja terbuka melewati umur token akses (2 jam) lalu lakukan aksi mutasi | Permintaan tetap berhasil tanpa login ulang (token segar 24 jam di cookie httpOnly dipakai `api/client.js`); bila cookie kedaluwarsa, muncul "Sesi berakhir. Silakan login kembali." dan form login | P1 |

---

## Modul B — Admin: manajemen akun (CRUD)

Halaman: `#/masuk` sebagai ADMIN — form "Tambahkan pengguna", panel "Ringkasan akses", panel "Daftar akun dan akses", modal reset sandi.

| ID | Skenario | Langkah | Hasil diharapkan | Pr. |
|---|---|---|---|---|
| B-P01 | Buat akun operator (Create) | Form akun: username `op_uji`, nama, sandi ≥ 12, peran OPERATOR, pilih wilayah `6501` → **Buat akun** | Notifikasi hijau "Akun op_uji dibuat."; baris muncul di "Daftar akun dan akses" berstatus **Aktif**; ringkasan akses OPERATOR bertambah 1; akun bisa login | P1 |
| B-P02 | Buat akun verifikator | Peran VERIFIKATOR | Kolom wilayah otomatis terkunci "Provinsi Kalimantan Utara" (tidak bisa dipilih); akun tersimpan dengan wilayah `65` | P1 |
| B-P03 | Buat akun admin | Peran ADMIN | Kolom wilayah tidak muncul; di daftar akun wilayah tampil "Seluruh wilayah" | P1 |
| B-N01 | Username duplikat (Create gagal) | Buat akun dengan username yang sudah ada | Ditolak, pesan "Username sudah digunakan" (409); tidak ada baris baru | P1 |
| B-N02 | Sandi awal terlalu pendek | Sandi < 12 karakter | Ditolak, pesan syarat sandi (min. 12 karakter) | P2 |
| B-N03 | Operator tanpa wilayah | Peran OPERATOR, biarkan wilayah kosong → Buat akun | Ditolak (operator wajib punya wilayah penempatan) | P2 |
| B-P04 | Lihat daftar akun (Read) | Buka panel "Daftar akun dan akses" | Tabel kolom Pengguna (nama + username), Role, Wilayah, Status (Aktif/Nonaktif), Aksi; **tanpa** hash sandi | P1 |
| B-P05 | Nonaktifkan akun | Klik **Nonaktifkan** pada baris operator `6502` | Status berubah **Nonaktif**; login akun tsb → pesan "Username atau kata sandi salah" | P1 |
| B-P06 | Aktifkan kembali akun | Klik **Aktifkan** pada baris yang sama | Status **Aktif**; akun bisa login kembali | P1 |
| B-N04 | Nonaktifkan diri sendiri | Klik **Nonaktifkan** pada baris akun admin yang sedang dipakai | Ditolak; admin tidak dapat menonaktifkan akun sendiri | P1 |
| B-P07 | Reset sandi akun (Update) | Klik **Reset password** → modal isi sandi baru → kirim | Notifikasi "Kata sandi direset dan wajib diganti saat login."; login akun target harus melalui layar "Ganti kata sandi dulu" | P1 |
| B-N05 | Reset dengan sandi pendek | Sandi baru < 12 karakter di modal | Ditolak, pesan syarat sandi | P2 |
| B-P08 | Penghapusan akun | (Tidak ada fitur hapus akun) | — Verifikasi dokumentasi: akun hanya dinonaktifkan, tidak dihapus | P3 |

> Catatan: daftar akun tidak menyediakan "hapus" — status Nonaktif adalah cara
> mencabut akses. Bila kebutuhan hapus muncul, ajukan sebagai perbaikan.

---

## Modul C — Admin: CRUD indikator

Halaman: `#/masuk` sebagai ADMIN — panel "Manajemen indikator" (`IndikatorManager`).

| ID | Skenario | Langkah | Hasil diharapkan | Pr. |
|---|---|---|---|---|
| C-P01 | Daftar indikator (Read) | Buka panel "Daftar indikator" | Tabel kolom ID, Nama, Kategori, Kelompok, Status ketersediaan, Aksi; memuat hingga 200 baris master | P1 |
| C-P02 | Buat indikator baru (Create) | Klik **Tambah indikator** → isi form "Tambah indikator baru" (ID, Kategori ISV/IUP, Nomor urut, Nama, Kelompok, Kelompok makro, dsb.) → **Simpan** | Notifikasi "Indikator baru ditambahkan."; baris baru tampil di tabel | P1 |
| C-N01 | ID duplikat | Buat dengan `id_indikator` yang sudah ada | Ditolak, pesan "id_indikator sudah dipakai" (409) | P1 |
| C-N02 | ID tidak konsisten | Kategori **IUP** tetapi ID berawalan `ISV-…` (atau sebaliknya / nomor urut tak cocok) | Ditolak, pesan inkonsistensi identitas; tidak tersimpan | P2 |
| C-N03 | Klasifikasi kosong | Kelompok/kelompok makro tidak dipilih | Ditolak; kedua field bertanda wajib | P2 |
| C-P03 | Detail & edit (Update) | Klik ikon pensil pada baris → form berubah "Edit ISV-XXX" dengan identitas terkunci → ubah nama/kelompok → **Simpan** | Notifikasi "Indikator X diperbarui."; tabel memuat nilai baru | P1 |
| C-P04 | Identitas terkunci saat edit | Saat mode edit, coba ubah ID/kategori/nomor | Field identitas berupa teks terkunci (tidak bisa diubah); nilai lama dikirim tersembunyi agar PK konsisten | P3 |
| C-P05 | Hapus dengan konfirmasi (Delete) | Klik ikon sampah → dialog "Hapus indikator?" muncul → **Ya, hapus** | Dialog tertutup, notifikasi "Indikator X dihapus."; baris hilang beserta histori nilai/usulan terkait | P1 |
| C-P06 | Batal hapus | Klik sampah → **Batal** | Dialog tertutup, baris tetap ada, tidak ada perubahan | P2 |
| C-P07 | Kosong (empty state) | (Skenario bila daftar kosong) | Panel menampilkan "Belum ada indikator" + ajakan tambah lewat tombol | P3 |

> Catatan: `IndikatorManager` menampilkan hingga 200 baris tanpa filter/pagination
> di UI. Filter `q`, kategori, kelompok, tim, sort, dan halaman tersedia di API
> (`GET /admin/indikator`) — belum dirajut ke UI. Uji API-level bila perlu.

---

## Modul D — Admin: koreksi arah baik

> **Celah UI:** fungsi `koreksiArahBaik` (`PUT /api/v1/arah-baik/{id}`) sudah ada
> di `api/endpoints.js` tetapi **belum dipasang ke komponen mana pun**. Seluruh
> skenario modul ini dijalankan lewat Swagger `/api/docs` (atau curl). Nilai
> `arah_baik` 63 dari 86 indikator belum terverifikasi, sehingga capaiannya
> `BELUM_ADA_DATA`.

| ID | Skenario | Langkah | Hasil diharapkan | Pr. |
|---|---|---|---|---|
| D-P01 | Koreksi arah NAIK | `PUT /api/v1/arah-baik/{id}` dengan `arah_baik=NAIK` pada indikator `BELUM_ADA_DATA` | Respons sukses; capaian indikator di halaman **Capaian** / **Beranda** berubah dari `BELUM ADA DATA` menjadi angka capaian | P1 |
| D-P02 | Koreksi arah TURUN | `PUT` yang sama dengan `arah_baik=TURUN` | Arah tampil TURUN; perhitungan capaian ikut arah (semakin turun semakin baik) | P1 |
| D-N01 | Nilai arah invalid | `arah_baik=KIRI` | Ditolak 422, pesan nilai arah tidak sah; nilai lama tidak berubah | P2 |

---

## Modul E — Admin: unggah Excel massal

Halaman: `#/masuk` sebagai ADMIN — panel "Unggah Excel indikator" (`UnggahExcelPanel`).

| ID | Skenario | Langkah | Hasil diharapkan | Pr. |
|---|---|---|---|---|
| E-P01 | Pratinjau berkas sah | Pilih `.xlsx` lengkap → **Pratinjau** | Berkas diarsipkan; empat kartu ringkasan: indikator baru, indikator tidak ada di berkas, nilai berubah, nilai dilindungi; **belum ada** perubahan basis data | P1 |
| E-P02 | Setujui & muat | Pratinjau benar → **Setujui & muat** | Dataset dimuat dalam satu transaksi; notifikasi sukses; perubahan terlihat di dasbor publik; tercatat di "Audit nilai"; status unggahan DISETUJUI di riwayat | P1 |
| E-N01 | Berkas `.xls` lama | Pilih `.xls` → Pratinjau | Ditolak: "Format .xls lama tidak didukung; simpan ulang sebagai .xlsx" | P1 |
| E-N02 | Bukan Excel | Pilih berkas non-Excel → Pratinjau | Ditolak: "Hanya berkas Excel .xlsx" | P2 |
| E-N03 | Berkas > 30 MB | Pilih `.xlsx` > 30 MB | Ditolak 413 "File melebihi 30 MB" | P2 |
| E-N04 | Sheet wajib hilang | `.xlsx` tanpa sheet `Basis Data Indikator` atau `Data Target-Realisasi` | Ditolak 422, pesan validasi sheet | P2 |
| E-P03 | Diff menampilkan perbedaan | Berkasa dengan beberapa indikator baru & nilai berubah | Empat kartu memuat jumlah dan contoh baris yang benar | P2 |
| E-P04 | Nilai dilindungi | Indikator punya nilai dari usulan `DISETUJUI`; berkas memuat angka beda untuk sel yang sama | Baris ditandai badge nomor usulan asal di kartu "nilai dilindungi" dan **tidak ikut dimuat**; angka publik tetap nilai usulan | P1 |
| E-P05 | Riwayat unggahan | Buka daftar riwayat di panel | Setiap unggahan tercantum: berkas, status, pengunggah, waktu | P2 |
| E-N05 | Pratinjau tanpa menekan setujui | Pratinjau lalu tinggalkan halaman | Tidak ada data berubah; unggahan tercatat status MENUNGGU_PERSETUJUAN | P2 |

> Data uji: gunakan dua versi `.xlsx` — satu identik dengan basis data, satu
> dengan perbedaan terkontrol (indikator baru, nilai berubah, dan nilai
> ter-proteksi) supaya diff bisa diverifikasi.

---

## Modul F — Operator: kirim usulan

Halaman: `#/masuk` sebagai OPERATOR `6501` — form "Kirim data indikator", panel "Riwayat usulan", modal bukti.

| ID | Skenario | Langkah | Hasil diharapkan | Pr. |
|---|---|---|---|---|
| F-P01 | Kirim usulan realisasi (Create) | Pilih indikator → tahun → periode (Tahunan/Semester 1/Semester 2) → nilai → sumber → catatan → lampirkan bukti PDF → **Kirim untuk disetujui** | Notifikasi hijau "Usulan #N dikirim untuk verifikasi."; baris muncul di "Riwayat usulan" berstatus **MENUNGGU_VERIFIKASI**; nilai **tidak** tampil di dasbor publik | P1 |
| F-P02 | Kirim usulan semester | Kirim Semester 1 dan Semester 2 untuk indikator yang sama | Dua usulan terpisah; riwayat menampilkan keduanya; dasbor memakai semester terakhir yang disetujui | P2 |
| F-N01 | Tanpa bukti dukung | Isi lengkap tetapi tidak lampirkan berkas → kirim | Permintaan ditolak (field bukti wajib); usulan tidak tercatat | P1 |
| F-N02 | Format bukti tidak didukung | Lampirkan `.docx` → kirim | Ditolak: "Format bukti tidak didukung"; tidak ada usulan | P2 |
| F-N03 | Bukti > 10 MB | Lampirkan berkas > 10 MB | Ditolak 413 "Bukti melebihi 10 MB" | P2 |
| F-P03 | Jenis nilai terkunci realisasi | Periksa form | Tidak ada pilihan jenis nilai; `jenis` selalu `realisasi` (input tersembunyi) | P2 |
| F-N04 | Tahun di luar rentang | Tahun < 2000 atau > 2045 | Form menolak (min/max); bila dipaksa lewat API, usulan ditolak | P2 |
| F-P04 | Riwayat hanya milik sendiri (Read) | Operator `6501` buka "Riwayat usulan" | Hanya usulan yang diajukan sendiri yang tampil; usulan operator `6502` tidak ada | P1 |
| F-P05 | Lihat bukti usulan | Klik tombol bukti pada baris usulan | Modal "Bukti dukung usulan #N" menampilkan daftar berkas (nama, ukuran, tipe); klik berkas membuka tab baru | P2 |
| F-P06 | Koreksi usulan ditolak (Update) | Baris usulan `DITOLAK` → klik tombol koreksi | Form "Kirim data indikator" terisi ulang (indikator, tahun, periode, nilai, sumber) dengan catatan "Koreksi usulan #N: …"; halaman menggulir ke form | P1 |
| F-N05 | Kirim wilayah lain | (API-level) Usul dengan `wilayah_kode` ≠ wilayah akun | Ditolak; operator hanya boleh mengusulkan wilayahnya sendiri | P1 |
| F-P07 | Usulan bukan milik sendiri (akses bukti) | (API-level) Operator minta bukti usulan milik operator lain | Ditolak 403 "Bukti bukan milik usulan Anda" | P1 |

---

## Modul G — Verifikator: tinjau & putuskan

Halaman: `#/masuk` sebagai VERIFIKATOR `65` — panel "Antrean verifikasi", modal bukti.

| ID | Skenario | Langkah | Hasil diharapkan | Pr. |
|---|---|---|---|---|
| G-P01 | Antrean verifikasi (Read) | Buka ruang kerja verifikator | Panel "Data masuk dari seluruh wilayah" menampilkan tabel usulan dari seluruh wilayah; pill jumlah "N menunggu" sesuai usulan berstatus MENUNGGU | P1 |
| G-P02 | Lihat bukti sebelum memutus | Klik tombol bukti pada usulan → buka berkas | Modal menampilkan berkas; berkas dapat dibuka di tab baru untuk diperiksa | P1 |
| G-P03 | Setujui usulan | Klik **Setujui** pada usulan | Notifikasi "Usulan disetujui."; status berubah **DISETUJUI**; nilai realisasi tampil di dasbor publik (Capaian/Beranda/detail) | P1 |
| G-P04 | Nilai disetujui masuk fakta publik | Buka halaman Capaian/Beranda sebagai tamu | Nilai indikator + wilayah yang disetujui muncul; tercatat di "Audit nilai" sisi admin | P1 |
| G-P05 | Tolak usulan | Klik **Tolak** → isi alasan pada prompt → konfirmasi | Notifikasi "Usulan ditolak."; status **DITOLAK**; **angka publik tidak berubah** | P1 |
| G-N01 | Tolak tanpa alasan | Klik **Tolak** → biarkan alasan kosong → batal | Proses dibatalkan; status tetap MENUNGGU (alasan wajib untuk penolakan) | P2 |
| G-N02 | Verifikasi usulan sendiri | (API-level) Verifikator memutus usulan yang dia usulkan sendiri | Ditolak 403; tidak seorang pun memverifikasi usulannya sendiri | P1 |
| G-N03 | Verifikator luar provinsi | Login verifikator dengan wilayah ≠ `65` | Antrean kosong (tidak berwenang memutuskan apa pun) | P1 |
| G-N04 | Keputusan ganda | Putus usulan yang sudah diputus | Ditolak 404 "Usulan tidak ditemukan" (hanya usulan menunggu yang bisa diputus) | P2 |
| G-P06 | Admin memantau tanpa memutus | Login ADMIN → panel antrean | ADMIN melihat antrean + bukti tetapi **tidak ada** tombol putus (hanya VERIFIKATOR yang dapat memutuskan) | P1 |

---

## Modul H — Alur ujung-ke-ujung

| ID | Skenario | Langkah | Hasil diharapkan | Pr. |
|---|---|---|---|---|
| H-P01 | Alur penuh terima | Operator `6501` kirim usulan → verifikator setujui → cek publik | Usulan MENUNGGU → DISETUJUI; nilai tampil di dasbor publik; audit nilai mencatat nilai lama → baru dengan sumber | P1 |
| H-P02 | Alur penuh tolak + koreksi | Operator kirim → verifikator tolak (dengan alasan) → operator tekan koreksi → isi ulang → kirim → verifikator setujui | Publik tidak berubah selama DITOLAK; setelah koreksi disetujui nilai baru tampil; riwayat memuat dua usulan | P1 |
| H-P03 | Nilai dilindungi vs unggahan massal | Setelah usulan DISETUJUI, admin unggah Excel dengan angka beda untuk sel yang sama → Setujui & muat | Sel tsb ditandai nilai dilindungi (badge usulan), **tidak** ditimpa; nilai publik tetap dari alur verifikasi | P1 |

---

## Modul I — Kesesuaian UI per peran

Checklist visual & perilaku antarmuka.

| ID | Periksa | Cara uji | Hasil diharapkan | Pr. |
|---|---|---|---|---|
| I-P01 | Panel sesuai peran | Login masing-masing peran | ADMIN: tambah pengguna + daftar akun + unggah Excel + antrean + audit + IndikatorManager. OPERATOR: form kirim + riwayat + alur. VERIFIKATOR: antrean dengan tombol putus | P1 |
| I-P02 | Operator tidak melihat panel admin | Login operator lalu periksa halaman | Tidak ada form tambah akun, daftar akun, unggah Excel, audit, maupun IndikatorManager | P1 |
| I-P03 | Pengunjung tidak masuk ruang kerja | Buka `#/masuk` tanpa login | Hanya form login; tidak ada panel data | P1 |
| I-P04 | Judul tab per keadaan | Periksa judul tab peramban | "Masuk ke SEBATIK" sebelum login; "Ruang Kerja" sesudah login untuk ADMIN, OPERATOR, dan VERIFIKATOR | P3 |
| I-P05 | Notifikasi dua nada | Picu sukses (kirim usulan) dan gagal (login salah) | Sukses: hijau + centang; gagal: peringatan merah + teks; `role="alert"` pada galat login | P2 |
| I-P06 | Tabel dapat digulir | Sempitkan jendela pada panel daftar akun/antrean | Tabel menggelinding horizontal di dalam `table-scroll`, tidak merusak tata letak | P2 |
| I-P07 | Empty state | (Saat daftar kosong, mis. antrean tanpa usulan) | Pesan "Belum ada …" dengan ikon, bukan tabel kosong | P3 |
| I-P08 | Validasi HTML form | Coba kirim form kosong tanpa mengisi field `required` | Peramban menolak kirim dan menandai field wajib | P2 |
| I-P09 | Batasan input | Periksa field tahun (min 2000, max 2045), file bukti (`accept=".pdf,.jpg,.jpeg,.png,.xlsx"`), file Excel | Batasan tampil di atribut form; pemilih berkas menyaring tipe | P3 |
| I-P10 | Navigasi bilah atas | Klik **Masuk** pada navigasi | Halaman `#/masuk` aktif; bilah menandai item aktif | P3 |
| I-P11 | Sesi berakhir | Habiskan token (atau hapus token lewat devtools) lalu aksi | Pesan "Sesi berakhir. Silakan login kembali." dan kembali ke form login | P1 |
| I-P12 | Form indikator: field wajib & edit terkunci | Buka "Tambah indikator" dan "Edit ISV-XXX" | Field wajib bertanda `*`; saat edit identitas indikator terkunci; tombol "Batal" menutup form tanpa menyimpan | P2 |
| I-P13 | Modal aksesibilitas | Buka modal bukti & dialog hapus | Modal punya `role="dialog"`/`alertdialog`; tutup via tombol ×; klik latar menutup modal bukti | P3 |
| I-P14 | Tombol mata aksesibel | Fokus tombol mata sandi | Punya `aria-label` dan `aria-pressed`; status diumumkan pembaca layar | P3 |

---

## 4. Matriks jejak skenario ↔ API ↔ UI

| Modul | Endpoint utama | Panel / halaman UI |
|---|---|---|
| A | `POST /auth/login`, `POST /auth/ganti-password`, `POST /auth/logout`, `POST /auth/refresh` | Form login `#/masuk`, layar "Ganti kata sandi dulu" |
| B | `POST /admin/pengguna`, `GET /admin/pengguna`, `PATCH /admin/pengguna/{id}/status`, `POST /admin/pengguna/{id}/reset-password` | "Tambahkan pengguna", "Ringkasan akses", "Daftar akun dan akses", `PasswordResetModal` |
| C | `GET/POST /admin/indikator`, `GET/PUT/DELETE /admin/indikator/{id}`, `GET /admin/indikator-opsi` | `IndikatorManager` (panel "Daftar indikator") |
| D | `PUT /api/v1/arah-baik/{id}` | **Belum ada UI** — lewat `/api/docs` |
| E | `POST /admin/unggah/pratinjau`, `POST /admin/unggah/{id}/setujui`, `GET /admin/unggah` | `UnggahExcelPanel` |
| F | `POST /admin/usulan`, `GET /admin/usulan`, `GET /admin/usulan/{id}/bukti`, `GET .../bukti/{bukti_id}` | Form "Kirim data indikator", `OperatorFlow`, `SubmissionTable` (riwayat) |
| G | `GET /admin/usulan`, `POST /admin/usulan/{id}/verifikasi`, bukti | `SubmissionTable` dengan `canDecide` (antrean verifikasi) |
| H | Gabungan modul F, G, E | Alur lintas halaman |
| I | — (perilaku UI) | `AdminPage`, `LoginShell`, `Shell`, modal |

## 5. Batas antarmuka yang perlu perhatian

1. **Koreksi arah baik belum ber-UI** (Modul D). `koreksiArahBaik` ada di
   `api/endpoints.js` tetapi tidak dipasang ke komponen; koreksi hanya lewat API.
2. **Filter & pagination indikator hanya di API.** `IndikatorManager` memuat 200
   baris sekali tanpa filter UI, meski `GET /admin/indikator` mendukung `q`,
   kategori, kelompok, tim, sort, dan page.
3. **Tidak ada penghapusan akun** — hanya nonaktifkan (sengaja, sesuai desain).
4. Skala uji negatif berhubungan dengan larangan akses (verifikasi sendiri,
   usulan wilayah lain) hanya bisa diuji lewat API karena UI menutup jalurnya.
## Rujukan operasional

Gunakan [setup pengembangan](../development.md), [API aktual](../api.md), [operasional](../operations.md), [katalog kasus batas](katalog-kasus-batas.md) dan [E2E lokal](e2e-lokal.md). Tabel UAT adalah hasil yang diharapkan, bukan bukti suite telah dijalankan. UI/teks perlu dibandingkan kembali dengan source saat mengeksekusi UAT.

Usulan massal kab/kota merupakan satu berkas/satu keputusan, khusus OPERATOR kab/kota; operator provinsi menggunakan usulan tunggal. Hanya VERIFIKATOR wilayah 65 memutus, ADMIN memantau. Tambahkan pemeriksaan nilai identik tetap melindungi usulan_id/provenans dan periode sah saat keputusan bila periodisitas diubah admin selama usulan menunggu.
