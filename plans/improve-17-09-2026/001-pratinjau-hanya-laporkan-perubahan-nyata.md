# Plan 001: Pratinjau unggahan hanya melaporkan perubahan yang benar-benar diterapkan

> **Executor instructions**: Ikuti plan ini langkah demi langkah. Jalankan setiap
> perintah verifikasi dan pastikan hasilnya sesuai sebelum lanjut. Bila salah
> satu kondisi di bagian "STOP conditions" terjadi, berhenti dan lapor — jangan
> berimprovisasi. Setelah selesai, perbarui baris status plan ini di
> `plans/README.md`.
>
> **Drift check (jalankan lebih dulu)**:
> `git diff --stat 812d698..HEAD -- backend/app/services/unggahan.py src/etl/database.py tests/api/test_unggahan.py tests/skenario/test_admin_unggahan.py`
> Bila ada berkas dalam lingkup yang berubah sejak plan ini ditulis, bandingkan
> kutipan "Current state" dengan kode terbaru sebelum melanjutkan; bila tidak
> cocok, anggap sebagai STOP condition.

## Status

- **Priority**: P1
- **Effort**: S–M
- **Risk**: MED (menyentuh logika diff yang menentukan keputusan setujui admin)
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `812d698`, 2026-09-17

## Why this matters

Pratinjau unggahan admin menyusun `nilai_berubah` dari gabungan kunci basis data
DAN kunci berkas, sehingga setiap baris basis data yang **tidak disebut berkas**
tampil sebagai perubahan "menjadi kosong" (`baru: None`). Padahal
`muat_dataset()` tidak pernah menghapus baris yang tidak ada di berkas — satu-
satunya penghapusan yang benar-benar terjadi adalah sel teks tahunan yang
digantikan rilis periode (`hapus_teks_tahunan_master`). Akibatnya, pada berkas
master kanonik pun pratinjau selalu menampilkan "NILAI BERUBAH 1" untuk baris
`ISV-001/2026/realisasi` yang nilainya sama sekali tidak berubah, admin
menyetujui berdasarkan gambaran perubahan yang keliru, dan baris hasil
verifikasi operator yang tidak ada di berkas tidak pernah muncul di
"NILAI DILINDUNGI" (angkanya 0) walau ia memang satu-satunya baris yang berbeda
dari berkas.

Modul kembar untuk jalur operator sudah memutuskan aturan yang benar dan
mendokumentasikannya di `backend/app/services/usulan_massal.py:118-123`:
"Nilai lama yang tidak disebut berkas memang tidak disentuh penerapan, jadi
melaporkannya sebagai 'berubah menjadi kosong' akan menyesatkan verifikator."
Plan ini menyelaraskan jalur admin dengan aturan itu, tanpa menghilangkan
pelaporan penghapusan teks tahunan yang nyata.

## Current state

Berkas dan perannya:

- `backend/app/services/unggahan.py` — penyusun diff + penerap unggahan admin
  (`susun_diff` baris 156-211, `terapkan` baris 214-309).
- `src/etl/database.py` — `muat_dataset()` baris 291-377: satu-satunya tempat
  penulisan nilai; hanya meng-upsert kunci yang ada di dataset dan memanggil
  `hapus_teks_tahunan_master` untuk setiap baris periodik yang dimuat.
- `backend/app/repositories/nilai.py` — `hapus_teks_tahunan_master` baris
  405-416 dan pagar `usulan_id` di `_teks_tahunan_master`; `semua_nilai_provinsi`
  baris 419-429 (tidak memfilter periode).
- `tests/api/test_unggahan.py` — tes kontrak endpoint unggahan, termasuk
  `test_pratinjau_menampilkan_rilis_periode_dan_penghapusan_teks_tahunan`
  baris 177-221 (kasus penghapusan NYATA yang harus tetap hijau).
- `tests/skenario/test_admin_unggahan.py` — pola tes skenario admin (basis data
  segar per tes lewat fixture `dunia`, aktor `admin`, helper `harus`).
- `tests/skenario/berkas.py:55-90` — `workbook_master(jumlah=86, nilai=None)`
  pembuat workbook sintetis; `nilai` = baris sheet `Data Target-Realisasi`.

