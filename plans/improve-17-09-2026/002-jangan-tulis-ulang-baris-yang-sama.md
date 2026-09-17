# Plan 002: Penerapan unggahan tidak lagi menulis ulang baris yang nilainya sama

> **Executor instructions**: Ikuti plan ini langkah demi langkah. Jalankan setiap
> perintah verifikasi dan pastikan hasilnya sesuai sebelum lanjut. Bila salah
> satu kondisi di bagian "STOP conditions" terjadi, berhenti dan lapor — jangan
> berimprovisasi. Setelah selesai, perbarui baris status plan ini di
> `plans/README.md`.
>
> **Drift check (jalankan lebih dulu)**:
> `git diff --stat 812d698..HEAD -- backend/app/repositories/nilai.py src/etl/database.py backend/app/services/usulan_massal.py tests/skenario/test_admin_unggahan.py`
> Bila ada berkas dalam lingkup yang berubah sejak plan ini ditulis, bandingkan
> kutipan "Current state" dengan kode terbaru sebelum melanjutkan; bila tidak
> cocok, anggap sebagai STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: MED (menyentuh jalur tulis nilai yang dipakai seed, CLI, verifikasi, dan unggahan)
- **Depends on**: `plans/improve-17-09-2026/001-pratinjau-hanya-laporkan-perubahan-nyata.md` (keduanya menyentuh `services/unggahan.py` dan tes pratinjau; kerjakan 001 lebih dulu agar konflik kecil)
- **Category**: bug (koherensi audit)
- **Planned at**: commit `812d698`, 2026-09-17

## Why this matters

Setiap penerapan unggahan menulis ulang seluruh baris dataset lewat
`repo_nilai.upsert()`, yang selalu menetapkan `sumber`, `status_verifikasi`,
`diverifikasi_pada`, dan `diperbarui_pada`. Akibatnya, menyetujui unggahan yang
nilainya sama persis dengan basis data tetap mengubah 665 baris: `sumber` berganti
menjadi nama berkas, dan kedua jejak waktu bergeser ke saat persetujuan —
sementara `log_perubahan` mencatat **nol** perubahan (log hanya ditulis untuk nilai
yang berbeda). Halaman Validitas (kolom "Update" dan "Terverifikasi") karena itu
menampilkan waktu unggahan massal seolah-olah nilai indikator baru diperbarui,
dan angka riwayat "665 nilai dimuat" muncul walau tidak ada satu nilai pun
berubah. Jejak audit jadi tidak koheren dengan tampilan, tepat di halaman yang
gunanya membuktikan data.

Setelah plan ini, baris yang isinya sama tidak ditulis ulang: jejak waktu tidak
bergeser, angka "nilai dimuat" berarti jumlah baris yang benar-benar ditulis, dan
`log_perubahan` tetap kosong saat memang tidak ada perubahan.

## Current state

Berkas dan perannya:

- `backend/app/repositories/nilai.py:302-356` — `upsert()`: satu-satunya jalur
  tulis baris fakta; selalu menimpa seluruh kolom.
- `src/etl/database.py:291-377` — `muat_dataset()`: pemanggil utama `upsert`
  (dipakai seed CLI, `scripts/kelola_database.py`, dan `services/unggahan.terapkan`),
  dan pencatat angka `berubah["nilai_indikator"]`.
- `backend/app/services/unggahan.py:214-309` — `terapkan()`: menyetujui unggahan,
  memanggil `muat_dataset`, lalu menyimpan angka `diterapkan` ke riwayat.
- `backend/app/services/usulan_massal.py:263-291` — `_terapkan()`: jalur tulis
  operator; mencatat `log_perubahan` untuk **setiap** baris dataset.
- `backend/app/services/validitas.py:101-108` — konsumen tampilan:
  `validasi`, `diperbarui_pada`, `update` dibaca dari kolom yang digeser tadi.
- `tests/skenario/benih.py:136-152` — benih skenario. Baris yang dipakai tes di
  plan ini: `ISV-001/2024/realisasi = 101.0` dengan `sumber="benih skenario"`,
  `usulan_id=None`, `nilai_teks=None`, `satuan_catatan=None`
  (`tests/skenario/benih.py:146`).
- `tests/skenario/test_admin_unggahan.py` — pola tes skenario admin (fixture
  `dunia`, aktor `admin`, helper `harus`), termasuk KB-25 di baris 26-51.
