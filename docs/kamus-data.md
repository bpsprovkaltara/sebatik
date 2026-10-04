# Kamus Data SEBATIK

Istilah schema aplikasi terkini. Kolom/constraint otoritatif di backend/app/models dan Alembic; [diagram dan indeks](database.md). Schema legacy staging tidak sama.

## indikator

Satu baris per indikator, PK id_indikator master tiga digit. Kategori/nomor/nama, kode sumber, kelompok/arah pembangunan, sasaran_visi/misi_agenda/arah_ie/indikator_induk/kelompok_makro, satuan, penghasil/KL/OPD/Tim PJK, sumber/frekuensi, status ketersediaan/metadata/verifikasi, periode_data/tahun_terakhir, proxy, tautan dan arah_baik/penanda verifikasi. periodisitas NULL belum ditetapkan (dibaca tahunan), bulan_rilis daftar bulan opsional.

## nilai_indikator

PK id; kunci alami tahunan (id_indikator,wilayah_kode,tahun,jenis) ketika periode NULL, periodik menambah periode 1..N. Dua indeks unik parsial menjaga keduanya. wilayah_kode wajib, 65 provinsi; jenis realisasi/target. nilai Numeric boleh NULL, nilai_teks mempertahankan representasi sumber; sumber menyimpan provenans (alias respons sumber_sheet).

usulan_id terisi berarti asal usulan terverifikasi dan tidak boleh ditimpa unggahan master. status_verifikasi menentukan publikasi; diverifikasi_pada berbeda dari diperbarui_pada (waktu pembaruan dari jalur apa pun). Label periode diturunkan, tidak disimpan; rilis terakhir terverifikasi dipilih untuk tampilan tahunan.

## metadata_indikator

PK/FK indikator; definisi, rumus/rumus_mentah/rumus_latex, interpretasi, sumber/frekuensi/halaman/nama_di_buku1/status_metadata dan perlu_verifikasi_manual. Rumus ekstraksi tidak dianggap terverifikasi hanya karena tersedia.

## wilayah

PK kode, nama/tingkat/parent_kode/aktif. 65 provinsi; 6501 Bulungan, 6502 Malinau, 6503 Nunukan, 6504 Tana Tidung, 6571 Tarakan.

## ketersediaan_wilayah

PK indikator+wilayah, status/sumber/waktu diubah. Klaim eksplisit operator berbeda dari inferensi apakah angka ada.

## penugasan_pic

Nama PIC perorangan dan jenis penugasan, FK indikator. Privat; tidak pada API/ekspor publik.

## snapshot_ketersediaan

Status indikator per tanggal_snapshot, PK indikator+tanggal. Riwayat hanya sejak pencatatan; tidak mengarang masa lalu. Writer staging legacy membuat snapshot saat ekstraksi; jangan menganggap setiap persetujuan master saat ini otomatis menambah snapshot aplikasi.

## pengguna

PK id, username unik, nama, hash Argon2, peran ADMIN/OPERATOR/VERIFIKATOR/PENGUNJUNG, Tim PJK/wilayah, aktif, harus_ganti_password/waktu dibuat. Tidak menyimpan kata sandi polos; hash tidak masuk respons publik.

## usulan_nilai

Antrean angka tunggal: indikator/wilayah/tahun/jenis/periode/nilai/sumber/catatan, pengusul/verifikator, keputusan/alasan/waktu. Hanya VERIFIKATOR provinsi memutus; satu keputusan disetujui memperbarui satu fakta dalam transaksi.

## bukti_dukung

Metadata nama/path/MIME/ukuran/checksum berkas, FK usulan cascade; isi berkas di filesystem. Akses objek dibatasi server.

## usulan_massal dan usulan_massal_bukti

Satu berkas Pemenuhan Data kab/kota menjadi satu usulan/satu keputusan; nilainya tetap dalam arsip untuk parse ulang. Bukti massal memiliki FK dan metadata berkas sendiri. Operator provinsi memakai usulan tunggal.

## log_perubahan dan log_aktivitas

Audit append-only perubahan field/nilai lama-baru/sumber/referensi/catatan, dan audit tindakan administratif. Bukan endpoint publik untuk identitas pribadi.

## unggahan_excel

Arsip unggahan master, checksum SHA-256, status, diff, pengunggah, waktu persetujuan atau alasan/waktu penolakan. Persetujuan menghitung ulang diff terhadap DB terkini dan menyimpan jumlah nilai yang benar-benar dimuat/dilindungi; [ETL](etl.md).