Kode saat ini (potongan yang menentukan), `backend/app/services/unggahan.py:166-187`:

```python
    dataset = _dataset_dari_arsip(path_staging, nama_asli)
    indikator_baru, nilai_baru = _ringkas_dataset(dataset)
    indikator_lama = {item.id_indikator: item.nama_indikator for item in repo_nilai.semua_indikator_ringkas(session)}
    nilai_lama = {
        (baris.id_indikator, baris.tahun, baris.jenis, baris.periode): _tampil(baris.nilai, baris.nilai_teks)
        for baris in repo_nilai.semua_nilai_provinsi(session)
    }
    konflik = _konflik(session, nilai_baru)

    berubah = [
        {
            "id": kunci[0],
            "tahun": kunci[1],
            "jenis": kunci[2],
            "periode": kunci[3],
            "lama": nilai_lama.get(kunci),
            "baru": nilai_baru.get(kunci),
        }
        for kunci in sorted(set(nilai_lama) | set(nilai_baru), key=_kunci_urut)
        if nilai_lama.get(kunci) != nilai_baru.get(kunci) and kunci not in konflik
    ]
```

Predikat yang sudah ada dan WAJIB dipakai ulang (jangan menulis ulang logikanya),
`backend/app/services/unggahan.py:142-153`:

```python
def _teks_tahunan_dari_baris(baris_provinsi: list[Any]) -> dict[tuple[str, int, str], str]:
    """`(id, tahun, jenis)` -> teks baris tahunan master yang bisa dihapus unggahan.
    ...
    """
    return {
        (baris.id_indikator, baris.tahun, baris.jenis): baris.nilai_teks
        for baris in baris_provinsi
        if baris.periode is None and baris.nilai is None and baris.nilai_teks is not None and baris.usulan_id is None
    }
```

Syarat penghapusan yang dipakai `terapkan()` saat mencatat audit
(`backend/app/services/unggahan.py:261-268`) — plan ini meniru syarat yang sama
persis:

```python
    for induk, daftar_kunci in kunci_periodik_per_induk.items():
        if induk not in teks_tahunan_lama or all(kunci in konflik for kunci in daftar_kunci):
            continue
```

Konteks `muat_dataset` yang membuktikan tidak ada penghapusan lain
(`src/etl/database.py:341-377`): untuk setiap baris dataset, baris yang
`usulan_id`-nya terisi dilewati; lalu `hapus_teks_tahunan_master` dipanggil
untuk baris ber-`periode`; lalu `upsert`. Tidak ada DELETE lain.

Konvensi repo yang berlaku:

- Komentar dan nama fungsi berbahasa Indonesia; komentar menjelaskan **mengapa**.
- Repositori satu-satunya lapisan ber-SQL; layanan menyusun muatan
  (`AGENTS.md` bagian "Aturan arsitektur").
- Jalur operator sebagai acuan gaya: `backend/app/services/usulan_massal.py:113-145`
  (`susun_diff_memori` — fungsi murni, diff tanpa basis data, mudah dites).
- Kasus batas resmi wajib tercatat di `docs/pengujian/katalog-kasus-batas.md`
  dan tesnya ditandai `@pytest.mark.kasus("KB-nn")`; `tests/unit/test_katalog_kasus.py`
  menjaga kecocokan dua arah (nomor KB terakhir terpakai: **KB-49**).
- Frontend **tidak perlu** diubah: setelah perbaikan, `baru: None` hanya berarti
  penghapusan nyata, sehingga kolom "Baru" yang menampilkan `—` di
  `frontend/src/components/admin/UnggahExcelPanel.jsx:58-67` menjadi benar.

## Commands you will need

Semua dijalankan dari akar repositori. Venv mesin ini: `.venv-sebatik/bin/python`
(ganti dengan `python` bila venv lain yang aktif).

| Purpose | Command | Expected on success |
|---|---|---|
| Tes terarah | `.venv-sebatik/bin/python -m pytest tests/unit/test_service_unggahan.py tests/skenario/test_admin_unggahan.py tests/api/test_unggahan.py -q` | semua lulus |
| Tes penuh | `.venv-sebatik/bin/python -m pytest -q` | lulus; baseline saat plan ditulis: 765 lulus, 3 dilewati |
| Lint | `.venv-sebatik/bin/ruff check .` | exit 0 |
| Format | `.venv-sebatik/bin/ruff format --check .` | exit 0 |
| Tipe | `.venv-sebatik/bin/mypy backend src` | exit 0 |