- `tests/api/test_unggahan.py:84-107` — tes kontrak persetujuan; baris 105
  memakai `catatan["nilai_dimuat"] >= 1`.
- `tests/integrasi/test_repositories.py` — rumah tes repository (punya fixture
  sesi; ikuti pola tes `upsert` di dalamnya).

Bukti terukur dari basis data dev (audit 2026-09-17): setelah menyetujui berkas
kanonik yang isinya identik, snapshot `nilai_indikator` menunjukkan **665 baris**
berubah, dan satu-satunya field yang berbeda adalah `sumber`
(`seed_awal:BASIS_DATA_INDIKATOR_ISV-IUP_KALTARA.xlsx` → `BASIS_DATA_INDIKATOR_ISV-IUP_KALTARA.xlsx`)
dan `diperbarui_pada` (juga `diverifikasi_pada`); sementara
`select count(*) from log_perubahan where sumber_perubahan='unggah'` = **0**.

Kode saat ini, `backend/app/repositories/nilai.py:326-356`:

```python
    stmt = select(NilaiIndikator).where(
        NilaiIndikator.id_indikator == id_indikator,
        NilaiIndikator.wilayah_kode == wilayah_kode,
        NilaiIndikator.tahun == tahun,
        NilaiIndikator.jenis == jenis,
        NilaiIndikator.periode.is_(None) if periode is None else NilaiIndikator.periode == periode,
    )
    baris = session.scalars(stmt).first()
    nilai_lama = baris.nilai if baris else None

    if baris is None:
        baris = NilaiIndikator(...)
        session.add(baris)

    baris.nilai = nilai
    baris.nilai_teks = nilai_teks
    baris.satuan_catatan = satuan_catatan
    baris.sumber = sumber
    baris.usulan_id = usulan_id
    baris.status_verifikasi = status_verifikasi
    baris.diverifikasi_pada = diverifikasi_pada or datetime.now(UTC)
    baris.diperbarui_pada = baris.diverifikasi_pada
    return baris, nilai_lama
```

Loop nilai di `src/etl/database.py:341-377` (perhatikan urutan pagar: baris
terverifikasi dilewati lebih dulu, lalu penghapusan teks tahunan, lalu upsert):

```python
        if lewati_nilai is not None and kunci in lewati_nilai:
            berubah["nilai_dilewati"] += 1
            continue
        ada = repo_nilai.ambil_baris(session, ...)
        if ada is not None and ada.usulan_id is not None:
            berubah["nilai_dilewati"] += 1
            continue
        if kolom.get("periode") is not None:
            repo_nilai.hapus_teks_tahunan_master(session, ...)
        repo_nilai.upsert(session, **kolom)
        berubah["nilai_indikator"] += 1
```

Jalur operator, `backend/app/services/usulan_massal.py:267-291` (mencatat log
tanpa memeriksa apakah nilainya berubah):

```python
    for baris in dataset["nilai"]:
        field = "nilai:{tahun}:{jenis}".format(tahun=baris["tahun"], jenis=baris["jenis"])
        _, nilai_lama = repo_nilai.upsert(session, ...)
        repo_tata_kelola.catat_perubahan(
            session,
            ...
            nilai_lama=None if nilai_lama is None else str(nilai_lama),
            nilai_baru=str(baris["nilai"]),
            sumber_perubahan=SUMBER_PERUBAHAN,
            referensi_id=str(massal.id),
        )
```

Konvensi repo yang berlaku:

- Komentar/nama berbahasa Indonesia; komentar menjelaskan **mengapa**.
- `AGENTS.md`: satu transaksi per keputusan; nilai hasil verifikasi
  (`usulan_id` terisi) tidak pernah ditimpa unggahan massal — aturan ini tidak
  boleh berubah.
- Kasus batas resmi dicatat di `docs/pengujian/katalog-kasus-batas.md` dan
  tesnya ditandai `@pytest.mark.kasus("KB-nn")`; nomor terakhir terpakai:
  **KB-50 akan dipakai plan 001** — pakai **KB-51** di sini dan periksa dulu
  apakah 001 sudah mendarat.
- Kolom `nilai` bertipe `Numeric(20, 6, asdecimal=False)`
  (`backend/app/models/indikator.py:164`) sehingga ORM mengembalikan `float` —
  perbandingan angka boleh langsung `!=`, tetapi **jangan** membandingkan
  hasil ORM dengan `Decimal`.

