# API SEBATIK

## Ringkasan

Base URL lokal http://localhost:8000, prefix /api/v1. JSON mengikuti response_model bernama di backend/app/schemas/; file unduhan memakai respons stream/file. Swagger /api/docs dan OpenAPI /api/openapi.json berasal dari main.py. Rute di bawah diturunkan dari decorator router; sumber tetap kode dan OpenAPI aplikasi yang berjalan.

Pagination daftar indikator memakai data, total, page, page_size. ID master tiga digit (ISV-001/IUP-001), bukan ID legacy dua digit. Alias publik opd_penanggung_jawab dan sumber_sheet sengaja dipertahankan walau kolom DB berbeda.

## Autentikasi

POST /auth/login memakai form OAuth2 username/password. Respons: {"access_token":"<token>","token_type":"bearer","peran":"OPERATOR","harus_ganti_password":true}; token refresh tidak dalam JSON, hanya cookie httpOnly. Token akses HS256, TTL default 2 jam; refresh 24 jam, SameSite strict, path /api/v1/auth, secure di produksi. Kirim Authorization: Bearer <token>. api/client.js menyegarkan sekali pada 401 lalu mengulang; logout lewat keluarSesi.

Akun nonaktif/token tidak valid ditolak 401. Peran tidak cocok/kewajiban ganti sandi ditolak 403; ganti-password diizinkan untuk akun internal yang wajib mengganti. Panjang sandi 12–128 karakter. `POST /auth/ganti-password` wajib menerima `password_ulang` yang sama dengan `password_baru`; beda konfirmasi ditolak 422. Login dibatasi setelah 5 kegagalan/menit per IP+username, 429 pada percobaan berikutnya; batas masih memori per proses.

ADMIN mengelola akun/master/upload dan dapat mengusulkan/melihat data. OPERATOR hanya mengusulkan wilayahnya dan melihat usulan miliknya. Hanya VERIFIKATOR berwilayah 65 yang memutus usulan tunggal/massal; larangan keputusan diri tetap berlaku. Nama prefix /admin/usulan tidak berarti hanya ADMIN. PENGUNJUNG membaca publik.

```sh
curl --fail http://localhost:8000/api/v1/health
curl --fail 'http://localhost:8000/api/v1/indikator?page=1&page_size=20'
```

Contoh schema daftar: {"data":[],"total":0,"page":1,"page_size":20}; contoh kosong hanya menunjukkan bentuk kontrak, bukan isi master produksi.

## Health dan observability

GET /api/v1/health mengembalikan {"status":"ok"}, dipakai Docker healthcheck. Ini pemeriksaan handler layanan, bukan bukti seluruh dataset/backup sehat. Periksa /indikator, /beranda serta log aplikasi untuk kesiapan data. Audit administratif GET /admin/log hanya ADMIN; jangan memasukkan token/sandi/PIC pada log publik.

## Sesi

| Method | Path | Schema respons |
|---|---|---|
| POST | `/api/v1/auth/login` | TokenResponse |
| POST | `/api/v1/auth/refresh` | TokenResponse |
| POST | `/api/v1/auth/logout` | StatusResponse |
| GET | `/api/v1/auth/saya` | ProfilResponse |
| POST | `/api/v1/auth/ganti-password` | StatusResponse |

## Data publik

| Method | Path | Schema respons |
|---|---|---|
| GET | `/api/v1/beranda` | BerandaResponse |
| GET | `/api/v1/capaian` | DaftarCapaianResponse |
| GET | `/api/v1/capaian-explorer` | PilihanCapaianResponse |
| GET | `/api/v1/capaian-explorer/{id_indikator}` | DetailCapaianResponse |
| GET | `/api/v1/indikator-explorer` | ExplorerResponse |
| GET | `/api/v1/indikator-explorer/{id_indikator}` | ExplorerDetailResponse |
| GET | `/api/v1/indikator` | DaftarIndikatorResponse |
| GET | `/api/v1/indikator/{id_indikator}/detail` | DetailIndikatorResponse |
| GET | `/api/v1/beranda-indikator/{id_indikator}/metadata` | MetadataResponse |
| PUT | `/api/v1/arah-baik/{id_indikator}` | ArahBaikResponse |
| GET | `/api/v1/insight` | InsightResponse |
| GET | `/api/v1/validitas` | ValiditasResponse |
| GET | `/api/v1/wilayah` | DaftarWilayah |

