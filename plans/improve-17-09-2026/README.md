# Batch improve-17-09-2026

Audit terarah fitur **unggah massal** (unggah Excel admin + import Pemenuhan Data
operator) atas permintaan pemilik repo: "apakah sudah berfungsi?". Hasil audit:
fitur berfungsi end-to-end (dibuktikan dengan berkas nyata di server dev —
termasuk mengubah satu angka, menyetujui, melihatnya di endpoint publik, lalu
mengembalikannya). Dua temuan di bawah ini yang layak diperbaiki; keduanya soal
**ketepatan pratinjau dan koherensi jejak audit**, bukan fitur yang mati.

Commit acuan: `812d698` (2026-09-17). Bukti audit lengkap ada di riwayat sesi;
yang perlu diketahui pelaksana sudah dikutip di tiap plan.

## Urutan eksekusi & status

| Plan | Judul | Prioritas | Usaha | Bergantung pada | Status |
|------|-------|-----------|-------|-----------------|--------|
| [001](001-pratinjau-hanya-laporkan-perubahan-nyata.md) | Pratinjau unggahan hanya melaporkan perubahan yang benar-benar diterapkan | P1 | S–M | — | DONE |
| [002](002-jangan-tulis-ulang-baris-yang-sama.md) | Penerapan unggahan tidak lagi menulis ulang baris yang nilainya sama | P2 | M | 001 | DONE |

Status disimpan di sini **dan** di tabel batch `plans/README.md`; perbarui keduanya.

Status: TODO | IN PROGRESS | DONE | BLOCKED (alasan satu baris) | REJECTED (alasan satu baris).

## Catatan ketergantungan

- 002 sesudah 001: keduanya menyentuh `backend/app/services/unggahan.py` dan tes
  pratinjau di `tests/skenario/test_admin_unggahan.py`, dan 002 memakai nomor
  kasus batas sesudah KB-50 milik 001. Mengerjakan 001 dulu menghindari konflik
  dan menjaga penomoran katalog.
- Keduanya independen dari frontend: bentuk respons API tidak berubah.

## Temuan yang tidak dipilih putaran ini

Jangan diaudit ulang sebagai temuan baru; ini sudah diketahui dan sengaja ditunda.

- **Pelabelan angka riwayat**: `nilai_dimuat` (jumlah upsert) dilabeli "… nilai
  dimuat" tanpa angka "berubah", padahal jalur massal punya `ringkasan.berubah`
  (`backend/app/services/unggahan.py:288-291`, `:341-353`;
  `frontend/src/components/admin/UnggahExcelPanel.jsx:280-287`). Setelah plan 002
  angka itu menjadi "baris yang benar-benar ditulis", sehingga sebagian besar
  kekeliruannya hilang; sisa perbaikan kosmetik.
- **Arsip yatim + polusi folder tes**: `services/unggahan.arsipkan()` berjalan
  sebelum validasi (`backend/app/routers/unggahan.py:42` vs `:44`), sehingga
  berkas yang ditolak 422 tetap tersimpan tanpa baris `unggahan_excel`; folder
  `data/processed/arsip-unggahan/` juga dipakai tes (489 berkas saat audit,
  `backend/app/config.py:45`). Dampak rendah (disk), bukan kebocoran data.
- **Baris basis data yang tidak disebut berkas tidak bisa dilihat admin**:
  setelah plan 001 baris seperti itu tidak lagi muncul sebagai "perubahan" dan
  memang tidak berubah, tetapi pratinjau tidak punya daftar khusus untuknya.
  Menambahkannya butuh kunci respons baru + skema + tampilan; dicatat sebagai
  follow-up di Maintenance notes plan 001.
- **`diverifikasi_pada` untuk baris master**: `upsert` menyamakan
  `diverifikasi_pada` dengan `diperbarui_pada` sehingga baris master (tanpa
  usulan) tetap punya tanggal "terverifikasi". Perilaku ini disengaja untuk
  halaman Validitas dan tidak diubah plan 002 (hanya berhenti bergeser saat
  nilainya sama).

## Lingkup yang belum diaudit

ETL pipeline lama (`src/etl/pipeline.py` + `workbook.yaml`), ekspor
(`/ekspor.*`, `/download/paket.zip`), ketersediaan/bukti di luar alur massal, dan
kinerja pada berkas besar.