## Commands you will need

Dijalankan dari akar repositori; venv mesin ini `.venv-sebatik/bin/python`.

| Purpose | Command | Expected on success |
|---|---|---|
| Tes terarah | `.venv-sebatik/bin/python -m pytest tests/skenario/test_admin_unggahan.py tests/integrasi/test_repositories.py tests/api/test_unggahan.py tests/integrasi/test_service_validitas.py tests/integrasi/test_alur_verifikasi.py tests/skenario/test_operator_massal.py -q` | semua lulus |
| Tes penuh | `.venv-sebatik/bin/python -m pytest -q` | lulus; baseline 765 lulus, 3 dilewati |
| Lint/format/tipe | `.venv-sebatik/bin/ruff check . && .venv-sebatik/bin/ruff format --check . && .venv-sebatik/bin/mypy backend src` | exit 0 |

Catatan: `rtk ...` di mesin ini memangkas keluaran perintah — pakai `grep`,
`/usr/bin/curl`, dan perintah langsung.

## Scope

**In scope** (hanya berkas ini):

- `backend/app/repositories/nilai.py` — predikat baru + pagar di `upsert`
- `src/etl/database.py` — lewati upsert tanpa perubahan & jangan hitung
- `backend/app/services/usulan_massal.py` — jangan catat log tanpa perubahan
- `tests/skenario/test_admin_unggahan.py` (tes baru)
- `tests/integrasi/test_repositories.py` (tes baru untuk predikat)
- `tests/unit/test_katalog_kasus.py` — hanya konstanta jumlah kasus pada
  `test_katalog_memuat_N_kasus` (50 → 51 setelah KB-51 ditambahkan); tes itu
  sengaja mengunci jumlah kasus, jadi menambah KB wajib menaikkannya.
- `docs/pengujian/katalog-kasus-batas.md` (baris KB-51)

**Out of scope** (jangan disentuh):

- `backend/app/services/unggahan.py` — sudah dikerjakan plan 001; `terapkan()`
  tetap boleh memanggil `catat_perubahan` seperti sekarang (loop itu sudah
  membandingkan nilai lama vs baru dan tidak mencatat apa pun saat sama).
- `backend/app/schemas/*`, kontrak OpenAPI, dan frontend: **bentuk respons tidak
  berubah**; hanya angka `nilai_dimuat` yang menjadi lebih kecil (dan lebih
  benar). Label "… nilai dimuat" di `UnggahExcelPanel.jsx:280-287` tidak perlu
  diganti.
- `backend/app/services/validitas.py` — hanya pembaca.
- Migrasi/Alembic — tidak ada perubahan skema.
- Aturan perlindungan `usulan_id`: jangan diubah, jangan diperluas.

## Git workflow

- Repo berkomitmen langsung di `main`; pesan berbahasa Indonesia, mis.
  `fix: jangan tulis ulang jejak waktu nilai yang isinya sama saat unggah`.
- Satu commit untuk perubahan + tesnya.
- **Jangan push / buka PR** kecuali operator memintanya.

## Steps

### Step 1: Tambahkan predikat "tidak berubah" di repository

Di `backend/app/repositories/nilai.py`, tepat sebelum `upsert` (sekitar baris 302),
tambahkan konstanta kolom yang dibandingkan dan fungsinya:

```python
# Kolom yang menentukan apakah sebuah baris fakta benar-benar berubah.
# Jejak waktu (`diverifikasi_pada`, `diperbarui_pada`) sengaja TIDAK ikut: ia
# yang justru tidak boleh bergeser saat isinya sama.
KOLOM_PERUBAHAN_NILAI = ("nilai", "nilai_teks", "satuan_catatan", "sumber", "usulan_id", "status_verifikasi")


def nilai_tidak_berubah(baris: NilaiIndikator, kolom: dict[str, Any]) -> bool:
    """True bila seluruh kolom yang dimuat sudah sama dengan yang tersimpan.

    Dipakai `upsert` dan `muat_dataset`: baris yang isinya sama tidak ditulis
    ulang, supaya `diperbarui_pada`/`diverifikasi_pada` tidak menampilkan
    pembaruan palsu di halaman Validitas dan angka "nilai dimuat" hanya
    menghitung baris yang benar-benar ditulis.
    """
    return all(getattr(baris, nama) == kolom.get(nama) for nama in KOLOM_PERUBAHAN_NILAI)
```

