# ETL dan pemutakhiran data SEBATIK

## Batas jalur data

Sumber kantor berada di data/raw/ dan hasil privat di data/processed/; tidak ikut Git. Jalur aplikasi memakai 86 ID master tiga digit dan dataset sebatik.database/v1. Pipeline legacy src.etl.pipeline membangun SQLite staging dengan ID dua digit serta menimpa berkas tujuan: jangan arahkan --db ke DB aplikasi. PDF hanya zona sumber, bukan input loader produksi.

Dua jalur produksi memakai validasi_dataset yang sama: CLI rilis terkendali untuk bootstrap/cutover, dan UI admin .xlsx untuk pemutakhiran rutin. UI tidak menerima JSON; CLI menerima JSON terklasifikasi atau Excel lalu menghasilkan dataset. Data hasil transformasi tidak dimasukkan Git; review memeriksa manifest/checksum dan perubahan kontrak melalui kanal internal berakses terbatas.

## Provenans dan parser

Pemetaan baris/kolom/tahun berada di src/etl/config/workbook.yaml (nomor berbasis 1, kolom_akhir inklusif). Urutan sumber legacy: Rakor ISV IUP Kaltara 202607 → Rakor ISV IUP Kaltara 2026 → ISV IUP Kaltara 2026 → ISV IUP Kaltara. Sumber lama hanya mengisi kombinasi indikator/tahun/jenis yang belum terisi; provenans sumber disimpan.

src/etl/common.py: sel kosong, penanda nonnumerik, bool dan NaN menjadi None. Normalisasi menghapus spasi/NBSP dan karakter nonangka; jika titik/koma bersamaan, pemisah paling kanan dianggap desimal; beberapa pemisah sejenis digabung dengan segmen akhir sebagai desimal. Hasil tidak dapat diparse tetap None, tidak nol. Audit memisahkan berhasil/gagal/kosong; formula workbook dibaca data_only sehingga cache Excel harus valid.

Kunci join workbook master Basis Data Indikator dan Data Target-Realisasi adalah (Kategori,Kode Indikator), bukan ID Indikator: penomoran IUP berbeda. Klasifikasi sasaran_visi/misi_agenda/arah_ie/indikator_induk diturunkan oleh src/etl/transform/klasifikasi.py dari kolom C/D serta E/F, bukan duplikasi logika pemanggil. Satuan/periodisitas memakai atribut_indikator.yaml; hanya kolom kosong dilengkapi agar koreksi admin bertahan.

## Metadata dan pemeriksaan manual

src/etl/metadata_pdf.py mencari kartu Buku 1, memasangkan nama dengan skor minimal 85 dan penugasan satu-ke-satu. Skor rendah tidak dipaksakan; fallback BPS Kaltara berasal dari catatan/tautan rujukan. Rumus ekstraksi disimpan sebagai rumus_mentah dengan perlu_verifikasi_manual=TRUE; rumus rusak tidak dianggap formula resmi. Rumus LaTeX turunan tersedia di data/processed/rumus_latex_buku1.json dan dipasang idempoten oleh scripts.perbarui_rumus_latex. Pemeriksaan manual/halaman sumber tetap dipertahankan. Nama PIC hanya tabel privat, tidak ikut ekspor publik.

## Perintah zona sumber

Seluruh keluaran laporan diarahkan eksplisit ke tmp/etl/ yang diabaikan Git, karena default CLI masih menghasilkan docs/01,02,03 historis. Contoh ini bukan prosedur migrasi DB aplikasi:

```sh
mkdir -p tmp/etl
python -m src.etl.audit data/raw/ISV-IUP_Provinsi_Kalimantan_Utara.xlsx --output tmp/etl/audit.md
python -m src.etl.pipeline data/raw/ISV-IUP_Provinsi_Kalimantan_Utara.xlsx --db tmp/etl/staging.db --report tmp/etl/pipeline.md
python -m src.etl.metadata_pdf data/raw/BUKU_1_RPJPN_RPJPD_2025-2045.pdf --db tmp/etl/staging.db --mapping tmp/etl/pemetaan-metadata.csv --report tmp/etl/metadata.md --alignment tmp/etl/penyelarasan.txt
```

Urutan audit → staging → metadata. Periksa anomali angka-teks, pemisah desimal, nama berbeda, merged cells, pasangan metadata dan foreign key. CSV cadangan selalu dibuat; Parquet opsional bila pyarrow tersedia. Jumlah ekstraksi dalam arsip laporan 01–08 adalah historis, bukan hasil rerun.

## Dataset aplikasi dan gerbang mutu

```sh
python -m scripts.kelola_database transformasi data/raw/basis_data_indikator_isv_iup_kaltara.json tmp/etl/sebatik-database.json
python -m scripts.kelola_database excel data/raw/BASIS_DATA_INDIKATOR_ISV-IUP_KALTARA.xlsx tmp/etl/sebatik-database.json
python -m scripts.kelola_database validasi tmp/etl/sebatik-database.json
```

Pilih transformasi JSON atau excel sesuai sumber; keduanya alternatif. Validasi menolak versi salah, master bukan 86 ID unik tiga digit, nama kosong, referensi metadata/fakta di luar master, manifest tidak cocok dan checksum SHA-256 berubah. Fakta boleh parsial bahkan kosong; jangan menambah batas jumlah minimal fakta. Transformasi mengkonsolidasikan nilai sesuai kunci, constraint DB menjaga keunikan tahunan/periodik. dibuat_pada boleh berubah, checksum_data tetap bila isi data sama.

Pengelola memeriksa sumber; pengembang menyiapkan transformasi/tes; reviewer memeriksa perubahan, manifest/checksum; operator produksi melakukan backup/pemuatan. Pengembang tidak memuat produksi dari komputer kerja, operator tidak mengubah dataset sesudah checksum disetujui.

## Pratinjau dan persetujuan

Admin mengunggah .xlsx → arsip bernama unik/checksum → dataset tervalidasi → diff indikator baru/hilang, nilai berubah dan nilai dilindungi → keputusan. Pratinjau tidak mengubah DB produksi. Nilai identik bukan perubahan; loader melewati tulisan identik dan menghitung baris yang benar-benar dimuat. Fakta dengan usulan_id tidak ditimpa, juga saat nilainya sama, agar sumber/provenans tidak hilang.

Persetujuan menerapkan dimensi/metadata/fakta dalam satu transaksi, mencatat snapshot/audit/status. Kegagalan rollback seluruh transaksi; penolakan menyimpan alasan dan tidak mengubah angka publik. Usulan operator belum tampil sebelum DISETUJUI; massal kab/kota memakai satu arsip/satu keputusan dan parse ulang, terpisah dari unggahan master admin.

Pemuatan CLI memakai SEBATIK_DATABASE_URL atau --database-url eksplisit. Jalankan hanya setelah backup dan validasi operator; perintah muat, distribusi ke container, health/indikator/beranda serta restore ada di [operasional](operations.md). [Schema](database.md) dan [aturan analisis](aturan-analisis.md) menjaga wilayah, periode, capaian dan interpretasi.
