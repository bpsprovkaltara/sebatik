# Katalog Kasus Batas — Admin & Operator

Sumber resmi kasus batas skenario operasional. Setiap baris `KB-nn` wajib
dibuktikan minimal satu tes ber-penanda `@pytest.mark.kasus("KB-nn")`, dan
setiap penanda wajib ada di sini — `tests/unit/test_katalog_kasus.py`
menegakkannya dua arah. Cari tes sebuah kasus dengan
`grep -rn 'kasus("KB-07"' tests`.

Tanda: **A** tes sudah ada sebelum katalog · **B** tes baru · **P** perbaikan + tes baru.

## Akun & sesi (Admin)

| ID | Kasus | Harapan | |
|---|---|---|---|
| KB-01 | Buat operator di wilayah kabupaten/kota | 200; akun baru `harus_ganti_password` | B |
| KB-03 | Buat verifikator di luar `65` | 422 | B |
| KB-04 | Buat akun ber-peran `PENGUNJUNG` atau peran asing | 422 | P |
| KB-05 | Wilayah tidak ada / nonaktif | 422 | B |
| KB-06 | Username ganda | 409; beda huruf besar-kecil = akun berbeda (dikunci) | B |
| KB-07 | Sandi awal < 12 karakter | 422 | B |
| KB-08 | Akun dinonaktifkan saat masih login | Token akses 401, penyegaran 401, login 401; diaktifkan lagi → bisa login | B |
| KB-09 | Admin menonaktifkan dirinya / admin lain | 422 / boleh | B |
| KB-10 | Reset sandi oleh admin | Sandi lama gagal; bendera wajib-ganti; semua rute 403 kecuali `ganti-password` | A+B |
| KB-11 | Ganti sandi ke sandi yang sama | 422 | P |
| KB-12 | Ganti sandi dengan sandi lama salah | 401 | B |
| KB-13 | Ubah status / reset sandi akun yang tidak ada | 404 | B |

## Indikator (Admin)

| ID | Kasus | Harapan | |
|---|---|---|---|
| KB-14 | ID tak konsisten / ID ganda / klasifikasi di luar master | 422 / 409 / ditolak | A |
| KB-15 | Periodisitas atau bulan rilis tidak sah | 422 | A |
| KB-16 | Hapus tanpa konfirmasi | Ditolak | A |
| KB-17 | Hapus saat ada usulan tunggal `MENUNGGU_VERIFIKASI` | 409, pesan menyebut jumlahnya | P |
| KB-18 | Hapus saat ada usulan massal menunggu yang memuat indikator itu | 409 | P |
| KB-19 | Hapus setelah antrean diputus | Nilai & usulan terhapus; `log_perubahan` tetap (id dikosongkan) | A |
| KB-20 | Koreksi arah baik | `NAIK`/`TURUN` → terverifikasi & tercatat di log; huruf kecil/asing 422; id tak ada 404 | B |
| KB-21 | Periodisitas diubah saat usulan berperiode masih menunggu | Setujui 409; tolak tetap bisa | P |

## Unggahan Excel (Admin)

| ID | Kasus | Harapan | |
|---|---|---|---|
| KB-22 | Bukan `.xlsx` / `.xls` lama / teks berganti nama | 422 | A |
| KB-23 | Berkas > 30 MB | 413 | B |
| KB-24 | Disetujui dua kali | 404 | A |
| KB-25 | Tolak unggahan | Alasan wajib; status `DITOLAK`; angka tak berubah; setujui sesudahnya 404 | P |
| KB-26 | Dua pratinjau menunggu, yang lebih baru disetujui | Yang lama `DITOLAK` "Digantikan unggahan #N" dan tak bisa disetujui | P |
| KB-27 | Nilai hasil verifikasi saat unggahan | Tidak ditimpa | A |
| KB-50 | Baris basis data tidak disebut berkas unggahan | Tidak muncul di `nilai_berubah`; penerapan tidak menghapusnya | A |
| KB-51 | Menyetujui ulang berkas dengan nilai identik | `nilai_dimuat` = 0; `diperbarui_pada`/`diverifikasi_pada` tidak bergeser; tak ada log baru | A |

## Usulan tunggal (Operator, Admin)

| ID | Kasus | Harapan | |
|---|---|---|---|
| KB-28 | Operator kirim realisasi & target; `wilayah_kode` lain di form | `MENUNGGU_VERIFIKASI`; wilayah terkunci ke wilayahnya | B |
| KB-29 | Bukti: tidak ada / format salah / > 10 MB / beberapa sekaligus | 422 / 422 / 413 / diterima | A+B |
| KB-30 | Nama berkas bukti berisi `../` | Tidak menembus direktori bukti | A |
| KB-31 | MIME klien tidak cocok dengan isi | Diterima, disajikan dengan `nosniff` (dikunci) | B |
| KB-32 | Aturan periode (target berperiode, realisasi berkala tanpa periode, di luar rentang, tahunan berperiode) | 422 | A |
| KB-33 | `nilai` = `nan` / `inf` / `1e309` | 422 | P |
| KB-34 | `tahun` < 2000 atau > 2045 | 422 | P |
| KB-35 | Indikator tidak ada / belum terverifikasi | 404 / diterima (dikunci) | B |
| KB-36 | Dua usulan menunggu untuk kunci yang sama | Keputusan terakhir menang; log mencatat keduanya | B |
| KB-37 | Operator membuka usulan/bukti operator lain; operator mencoba memutus | 403 | A+B |
| KB-38 | Admin mengusulkan tanpa `wilayah_kode`; admin mencoba memutus | 422 / 403 | A+B |
| KB-39 | Setuju = tepat satu baris; tolak tak mengubah angka publik; tak bisa diputus ulang | Sesuai | A |

## Usulan massal (Operator)

| ID | Kasus | Harapan | |
|---|---|---|---|
| KB-40 | Template | Hanya operator; berisi sheet wilayahnya | A |
| KB-02 | Operator provinsi (`65`) meminta template / mengunggah usulan massal | 422; usulan tunggalnya tetap diterima | P |
| KB-41 | Tanpa bukti / bukan `.xlsx` / > 30 MB | 422 / 422 / 413 | A+B |
| KB-42 | Sheet wilayah lain / berkas kosong / indikator asing | 422 | A |
| KB-43 | Sel teks `nan`/`inf` / sel galat `#DIV/0!` | 422 / 422 | P+B |
| KB-44 | Tolak tanpa alasan / keputusan kedua | 422 / 404; angka tak berubah | A |
| KB-45 | Batch kedua mengoreksi batch pertama | Sesuai | A |
| KB-46 | Batch menimpa nilai wilayah dari usulan tunggal | Nilai batch berlaku; diff menampilkan asal `usulan#N` (dikunci) | B |
| KB-47 | Operator membuka batch operator lain | 403 | A |

## Alur lintas peran

| ID | Kasus | Harapan | |
|---|---|---|---|
| KB-48 | Admin buat operator → operator ganti sandi → kirim usulan → verifikator setuju | `nilai_tahun` detail capaian wilayah (`GET /capaian-explorer/{id}?wilayah_kode=…&tahun=…`) memuat angkanya. Ekspor CSV hanya memuat angka provinsi, jadi tidak dipakai | B |
| KB-49 | Usulan ditolak | Operator melihat `DITOLAK` + alasan; angka publik tetap | B |
| KB-52 | Ganti sandi dengan `password_ulang` ≠ `password_baru` | 422 "Konfirmasi kata sandi baru belum sama." (server, bukan hanya UI) | B |