Sisipkan `Any` pada impor `typing` bila belum ada.

**Verify**: `.venv-sebatik/bin/ruff check backend/app/repositories/nilai.py && .venv-sebatik/bin/mypy backend/app/repositories/nilai.py` → exit 0.

### Step 2: Pagar di `upsert`

Di `upsert`, tepat setelah `nilai_lama = baris.nilai if baris else None`
(baris 334) dan **sebelum** pembuatan baris baru, sisipkan:

```python
    kolom_baru = {
        "nilai": nilai,
        "nilai_teks": nilai_teks,
        "satuan_catatan": satuan_catatan,
        "sumber": sumber,
        "usulan_id": usulan_id,
        "status_verifikasi": status_verifikasi,
    }
    # Baris yang isinya sama persis tidak ditulis ulang: kalau tidak, setiap
    # unggahan menaikkan `diperbarui_pada` 665 baris sekaligus tanpa satu nilai
    # pun berubah (dan tanpa satu baris pun di `log_perubahan`).
    if baris is not None and nilai_tidak_berubah(baris, kolom_baru):
        return baris, nilai_lama
```

Perbarui docstring `upsert`: tambahkan satu kalimat bahwa baris yang tidak
berubah dikembalikan apa adanya tanpa ditulis.

**Verify**: `.venv-sebatik/bin/python -m pytest tests/integrasi -q` → semua lulus
(perhatikan `tests/integrasi/test_service_validitas.py` dan
`tests/integrasi/test_alur_verifikasi.py`).

### Step 3: `muat_dataset` jangan menghitung baris yang tidak ditulis

Di `src/etl/database.py` loop nilai (baris 341-377), ubah urutannya menjadi:

```python
        if ada is not None and ada.usulan_id is not None:
            berubah["nilai_dilewati"] += 1
            continue
        if kolom.get("periode") is not None:
            repo_nilai.hapus_teks_tahunan_master(
                session,
                id_indikator=kolom["id_indikator"],
                wilayah_kode=kolom["wilayah_kode"],
                tahun=kolom["tahun"],
                jenis=kolom["jenis"],
            )
        if ada is not None and repo_nilai.nilai_tidak_berubah(ada, kolom):
            # Tidak ada yang ditulis: jangan dihitung "dimuat".
            continue
        repo_nilai.upsert(session, **kolom)
        berubah["nilai_indikator"] += 1
```

Urutannya load-bearing: pagar `usulan_id` tetap paling dulu, dan
`hapus_teks_tahunan_master` harus tetap berjalan **sebelum** pagar no-op. Sel
teks tahunan dihapus begitu rilis periodenya dimuat, dan diff plan 001
(`kunci_yang_dihapus`) memakai syarat "ada rilis periode di berkas", bukan
syarat "nilai rilis itu berubah". Kalau pagar no-op ditaruh lebih dulu, pratinjau
akan menjanjikan penghapusan yang tidak terjadi. Baris yang dilewati karena
isinya sama **tidak** masuk `berubah["nilai_dilewati"]` (kunci itu khusus
perlindungan `usulan_id`).

Perbarui docstring `muat_dataset` satu kalimat: `berubah["nilai_indikator"]`
berarti baris yang benar-benar ditulis, bukan baris yang dibaca dari dataset.

**Verify**: `.venv-sebatik/bin/python -m pytest tests/api/test_unggahan.py tests/skenario/test_admin_unggahan.py -q` → semua lulus.

### Step 4: Jalur operator jangan mencatat log tanpa perubahan

Di `backend/app/services/usulan_massal.py` `_terapkan()` (baris 267-291), ubah
loop nilai agar log hanya ditulis saat benar-benar berubah:

```python
    for baris in dataset["nilai"]:
        field = "nilai:{tahun}:{jenis}".format(tahun=baris["tahun"], jenis=baris["jenis"])
        _, nilai_lama = repo_nilai.upsert(session, ...)  # argumen tidak berubah
        if nilai_lama == baris["nilai"]:
            # Nilai sama dan baris tidak ditulis ulang: log perubahan hanya akan
            # mencatat "berubah" dari X ke X — persis yang tidak boleh
            # ditampilkan sebagai jejak audit.
            continue
        repo_tata_kelola.catat_perubahan(session, ...)  # argumen tidak berubah
```