GET bersifat publik (validitas membaca profil opsional); PUT /arah-baik khusus ADMIN, form arah_baik NAIK/TURUN dan menandai verifikasi. Filter wilayah/tahun harus memakai kode/parameter router; jangan mencampur seri antarwilayah. Daftar capaian memerlukan arah terverifikasi, sedangkan tracker detail menghitung progres baseline-target; [aturan analisis](aturan-analisis.md).

## Analitik

| Method | Path | Schema respons |
|---|---|---|
| GET | `/api/v1/analitik/selisih/{id_indikator}` | SelisihResponse |
| GET | `/api/v1/analitik/peringkat` | PeringkatResponse |
| GET | `/api/v1/analitik/gap/{id_indikator}` | GapResponse |
| GET | `/api/v1/analitik/multi` | MultiResponse |
| GET | `/api/v1/analitik/korelasi` | KorelasiResponse |

Multi memakai parameter ids berulang, maksimal empat. Korelasi memakai x/y; n < 4 disembunyikan, nonkausal. Gap pada indikator tanpa realisasi mengirim status/disclaimer dengan exclude_unset, bukan menambah semua field NULL. [Formula](aturan-analisis.md).

## Ekspor

| Method | Path | Schema respons |
|---|---|---|
| GET | `/api/v1/ekspor.csv` | unduhan |
| GET | `/api/v1/ekspor.xlsx` | unduhan |
| GET | `/api/v1/indikator/{id_indikator}/unduh.csv` | unduhan |
| GET | `/api/v1/download/paket.zip` | unduhan |

## Administrasi

| Method | Path | Schema respons |
|---|---|---|
| POST | `/api/v1/admin/pengguna` | PenggunaDibuatResponse |
| GET | `/api/v1/admin/pengguna` | DaftarAkunResponse |
| PATCH | `/api/v1/admin/pengguna/{pengguna_id}/status` | StatusResponse |
| POST | `/api/v1/admin/pengguna/{pengguna_id}/reset-password` | StatusResponse |
| GET | `/api/v1/admin/log` | LogResponse |
| GET | `/api/v1/admin/indikator` | DaftarIndikatorAdminResponse |
| GET | `/api/v1/admin/indikator-opsi` | OpsiFormIndikatorResponse |
| GET | `/api/v1/admin/indikator/{id_indikator}` | IndikatorAdminDetailResponse |
| POST | `/api/v1/admin/indikator` | IndikatorDibuatResponse |
| PUT | `/api/v1/admin/indikator/{id_indikator}` | StatusResponse |
| DELETE | `/api/v1/admin/indikator/{id_indikator}` | StatusResponse |

Semua rute ADMIN. Form create/update indikator memakai kategori/nomor yang konsisten dengan PK; PK tidak dapat diubah. Kosong pada angka opsional diparse sebagai None. Indikator bernilai tidak boleh dihapus. Akun dinonaktifkan, tidak dihapus; respons tidak memuat password_hash. VERIFIKATOR wajib wilayah 65, OPERATOR wajib wilayah penugasan.

## Unggahan master

| Method | Path | Schema respons |
|---|---|---|
| POST | `/api/v1/admin/unggah/{unggahan_id}/setujui` | StatusResponse |
| POST | `/api/v1/admin/unggah/{unggahan_id}/tolak` | StatusResponse |
| GET | `/api/v1/admin/unggah` | RiwayatUnggahanResponse |
| POST | `/api/v1/admin/unggah/pratinjau` | PratinjauResponse |