Catatan: `rtk rg`/`rtk curl` di mesin ini memangkas keluaran — pakai `grep`,
`/usr/bin/curl`, atau perintah langsung.

## Scope

**In scope** (hanya berkas ini yang boleh diubah):

- `backend/app/services/unggahan.py`
- `tests/unit/test_service_unggahan.py` (berkas baru)
- `tests/skenario/test_admin_unggahan.py`
- `docs/pengujian/katalog-kasus-batas.md` (menambah satu baris kasus batas)

**Out of scope** (jangan disentuh walau terlihat terkait):

- `frontend/src/components/admin/UnggahExcelPanel.jsx` — tampilan sudah benar
  begitu API benar.
- `backend/app/schemas/unggahan.py` dan kontrak OpenAPI — **bentuk respons tidak
  berubah**. Jangan menambah kunci baru seperti `nilai_tidak_di_berkas`; itu
  keputusan produk terpisah (lihat Maintenance notes).
- `src/etl/database.py` dan `backend/app/repositories/nilai.py` — plan 002 yang
  mengubah perilaku tulis di sana.
- `backend/app/services/usulan_massal.py` — jalur operator sudah benar.

## Git workflow

- Repo ini berkomitmen langsung di `main` (lihat `git log --oneline -5`), pesan
  berbahasa Indonesia dengan awalan konvensional, mis.
  `fix: pratinjau unggahan tak lagi melaporkan baris di luar berkas`.
- Commit per unit logis (implementasi + tes dalam satu commit, sesuai aturan
  `AGENTS.md`: perubahan kontrak bersama tesnya).
- **Jangan push / buka PR** kecuali operator memintanya.

## Steps

### Step 1: Tambahkan dua fungsi murni penyusun daftar perubahan

Di `backend/app/services/unggahan.py`, setelah `_teks_tahunan_dari_baris`
(sekitar baris 154), tambahkan:

```python
def pilih_perubahan(
    nilai_lama: dict[KunciNilai, NilaiTampil],
    nilai_baru: dict[KunciNilai, NilaiTampil],
    konflik: dict[KunciNilai, tuple[NilaiTampil, int | None]],
    dihapus: set[KunciNilai],
) -> list[KunciNilai]:
    """Kunci yang benar-benar berubah, terurut seperti tampilan pratinjau.

    Kunci yang hanya ada di basis data TIDAK dilaporkan kecuali ia benar-benar
    dihapus penerapan (`dihapus`): `muat_dataset` hanya meng-upsert kunci yang
    ada di berkas, jadi melaporkannya sebagai "berubah menjadi kosong" membuat
    admin memutuskan atas gambaran yang salah. Aturan yang sama sudah dipakai
    jalur operator (`services.usulan_massal.susun_diff_memori`).
    """
    hasil: list[KunciNilai] = []
    for kunci in sorted(set(nilai_lama) | set(nilai_baru), key=_kunci_urut):
        if kunci in konflik:
            continue
        if kunci in nilai_baru:
            if nilai_lama.get(kunci) != nilai_baru[kunci]:
                hasil.append(kunci)
        elif kunci in dihapus:
            hasil.append(kunci)
    return hasil


def kunci_yang_dihapus(
    nilai_baru: dict[KunciNilai, NilaiTampil],
    teks_tahunan_lama: dict[tuple[str, int, str], str],
    konflik: dict[KunciNilai, tuple[NilaiTampil, int | None]],
) -> set[KunciNilai]:
    """Sel teks tahunan yang benar-benar akan dihapus `muat_dataset`.

    `muat_dataset` menghapus sel teks tahunan begitu SALAH SATU rilis
    periodenya dimuat, dan rilis yang dilindungi `usulan_id` tidak dimuat —
    syarat yang sama dipakai `terapkan()` saat mencatat audit penghapusan.
    """
    induk_periodik: dict[tuple[str, int, str], list[KunciNilai]] = {}
    for kunci in nilai_baru:
        if kunci[3] is not None:
            induk_periodik.setdefault((kunci[0], kunci[1], kunci[2]), []).append(kunci)
    hasil: set[KunciNilai] = set()
    for induk, daftar in induk_periodik.items():
        # `teks_tahunan_lama` berkunci TIGA unsur `(id, tahun, jenis)`
        # (`_teks_tahunan_dari_baris`), sedangkan kunci nilai berkunci empat
        # unsur — jangan tertukar.
        if induk not in teks_tahunan_lama or all(kunci in konflik for kunci in daftar):
            continue
        hasil.add((*induk, None))
    return hasil
```