Perhatikan: baris baru punya `nilai_lama=None`; bila nilai barunya juga `None`
mustahil sampai di sini (`transformasi_pemenuhan` membuang baris tanpa angka),
jadi kasus "baru" tetap tercatat.

**Verify**: `.venv-sebatik/bin/python -m pytest tests/skenario/test_operator_massal.py tests/api/test_usulan_massal.py tests/unit/test_services_usulan_massal.py -q` → semua lulus.

### Step 5: Tes

**5a.** Di `tests/integrasi/test_repositories.py` tambahkan tes untuk predikat
(mengikuti fixture sesi yang sudah dipakai tes `upsert` di berkas itu):

- baris dengan keenam kolom sama → `True`;
- `nilai` berbeda → `False`;
- `sumber` berbeda → `False` (provenance ikut menentukan);
- `usulan_id` berbeda (None → id) → `False`;
- `diperbarui_pada`/`diverifikasi_pada` berbeda **tidak** diperhitungkan → tetap
  `True` (susun dua baris dengan waktu berbeda, bandingkan dengan kolom yang sama).

**5b.** Di `tests/skenario/test_admin_unggahan.py` tambahkan:

```python
@pytest.mark.kasus("KB-51")
def test_unggah_ulang_nilai_yang_sama_tidak_menggeser_jejak_pembaruan(dunia, admin):
    """Menyetujui berkas yang nilainya sama tidak boleh menulis ulang baris fakta."""
    isi = workbook_master(
        nilai=[["ISV-001", "ISV", "Kelompok", "1", "Indikator ISV-001", "Realisasi", 2024, 101.0, None, None]]
    )
    pertama = harus(admin.unggah_admin(isi), 200).json()["id"]
    assert harus(admin.setujui_unggahan(pertama), 200).status_code == 200
    sebelum = _baris_fakta(dunia)          # lihat catatan helper di bawah

    kedua = harus(admin.unggah_admin(isi), 200).json()["id"]   # berkas & nama sama
    assert harus(admin.setujui_unggahan(kedua), 200).status_code == 200

    assert _baris_fakta(dunia) == sebelum        # diperbarui_pada/diverifikasi_pada diam
    catatan = _riwayat(admin)[kedua]
    assert catatan["nilai_dimuat"] == 0          # tidak ada yang ditulis
    assert catatan["nilai_dilindungi"] == 0
```

`_baris_fakta` = helper lokal kecil yang membaca
`(nilai, sumber, status_verifikasi, diperbarui_pada, diverifikasi_pada)` untuk
`ISV-001/2024/realisasi` lewat `dunia.sesi()` — pola query ada di KB-25
(`tests/skenario/test_admin_unggahan.py:42-51`). Nilai `101.0` **dan** nama
berkas `master.xlsx` (bawaan `unggah_admin`) harus sama pada kedua unggahan,
kalau tidak `sumber` berbeda dan pagarnya sengaja tidak aktif.

Tambahkan juga tes pendamping: nilai **berbeda** (mis. 999.0) tetap tertulis —
`nilai_dimuat == 1`, `sumber` menjadi `master.xlsx`, dan ada tepat satu baris
`log_perubahan` dengan `sumber_perubahan='unggah'` untuk kunci itu.

**5c.** Tambahkan baris katalog di `docs/pengujian/katalog-kasus-batas.md`
bagian `## Unggahan Excel (Admin)`:

```markdown
| KB-51 | Menyetujui ulang berkas dengan nilai identik | `nilai_dimuat` = 0; `diperbarui_pada`/`diverifikasi_pada` tidak bergeser; tak ada log baru | A |
```

**Verify**: `.venv-sebatik/bin/python -m pytest tests/integrasi/test_repositories.py tests/skenario/test_admin_unggahan.py tests/unit/test_katalog_kasus.py -q` → semua lulus.

### Step 6: Buktikan pada basis data dev (opsional, bila server dev hidup)

Unggah berkas kanonik yang sama **dua kali** berturut-turut dan setujui keduanya
(memakai kredensial admin dev; jangan menulis sandi ke berkas plan/mana pun),
lalu periksa:

```sql
select count(*) from log_perubahan where sumber_perubahan='unggah';
```