Semua ADMIN. Multipart file .xlsx, maksimal default 30 MiB, format/signature diperiksa; galat dataset 422. Pratinjau mengarsipkan/checksum/diff, tidak memuat produksi. Setujui parse ulang dan validasi arsip; konflik 409, unggahan tidak menunggu 404; keputusan atomik. Tolak memerlukan alasan. Fakta ber-usulan_id dilindungi termasuk nilai identik; [ETL](etl.md).

## Usulan tunggal

| Method | Path | Schema respons |
|---|---|---|
| GET | `/api/v1/admin/usulan` | DaftarUsulanResponse |
| GET | `/api/v1/admin/usulan/{usulan_id}/bukti` | DaftarBuktiResponse |
| GET | `/api/v1/admin/usulan/{usulan_id}/nilai-saat-ini` | NilaiSaatIniResponse |
| GET | `/api/v1/admin/usulan/{usulan_id}/bukti/{bukti_id}` | unduhan |
| POST | `/api/v1/admin/usulan/{usulan_id}/verifikasi` | StatusResponse |
| POST | `/api/v1/admin/usulan` | UsulanDibuatResponse |

POST multipart: id_indikator, tahun, jenis realisasi/target, nilai, sumber, opsional periode/catatan/wilayah_kode, list bukti. ADMIN/OPERATOR boleh mengusulkan; operator tidak memilih wilayah lain. Bukti wajib, default maksimum 10 MiB per berkas; format PDF/JPEG/PNG/XLSX diverifikasi service. Angka/tahun/periode diperiksa sesuai periodisitas. GET/bukti untuk ADMIN/OPERATOR/VERIFIKATOR dengan akses objek; operator hanya miliknya. GET/nilai-saat-ini khusus VERIFIKATOR provinsi mengembalikan `nilai` dan `nilai_teks` dari fakta disetujui pada indikator, wilayah, tahun, jenis, dan periode yang sama persis; keduanya NULL bila belum ada. Verifikasi hanya VERIFIKATOR berwilayah 65, form status DISETUJUI/DITOLAK dan alasan penolakan, tidak diri sendiri; status/audit/satu fakta dalam satu transaksi.

## Usulan massal

| Method | Path | Schema respons |
|---|---|---|
| GET | `/api/v1/usulan-massal/template` | unduhan |
| GET | `/api/v1/usulan-massal` | DaftarMassalResponse |
| GET | `/api/v1/usulan-massal/{massal_id}` | DetailMassalResponse |
| GET | `/api/v1/usulan-massal/{massal_id}/bukti` | DaftarBuktiMassalResponse |
| GET | `/api/v1/usulan-massal/{massal_id}/bukti/{bukti_id}` | unduhan |
| POST | `/api/v1/usulan-massal/{massal_id}/verifikasi` | StatusResponse |
| POST | `/api/v1/usulan-massal` | MassalDibuatResponse |

Template/POST hanya OPERATOR kabupaten/kota; operator provinsi ditolak 422 dan memakai usulan tunggal. Workbook Pemenuhan Data memakai sheet wilayah sendiri dan header konfigurasi bersama template/parser. Satu arsip, satu diff, satu keputusan, bukti wajib. ADMIN/OPERATOR/VERIFIKATOR boleh melihat sesuai objek; hanya VERIFIKATOR provinsi memutus. Isi tetap di arsip, diparse ulang saat keputusan dan diterapkan atomik, tidak fan-out ke usulan_nilai.

## Referensi

[Database](database.md), [arsitektur](architecture.md), [ETL](etl.md), [skenario peran](pengujian/skenario-operasional.md). Sumber kontrak: backend/app/routers/, schemas/, tests/api/test_kontrak.py dan test_kontrak_openapi.py. Galat HTTP memakai detail FastAPI; 404 objek tidak ada, 422 input/dataset salah, 409 konflik keadaan, selain 401/403/429 di atas.
