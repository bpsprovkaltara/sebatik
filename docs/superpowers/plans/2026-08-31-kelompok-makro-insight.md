# Alirkan `kelompok_makro` dari Workbook ke DB agar Insight Menampilkan Data

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menyalin kolom `Kelompok Makro` (kolom 36 workbook klasifikasi) ke `indikator.kelompok_makro` di sepanjang pipeline (seed, ETL/unggah, backfill DB hidup) sehingga menu Insight (dan korsel makro Beranda) menampilkan 21 indikator makro.

**Architecture:** Tiga jalur tulis `indikator` dipatch di titik pembentukan dict, bukan di loader: (1) `scripts/ekspor_seed_indikator.py` → `indikator_seed.json`, (2) `src/etl/database.py::transformasi_sumber_database` (dipakai unggahan admin & `kelola_database.py`), (3) subcommand CLI backfill baru untuk DB yang sudah terisi. `muat_dataset`/`seed_massal` sudah generik — tak perlu diubah.

**Tech Stack:** Python 3.11 (.venv-sebatik), openpyxl, SQLAlchemy 2.0, PostgreSQL lokal `sebatik`, pytest.

**Spec:** Diagnosis di bawah (temuan investigasi, bukan dokumen desain terpisah).

## Latar belakang (diagnosis)

- Kolom 36 `Kelompok Makro` ada di `data/raw/BASIS_DATA_INDIKATOR_ISV-IUP_KALTARA.xlsx`; isi: 21 `Makro - *` dan 65 `Non-Makro`.
- DB Postgres `sebatik`: `indikator.kelompok_makro` NULL 86/86 → filter `daftar_makro()` (`LIKE 'Makro%'`) di `backend/app/repositories/indikator.py:136` mengembalikan nol → `indikator_makro` kosong → Insight (dan korsel makro Beranda) tak menampilkan apa pun.
- Penyebab: `scripts/ekspor_seed_indikator.py` dan `src/etl/database.py::transformasi_sumber_database` tidak membaca kolom 36.
- Distribusi makro: `Makro - Ekonomi` 9 (ISV-001, ISV-003, ISV-006, IUP-017, IUP-018, IUP-019, IUP-020, IUP-036, IUP-037), `Makro - Sosial & Ketenagakerjaan` 6 (ISV-004, ISV-005, IUP-014, IUP-028, IUP-029, IUP-030), `Makro - Fiskal & Keuangan` 4 (IUP-049, IUP-052, IUP-053, IUP-055), `Makro - Harga` 2 (IUP-035, IUP-050).
- Dari 21 makro, 15 punya realisasi DISETUJUI provinsi `65` → 15 kartu `TERSEDIA`, 6 `BELUM_ADA_DATA`.

## Global Constraints

- Komentar & pesan commit **bahasa Indonesia**.
- ETL data-driven: baca kolom **berdasar nama header** (`header.get`), dilarang indeks kolom.
- `muat_dataset` tidak boleh menimpa `kelompok_makro` non-NULL dengan NULL (lindungi klasifikasi hasil admin CRUD — spec 2026-08-26:96).
- Nilai `nilai_indikator` **tidak disentuh** sama sekali (aturan tata kelola: nilai usulan tak boleh ditimpa).
- Kontrak respons API tidak berubah — `tests/api/test_kontrak.py` harus tetap hijau.
- Cakupan berkas: hanya 4 berkas kode + 1 fixture + tes. Frontend **tidak diubah** (sudah benar).

---

### Task 1: Exporter seed baca kolom `Kelompok Makro`

**Files:**
- Modify: `scripts/ekspor_seed_indikator.py:117-138` (dict `indikator.append`)
- Test: `tests/unit/test_ekspor_seed_indikator.py`

**Interfaces:** Produces: field `kelompok_makro: str | None` pada tiap dict di `d["indikator"]` di `indikator_seed.json`.

- [ ] **1.1 Tes gagal dulu** — tambah ke `tests/unit/test_ekspor_seed_indikator.py` (HEADER_INDIKATOR ditambah `"Kelompok Makro"` di akhir; baris uji dikasih nilai):

