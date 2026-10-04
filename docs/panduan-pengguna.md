# Panduan Pengguna SEBATIK

## 1. Memantau ketersediaan

Buka **Beranda** dan **Indikator** untuk memantau ketersediaan, cakupan wilayah, metadata dan proxy. Pilih wilayah/tahun serta filter yang tersedia pada halaman. Tangkapan di bawah merupakan ilustrasi versi terdahulu; label navigasi aktual mengikuti aplikasi.

![Halaman ketersediaan](images/01-ketersediaan.png)

## 2. Melihat capaian

Buka **Capaian**, pilih indikator, wilayah dan tahun yang tersedia. Detail menampilkan realisasi, baseline, target 2029/2045, progres dan metadata; detail indikator menyediakan tabel/unduhan. Capaian rasio dan progres tracker adalah ukuran berbeda.

![Halaman capaian](images/02-capaian.png)

Status `BELUM_ADA_DATA` dapat berarti realisasi/target sebanding belum tersedia atau arah NAIK/TURUN belum diverifikasi admin. Sistem tidak menggantinya dengan nol persen. Koreksi arah tersedia lewat API admin, belum ada panel UI.

## 3. Menggunakan analitik

Buka **Dasbor Analitik**. Pilih indikator untuk melihat selisih tahunan dan gap target. Korelasi hanya ditampilkan jika tersedia sedikitnya empat pasangan tahun. Required run-rate merupakan ekstrapolasi linear sederhana, bukan proyeksi resmi.

![Halaman analitik](images/03-analitik.png)

## 4. Masuk sesuai peran

Buka **Masuk** lalu gunakan akun ADMIN, OPERATOR atau VERIFIKATOR. Kata sandi awal wajib diganti sebelum pekerjaan; setelah masuk, tautan peran membuka kembali ruang kerja dan Keluar menghapus sesi/cookie.

![Halaman login admin](images/04-admin.png)

## 5. Memperbarui satu nilai

1. OPERATOR memilih indikator untuk wilayah penugasannya; ADMIN dapat mengusulkan dengan wilayah yang dipilih.
2. Isi tahun, jenis realisasi/target, periode bila diminta, nilai, sumber dan catatan, serta unggah bukti wajib.
3. Kirim. Nilai berstatus `MENUNGGU_VERIFIKASI` dan belum tampil publik.
4. VERIFIKATOR wilayah provinsi 65 memeriksa bukti dan memilih `DISETUJUI` atau `DITOLAK` dengan alasan; tidak boleh memutus usulannya sendiri. ADMIN memantau antrean, tidak memutus usulan.
5. Nilai yang disetujui masuk ke fakta publik dan tercatat pada audit log.

## 6. Mengunggah Excel baru

Panel **Unggah Excel indikator** ada di halaman admin, khusus peran ADMIN.

1. Pilih berkas `.xlsx`. Berkas wajib memuat sheet **Basis Data Indikator**
   (tepat 86 baris indikator) dan **Data Target-Realisasi**. Sheet nilai boleh
   terisi sebagian — tidak semua indikator harus punya angka.
2. Tekan **Pratinjau**. Berkas diarsipkan lalu dibandingkan dengan isi basis
   data; belum ada yang berubah pada tahap ini.
3. Periksa empat kartu ringkasan: indikator baru, indikator yang tidak ada di
   berkas, nilai berubah, dan **nilai dilindungi**.
4. Tekan **Setujui & muat** hanya bila pratinjau sudah benar. Sistem memuat
   dataset dalam satu transaksi dan menulis jejak audit.

**Arti "nilai dilindungi".** Angka yang sudah melewati alur usulan operator ->
verifikator dianggap lebih tepercaya daripada isi berkas Excel. Bila berkas
memuat angka berbeda untuk sel yang sama, barisnya ditampilkan terpisah dengan
badge nomor usulan asalnya dan **tidak** ikut ditimpa. Untuk mengubah angka
seperti itu, kirim usulan baru lewat alur verifikasi, bukan lewat unggahan.

Berkas selain `.xlsx` ditolak. `.xls` lama perlu disimpan ulang sebagai
`.xlsx` lebih dulu.

### Pemenuhan Data kabupaten/kota

OPERATOR kab/kota dapat mengunduh template dan mengunggah workbook Pemenuhan Data dengan bukti. Satu berkas menjadi satu usulan/satu keputusan; operator provinsi memakai usulan tunggal. Tinjau status/riwayat, lalu kirim koreksi baru bila ditolak. Nilai belum disetujui tidak tampil publik.

## 7. Mengunduh data

Tombol **Unduh paket data** menghasilkan ZIP berisi CSV seluruh dataset serta katalog metadata dalam XLSX dan PDF. Halaman detail menyediakan unduhan satu indikator.