**Verify**: `.venv-sebatik/bin/ruff check backend/app/services/unggahan.py && .venv-sebatik/bin/mypy backend/app/services/unggahan.py` → exit 0.

### Step 2: Pakai fungsi itu di `susun_diff`

Ganti blok di `susun_diff` (baris 166-187) sehingga nilai provinsi dibaca **sekali**
(perhatikan `_konflik` juga membaca baris yang sama — ubah parameternya agar
menerima daftar baris, bukan `session`):

```python
    dataset = _dataset_dari_arsip(path_staging, nama_asli)
    indikator_baru, nilai_baru = _ringkas_dataset(dataset)
    indikator_lama = {item.id_indikator: item.nama_indikator for item in repo_nilai.semua_indikator_ringkas(session)}
    baris_provinsi = repo_nilai.semua_nilai_provinsi(session)
    nilai_lama = {
        (baris.id_indikator, baris.tahun, baris.jenis, baris.periode): _tampil(baris.nilai, baris.nilai_teks)
        for baris in baris_provinsi
    }
    teks_tahunan_lama = _teks_tahunan_dari_baris(baris_provinsi)
    konflik = _konflik(baris_provinsi, nilai_baru)
    dihapus = kunci_yang_dihapus(nilai_baru, teks_tahunan_lama, konflik)

    berubah = [
        {
            "id": kunci[0],
            "tahun": kunci[1],
            "jenis": kunci[2],
            "periode": kunci[3],
            "lama": nilai_lama.get(kunci),
            "baru": nilai_baru.get(kunci),
        }
        for kunci in pilih_perubahan(nilai_lama, nilai_baru, konflik, dihapus)
    ]
```

Ubah tanda tangan `_konflik` (baris 117-134) menjadi
`def _konflik(baris_provinsi: list[Any], nilai_baru: dict[KunciNilai, NilaiTampil])`
dan hapus baris `for baris in repo_nilai.semua_nilai_provinsi(session):`
(kini `for baris in baris_provinsi:`). Sesuaikan pemanggilnya di `terapkan`
(baris 235) menjadi `konflik = _konflik(baris_provinsi, nilai_baru)`; variabel
`baris_provinsi` sudah ada di sana (baris 227). Perbarui docstring `_konflik`:
alasan "dipakai DUA kali" diganti alasan "dibaca sekali oleh pemanggil supaya
tidak ada query ganda".

**Verify**: `.venv-sebatik/bin/python -m pytest tests/api/test_unggahan.py tests/skenario/test_admin_unggahan.py -q` → semua lulus, **termasuk** `test_pratinjau_menampilkan_rilis_periode_dan_penghapusan_teks_tahunan` (penghapusan nyata tetap terlihat).

### Step 3: Tes unit untuk dua fungsi murni

Buat `tests/unit/test_service_unggahan.py` dengan pola penamaan tes repo
(bahasa Indonesia, satu perilaku per tes):

```python
"""Aturan penyusunan daftar perubahan pratinjau unggahan admin."""

from __future__ import annotations

from backend.app.services.unggahan import kunci_yang_dihapus, pilih_perubahan

KUNCI = ("ISV-001", 2025, "realisasi", None)
PERIODIK_1 = ("IUP-028", 2025, "realisasi", 1)
PERIODIK_2 = ("IUP-028", 2025, "realisasi", 2)
TAHUNAN_TEKS = ("IUP-028", 2025, "realisasi", None)
```

Kasus yang wajib ada:

1. `pilih_perubahan`: kunci yang hanya ada di `nilai_lama` dan **tidak** ada di
   `dihapus` → tidak muncul (ini regresi yang diperbaiki).