```python
def test_kelompok_makro_terbaca_dari_kolomnya():
    wb = _wb_indikator(
        [["ISV-001", "ISV", "Kelompok", "Arah", "1", "Nama", "Tidak",
          None, None, None, None, None, None, None, None, None, None,
          None, None, None, "Makro - Ekonomi"]]
    )
    indikator, _ = baca_indikator_dan_metadata(wb)
    assert indikator[0]["kelompok_makro"] == "Makro - Ekonomi"

def test_kelompok_makro_none_saat_kolom_tak_ada():
    wb = _wb_indikator(
        [["ISV-001", "ISV", "Kelompok", "Arah", "1", "Nama", "Tidak",
          None, None, None, None, None, None, None, None, None, None,
          None, None, None]]
    )
    indikator, _ = baca_indikator_dan_metadata(wb)
    assert indikator[0]["kelompok_makro"] is None
```

Catatan: tes lama memakai header 20 kolom — `sel()` berbasis `header.get` jadi aman.

- [ ] **1.2 Jalankan** `python -m pytest tests/unit/test_ekspor_seed_indikator.py -v` → dua tes baru FAIL (`KeyError: 'kelompok_makro'`), sisanya PASS.
- [ ] **1.3 Implementasi** — di `scripts/ekspor_seed_indikator.py`, dalam `indikator.append({...})` setelah `"kelompok"`:

```python
                # Kolom 36 di workbook klasifikasi; absen di versi lama.
                "kelompok_makro": clean_text(sel(baris, "Kelompok Makro")),
```

- [ ] **1.4** `python -m pytest tests/unit/test_ekspor_seed_indikator.py -v` → semua PASS.
- [ ] **1.5 Commit:** `feat: ekspor seed membaca kolom Kelompok Makro dari workbook klasifikasi`

### Task 2: Transformasi ETL bawa `kelompok_makro` (jalur unggah admin)

**Files:**
- Modify: `src/etl/database.py:107-132` (dict indikator di `transformasi_sumber_database`)
- Test: `tests/etl/test_database.py`

**Interfaces:** Produces: kunci `kelompok_makro` **hanya bila** kolom ada & terisi — dipakai `muat_dataset` (setattr per kunci, tak diubah).

- [ ] **2.1 Tes gagal dulu** — tambah ke `tests/etl/test_database.py`:

```python
def test_transformasi_membawa_kelompok_makro():
    sumber = sumber_database()
    sumber["sheets"]["Basis Data Indikator"][0].append("Kelompok Makro")
    for baris in sumber["sheets"]["Basis Data Indikator"][1:]:
        baris.append("Makro - Ekonomi" if baris[0] == "ISV-001" else "Non-Makro")
    dataset = transformasi_sumber_database(sumber)
    isv = next(i for i in dataset["data"]["indikator"] if i["id_indikator"] == "ISV-001")
    assert isv["kelompok_makro"] == "Makro - Ekonomi"

def test_transformasi_tanpa_kolom_makro_tidak_menghasil_kunci():
    dataset = transformasi_sumber_database(sumber_database())
    assert all("kelompok_makro" not in i for i in dataset["data"]["indikator"])

def test_muat_dataset_mengisi_kelompok_makro_tanpa_menimpa_nilai_lain(session):
    from backend.app.models import Indikator

    session.add(Indikator(id_indikator="ISV-001", kategori="ISV", nomor=1,
                          nama_indikator="Lama", kelompok_makro="Makro - Harga"))
    session.flush()
    sumber = sumber_database()
    sumber["sheets"]["Basis Data Indikator"][0].append("Kelompok Makro")
    for baris in sumber["sheets"]["Basis Data Indikator"][1:]:
        baris.append("Makro - Ekonomi")
    muat_dataset(session, transformasi_sumber_database(sumber))
    baris = session.get(Indikator, "ISV-001")
    assert baris.kelompok_makro == "Makro - Ekonomi"
```

- [ ] **2.2** `python -m pytest tests/etl/test_database.py -v` → tiga tes baru FAIL.
- [ ] **2.3 Implementasi** — di `src/etl/database.py`, ubah `indikator.append({...})` menjadi pola bangun-lalu-seleksi:

```python
        kolom_indikator = {
            # ... isi yang sekarang, ditambah:
            "kelompok_makro": _teks(baris.get("Kelompok Makro")),
        }
        # Kunci makro hanya ikut bila terisi: unggahan workbook lama yang
        # tak punya kolomnya tidak boleh mengosongkan klasifikasi admin.
        if kolom_indikator["kelompok_makro"] is None:
            kolom_indikator.pop("kelompok_makro")
        indikator.append(kolom_indikator)
```

- [ ] **2.4** `python -m pytest tests/etl/ -v` → PASS semua (termasuk tes checksum/manifest lama).
- [ ] **2.5 Commit:** `feat: transformasi dataset membawa klasifikasi Kelompok Makro`