Persetujuan kedua harus menghasilkan `nilai_dimuat = 0` pada riwayat
(`GET /api/v1/admin/unggah`) dan tidak menambah baris `log_perubahan`. Bila
unggahan menggantung, tutup dengan `POST /api/v1/admin/unggah/<id>/tolak`.

## Test plan

- **Baru**: 5 tes predikat di `tests/integrasi/test_repositories.py`.
- **Baru**: 2 tes skenario di `tests/skenario/test_admin_unggahan.py` (satu
  `@pytest.mark.kasus("KB-51")` + satu pendamping nilai berbeda).
- **Regresi wajib hijau**: `tests/api/test_unggahan.py:105`
  (`nilai_dimuat >= 1`), `tests/skenario/test_admin_unggahan.py` KB-25/KB-26,
  `tests/integrasi/test_service_validitas.py:140-155` (upsert baris baru dengan
  `usulan_id` tetap menulis `diperbarui_pada = waktu`), `tests/skenario/test_operator_massal.py`
  (alur massal end-to-end), `tests/skenario/test_alur_lintas_peran.py`.
- **Verifikasi**: `.venv-sebatik/bin/python -m pytest -q` → lulus, jumlah lulus
  baseline (765) + 7 tes baru.

## Done criteria

Semua harus terpenuhi:

- [ ] `.venv-sebatik/bin/python -m pytest -q` exit 0 (≥772 lulus, 3 dilewati)
- [ ] `.venv-sebatik/bin/ruff check .`, `ruff format --check .`, `.venv-sebatik/bin/mypy backend src` exit 0
- [ ] `grep -n "nilai_tidak_berubah" backend/app/repositories/nilai.py src/etl/database.py` menemukan definisi + dua pemakaian
- [ ] `docs/pengujian/katalog-kasus-batas.md` memuat KB-51; `tests/unit/test_katalog_kasus.py` lulus
- [ ] `git status` hanya berkas di daftar Scope (plus `plans/README.md`)
- [ ] Baris status plan ini di `plans/README.md` diperbarui

## STOP conditions

Berhenti dan lapor (jangan berimprovisasi) bila:

- Kutipan "Current state" tidak cocok dengan kode saat ini.
- Setelah pagar ini, `tests/integrasi/test_service_validitas.py` atau
  `tests/integrasi/test_alur_verifikasi.py` gagal karena baris yang seharusnya
  ditulis menjadi tidak ditulis — itu berarti ada pemanggil `upsert` yang
  mengandalkan penulisan ulang untuk memperbarui `status_verifikasi`/`usulan_id`
  dengan nilai yang kebetulan sama.
- Ada tes yang mengandalkan `nilai_dimuat` bernilai persis seperti sebelumnya.
- Perbaikan menuntut perubahan skema, migrasi, atau bentuk respons API.
- Nomor `KB-51` sudah terpakai (plan 001 memakai KB-50; periksa katalog).

## Maintenance notes

- Interaksi yang perlu diawasi: siapa pun yang kelak menambah kolom baru pada
  `nilai_indikator` dan ingin kolom itu ikut dimuat lewat dataset **wajib**
  menambahkannya ke `KOLOM_PERUBAHAN_NILAI`; kalau lupa, kolom itu akan
  dianggap "tidak berubah" dan tidak akan pernah diperbarui oleh unggahan.
  Sebutkan hal ini di komentar konstanta (sudah disertakan) dan pertahankan.
- Perilaku yang sengaja berubah: setelah unggahan, `sumber` baris hanya berganti
  bila ada kolom lain yang ikut berubah. Untuk berkas kanonik yang identik,
  provenance lama (`seed_awal:…`) dipertahankan — itu benar, sebab tidak ada
  perubahan data yang perlu diatribusikan.
- Efek samping yang diharapkan: angka "… nilai dimuat" di riwayat unggahan admin
  kini berarti baris yang benar-benar ditulis (bisa 0). Jangan "perbaiki" dengan
  menghitung ulang dari dataset.
- Reviewer sebaiknya memeriksa: (a) urutan pagar di `muat_dataset` (`usulan_id`
  → `hapus_teks_tahunan_master` → pagar no-op → `upsert`); (b)
  `hapus_teks_tahunan_master` **tetap** berjalan walau nilai rilis periodenya
  kebetulan sama, supaya janji pratinjau plan 001 tetap ditepati; (c) tidak ada
  `Decimal` yang dibandingkan dengan `float`.