2. kunci yang hanya ada di `nilai_lama` **dan** ada di `dihapus` → muncul dengan
   `baru: None`.
3. kunci yang hanya ada di `nilai_baru` → muncul (nilai baru).
4. nilai sama di kedua sisi → tidak muncul.
5. nilai berbeda di kedua sisi → muncul.
6. kunci konflik → tidak muncul walau nilainya berbeda.
7. `kunci_yang_dihapus`: sel teks tahunan dengan dua rilis periode di berkas,
   salah satunya konflik → ikut dihapus.
8. `kunci_yang_dihapus`: seluruh rilis periode pada induk itu konflik → **tidak**
   dihapus.
9. `kunci_yang_dihapus`: tidak ada rilis periode di berkas → tidak dihapus.
10. `pilih_perubahan` mengembalikan urutan tersusun (tahunan mendahului
    periodik) — bandingkan dengan `sorted(..., key=...)` untuk kunci yang sama.

**Verify**: `.venv-sebatik/bin/python -m pytest tests/unit/test_service_unggahan.py -q` → 10 tes lulus.

### Step 4: Tes skenario + kasus batas

Di `tests/skenario/test_admin_unggahan.py` tambahkan satu tes (fixture `dunia`
memberi basis data segar; `admin.unggah_admin(isi)` mengembalikan respons
pratinjau):

```python
@pytest.mark.kasus("KB-50")
def test_pratinjau_tidak_melaporkan_baris_yang_tidak_ada_di_berkas(dunia, admin):
    """Baris basis data yang tidak disebut berkas tidak boleh muncul sebagai perubahan."""
    isi = workbook_master()  # tanpa satu pun baris sheet nilai
    pratinjau = harus(admin.unggah_admin(isi), 200).json()["diff"]

    assert pratinjau["nilai_berubah"] == []
    assert pratinjau["ringkasan"]["nilai_dimuat"] == 0
```

Kemudian: pratinjau itu **disetujui** dan nilai lama harus tetap utuh:

```python
    harus(admin.setujui_unggahan(unggahan_id), 200)
    # baris ISV-001/2024 pada benih skenario tetap 101.0 (lihat KB-25)
```

Tambahkan baris kasus batas di `docs/pengujian/katalog-kasus-batas.md` pada
bagian `## Unggahan Excel (Admin)` (setelah KB-27):

```markdown
| KB-50 | Baris basis data tidak disebut berkas unggahan | Tidak muncul di `nilai_berubah`; penerapan tidak menghapusnya | A |
```

**Verify**: `.venv-sebatik/bin/python -m pytest tests/skenario/test_admin_unggahan.py tests/unit/test_katalog_kasus.py -q` → semua lulus.

### Step 5: Verifikasi manual terhadap kasus nyata di basis data dev (opsional, bila server dev hidup)

```bash
TOKEN=$(/usr/bin/curl -s -X POST http://127.0.0.1:8000/api/v1/auth/login \
  -d 'username=admin&password=<sandi dev>' | python -c 'import sys,json;print(json.load(sys.stdin)["access_token"])')
/usr/bin/curl -s -X POST http://127.0.0.1:8000/api/v1/admin/unggah/pratinjau \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@data/raw/BASIS_DATA_INDIKATOR_ISV-IUP_KALTARA.xlsx" \
  | python -c 'import sys,json;d=json.load(sys.stdin)["diff"];print(d["ringkasan"], len(d["nilai_berubah"]), d["nilai_berubah"][:3])'
```

Berkas kanonik diunggah ke basis data yang isinya dari berkas itu sendiri →
sebelum perbaikan selalu ada 1 entri hantu (`ISV-001/2026/realisasi: 3.26 -> None`);
sesudah perbaikan hasilnya `nilai_berubah` kosong (0). Baris `ISV-001/2026` yang
berasal dari usulan verifikasi tidak tersentuh. Jangan setujui unggahan ini bila
tidak perlu — cukup pratinjau, lalu tolak lewat
`POST /api/v1/admin/unggah/<id>/tolak` dengan alasan supaya tidak ada unggahan
menggantung.

## Test plan