### Task 3: Regenerate fixture `indikator_seed.json` + tes kewarasan

**Files:**
- Modify: `backend/app/data/indikator_seed.json` (regenerate)
- Test: `tests/integrasi/test_indikator_seed_json.py`

- [ ] **3.1 Tes gagal dulu** — tambah:

```python
def test_kelompok_makro_terisi_dan_sesuai_klasifikasi():
    from collections import Counter

    nilai = Counter(
        (baris.get("kelompok_makro") or "") for baris in _muatan()["indikator"]
    )
    makro = {k: v for k, v in nilai.items() if k.startswith("Makro")}
    assert sum(makro.values()) == 21
    assert nilai["Non-Makro"] == 65
    assert makro["Makro - Ekonomi"] == 9
    assert makro["Makro - Sosial & Ketenagakerjaan"] == 6
    assert makro["Makro - Fiskal & Keuangan"] == 4
    assert makro["Makro - Harga"] == 2
```

- [ ] **3.2** `python -m pytest tests/integrasi/test_indikator_seed_json.py -v` → FAIL.
- [ ] **3.3 Regenerate:**

```bash
python scripts/ekspor_seed_indikator.py \
  data/raw/BASIS_DATA_INDIKATOR_ISV-IUP_KALTARA.xlsx \
  backend/app/data/indikator_seed.json
```

Harapkan `Ditulis 86 indikator, ... nilai`. Verifikasi: `python -c "import json; d=json.load(open('backend/app/data/indikator_seed.json')); print(sum(1 for i in d['indikator'] if (i.get('kelompok_makro') or '').startswith('Makro')))"` → `21`.

- [ ] **3.4** `python -m pytest tests/integrasi/test_indikator_seed_json.py -v` → PASS.
- [ ] **3.5 Commit:** `chore: regenerate seed indikator dengan klasifikasi Kelompok Makro`

### Task 4: CLI backfill `perbarui-kelompok-makro`

**Files:**
- Modify: `backend/app/cli.py` (fungsi + subparser, pola seperti `seed_indikator`)
- Test: `tests/integrasi/test_cli.py`

**Interfaces:** Produces: `perbarui_kelompok_makro(session, berkas=BERKAS_SEED_INDIKATOR) -> tuple[int, int]` — `(jumlah_diubah, jumlah_dilewati)`; hanya UPDATE kolom `kelompok_makro`; **tidak** menimpa nilai non-NULL dengan NULL; tanpa commit (pemanggil yang commit).

- [ ] **4.1 Tes gagal dulu** — tambah ke `tests/integrasi/test_cli.py`:

```python
def _seed_makro(tmp_path, isi):
    import json

    berkas = tmp_path / "seed.json"
    berkas.write_text(json.dumps({"indikator": isi}), encoding="utf-8")
    return berkas


def test_perbarui_kelompok_makro_mengisi_yang_kosong(session, tmp_path):
    from backend.app.cli import perbarui_kelompok_makro
    from backend.app.models import Indikator

    session.add(Indikator(id_indikator="ISV-001", kategori="ISV", nomor=1, nama_indikator="A"))
    session.add(Indikator(id_indikator="IUP-050", kategori="IUP", nomor=50,
                          nama_indikator="B", kelompok_makro="Makro - Harga"))
    session.flush()
    berkas = _seed_makro(tmp_path, [
        {"id_indikator": "ISV-001", "kelompok_makro": "Makro - Ekonomi"},
        {"id_indikator": "IUP-050", "kelompok_makro": "Makro - Harga"},
        {"id_indikator": "ISV-999", "kelompok_makro": "Makro - Ekonomi"},
    ])

    ubah, lewat = perbarui_kelompok_makro(session, berkas)

    assert (ubah, lewat) == (1, 2)
    assert session.get(Indikator, "ISV-001").kelompok_makro == "Makro - Ekonomi"

def test_perbarui_kelompok_makro_tidak_menimpa_isi_dengan_null(session, tmp_path):
    from backend.app.cli import perbarui_kelompok_makro
    from backend.app.models import Indikator

    session.add(Indikator(id_indikator="ISV-001", kategori="ISV", nomor=1,
                          nama_indikator="A", kelompok_makro="Inputan Admin"))
    session.flush()
    berkas = _seed_makro(tmp_path, [{"id_indikator": "ISV-001", "kelompok_makro": None}])

    ubah, _ = perbarui_kelompok_makro(session, berkas)

    assert ubah == 0
    assert session.get(Indikator, "ISV-001").kelompok_makro == "Inputan Admin"
```

- [ ] **4.2** `python -m pytest tests/integrasi/test_cli.py -v` → FAIL (import error).
- [ ] **4.3 Implementasi** di `backend/app/cli.py`:

```python
def perbarui_kelompok_makro(session: Session, berkas: Path = BERKAS_SEED_INDIKATOR) -> tuple[int, int]:
    """Isi ulang klasifikasi `kelompok_makro` dari fixture seed.

    Hanya kolom itu yang disentuh — instalasi yang sudah berjalan tidak perlu
    seed ulang. Nilai NULL di fixture tidak menimpa klasifikasi yang sudah
    diisi lewat admin CRUD. Tanpa commit, pemanggil yang memutuskan.
    """
    muatan = json.loads(berkas.read_text(encoding="utf-8"))
    ubah = lewat = 0
    for baris in muatan.get("indikator", []):
        baru = baris.get("kelompok_makro")
        indikator = session.get(Indikator, baris["id_indikator"])
        if indikator is None or baru is None or indikator.kelompok_makro == baru:
            lewat += 1
            continue
        indikator.kelompok_makro = baru
        ubah += 1
    return ubah, lewat
```

Plus `perintah_perbarui_makro()` (pola `perintah_seed_indikator`: `with Session(...) as session, session.begin():`), subparser `"perbarui-kelompok-makro"`, dispatch, dan impor `Indikator`/`json` bila belum ada.

- [ ] **4.4** `python -m pytest tests/integrasi/test_cli.py tests/unit/test_arsitektur.py -v` → PASS (tes arsitektur memastikan CLI tak melanggar lapisan).
- [ ] **4.5 Commit:** `feat: perintah CLI perbarui-kelompok-makro untuk instalasi yang sudah terisi`

### Task 5: Backfill DB Postgres lokal + verifikasi end-to-end

**Files:** tak ada perubahan kode. Menjalankan perintah.

- [ ] **5.1** Jalankan dengan URL yang sama dengan server (server jalan, `psql` lokal trust):

```bash
SEBATIK_DATABASE_URL="postgresql+psycopg://sebatik@localhost:5432/sebatik" \
  python -m backend.app.cli perbarui-kelompok-makro
```

Bila auth gagal (TCP minta sandi), tanya user sandi `sebatik` — jangan menebak.
Harapkan: 21 berubah, 65 dilewati.

- [ ] **5.2 Verifikasi SQL:** `psql -U sebatik -d sebatik -c "SELECT kelompok_makro, count(*) FROM indikator GROUP BY 1;"` → 5 baris `Makro - *` (9/6/4/2) + `Non-Makro` 65 + kosong 0.

- [ ] **5.3 Verifikasi API** (server uvicorn `--reload` aktif, tak perlu restart):

```bash
curl -s localhost:8000/api/v1/insight | python -c "import sys,json; d=json.load(sys.stdin); print('kartu:',len(d['indikator_makro'])); print('tersedia:',sum(1 for k in d['indikator_makro'] if k['status']=='TERSEDIA')); print('aktif:',d['indikator_aktif']['id_indikator'])"
```

Harapkan: `kartu: 21`, `tersedia: 15`, `aktif: ISV-001`, `series` terisi.
`curl -s localhost:8000/api/v1/beranda` → `indikator_makro` = 21 (5 sorotan beranda ISV-001/IUP-050/ISV-004/ISV-005/IUP-028 semuanya di set makro).

- [ ] **5.4 Verifikasi browser** halaman `#/insight`: kartu makro muncul, chart tren & perbandingan terisi.

### Task 6: Mutu kode & tes penuh

- [ ] **6.1** `ruff check . && ruff format --check . && mypy backend src`
- [ ] **6.2** `python -m pytest --cov=backend/app --cov=src --cov-fail-under=80` → hijau (427+ tes baru).
- [ ] **6.3** `cd frontend && pnpm lint && pnpm test && pnpm build` → hijau tanpa perubahan (memastikan tak ada regresi sisi klien).
- [ ] **6.4 Commit sisa perubahan bila ada.**

---

**Di luar cakupan:** `src/etl/pipeline.py` (jalur legacy stage-db), frontend (sudah benar), kontrak API (bentuk respons tak berubah).

**Risiko dijaga:** unggahan workbook lama tanpa kolom 36 tidak mengosongkan klasifikasi (kunci dilepas saat None, Task 2); nilai `nilai_indikator` tak disentuh backfill; `muat_dataset` path unggahan admin tetap melindungi nilai verifikasi via `lewati_nilai` yang sudah ada.