- **Baru**: `tests/unit/test_service_unggahan.py` — 10 kasus murni pada
  `pilih_perubahan`/`kunci_yang_dihapus` (daftar di Step 3).
- **Baru**: satu tes skenario `@pytest.mark.kasus("KB-50")` di
  `tests/skenario/test_admin_unggahan.py`, meniru pola
  `test_tolak_unggahan_tidak_mengubah_angka` (KB-25) di berkas yang sama.
- **Regresi yang harus tetap hijau**:
  `tests/api/test_unggahan.py::test_pratinjau_menampilkan_rilis_periode_dan_penghapusan_teks_tahunan`
  dan `::test_rilis_periode_dilindungi_usulan_dan_audit_penerapan` — keduanya
  membuktikan penghapusan teks tahunan yang NYATA masih dilaporkan.
- **Verifikasi**: `.venv-sebatik/bin/python -m pytest -q` → lulus; baseline 765
  lulus/3 dilewati saat plan ditulis, jadi jumlah lulus harus ≥ 776 (10 unit + 1
  skenario baru).

## Done criteria

Semua harus terpenuhi:

- [ ] `.venv-sebatik/bin/python -m pytest -q` exit 0; 11 tes baru lulus
- [ ] `.venv-sebatik/bin/ruff check .` dan `ruff format --check .` exit 0
- [ ] `.venv-sebatik/bin/mypy backend src` exit 0
- [ ] `grep -n "set(nilai_lama) | set(nilai_baru)" backend/app/services/unggahan.py` tidak menemukan apa pun (logika pilih sudah pindah ke `pilih_perubahan`)
- [ ] `git status` hanya menampilkan berkas di daftar Scope (plus `plans/README.md`)
- [ ] `docs/pengujian/katalog-kasus-batas.md` memuat baris KB-50 dan
      `tests/unit/test_katalog_kasus.py` lulus
- [ ] Baris status plan ini di `plans/README.md` diperbarui

## STOP conditions

Berhenti dan lapor (jangan berimprovisasi) bila:

- Kutipan "Current state" tidak cocok dengan kode saat ini (repo sudah bergerak).
- `test_pratinjau_menampilkan_rilis_periode_dan_penghapusan_teks_tahunan` gagal
  setelah dua percobaan perbaikan — itu berarti pemahaman tentang penghapusan
  teks tahunan tidak lengkap.
- Ternyata ada jalur penghapusan baris lain di luar
  `hapus_teks_tahunan_master` (mis. DELETE baru di `muat_dataset`) — aturan
  laporan harus ditinjau ulang, jangan ditambal.
- Perbaikan menuntut perubahan `backend/app/schemas/unggahan.py` atau frontend.
- Nomor `KB-50` sudah terpakai kolaborator lain.

## Maintenance notes

- Interaksi yang perlu diawasi: bila kelak `muat_dataset` mulai **menghapus**
  baris yang tidak ada di berkas, `pilih_perubahan` harus ikut melaporkannya;
  sumber kebenarannya tetap `kunci_yang_dihapus`, jangan tambal di dua tempat.
- Duplikasi yang sengaja dibiarkan: `pilih_perubahan` (admin) dan
  `susun_diff_memori` (operator) memakai aturan sama dengan bentuk muatan
  berbeda. Jangan menyatukan keduanya tanpa membahas bentuk respons tiap
  endpoint — jalur operator memakai `nilai_baru`/`nilai_berubah` ber-`asal`,
  jalur admin memakai `periode` dan `usulan_id`.
- Follow-up yang sengaja ditunda: pratinjau admin belum bisa menampilkan daftar
  "baris basis data yang tidak ada di berkas ini" (diperlukan kunci respons
  baru, skema, dan tampilan). Bila kebutuhan itu muncul, tambahkan sebagai kunci
  tersendiri (mis. `nilai_tidak_di_berkas`) — **jangan** mengembalikannya ke
  `nilai_berubah`.
- Reviewer sebaiknya memeriksa: (a) kasus teks tahunan dengan sebagian rilis
  periode dilindungi `usulan_id`; (b) tidak ada kenaikan query akibat refactor
  `_konflik`; (c) `tests/api/test_unggahan.py` yang lama tidak dilonggarkan.
