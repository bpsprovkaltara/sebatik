"""Derivasi klasifikasi kerangka pembangunan dari workbook klasifikasi.

Empat dimensi kerangka — sasaran visi (5), misi/agenda (8), arah IE (17),
indikator utama (45) — tidak pernah tertulis eksplisit sebagai satu kolom;
semuanya diturunkan dari dua kolom, dibedakan kategori:

- `sasaran_visi`    (ISV) : kolom "Arah Pembangunan".
- `misi_agenda`     (IUP) : kolom "Kelompok / Pilar" (kelima pilar transformasi).
- `arah_ie`         (IUP) : kolom "Arah Pembangunan" (kode IE1–IE17).
- `indikator_induk` (IUP) : nomor bulat di depan "Kode Indikator" (1–45);
                            nama kelompoknya diturunkan dari "Nama Indikator".

Kolom "Arah Pembangunan" karena itu bermakna berbeda tergantung kategori —
kewaspadaan yang sama dengan `scripts/ekspor_seed_indikator.py`.

Pemakai tunggal logika ini adalah ekspor seed (`scripts/ekspor_seed_indikator.py`)
dan transformasi dataset (`src.etl.database`), supaya keduanya tidak punya dua
salinan aturan yang bisa menyimpang.
"""

from __future__ import annotations

import re
from typing import Any

from ..common import clean_text

# Nomor induk = digit di awal kode ("2.a" -> 2, "5.a.1" -> 5).
POLA_KODE = re.compile(r"^(\d+)")
# Penanda urutan pada nama yang bersumber dari sub-kode ("a. Persentase ...").
POLA_PREFIX_URUT = re.compile(r"^[a-z]\.\s*")


def _nomor_induk(kode: str | None) -> int | None:
    if not kode:
        return None
    cocok = POLA_KODE.match(kode)
    return int(cocok.group(1)) if cocok else None


def _bersih_nama(teks: str | None) -> str | None:
    """Rapikan nama kelompok: buang penanda urutan depan dan sisa tanda di belakang."""
    if teks is None:
        return None
    t = re.sub(r"\s+", " ", teks).strip()
    t = POLA_PREFIX_URUT.sub("", t)
    t = t.rstrip(": -")
    return clean_text(t) or None


def _nama_induk(anggota: list[dict[str, Any]]) -> str | None:
    """Satu nama kanonik untuk seluruh anggota satu nomor induk.

    Baris berkode bulat penuh (mis. "8") adalah sumber nama yang tepercaya.
    Bila hanya ada baris bersub-kode ("8.a"), dipakai prefix sebelum ':' yang
    paling pendek — yang paling umum, paling tidak spesifik. Bila tak ada yang
    memuat ':', dipakai nama terpendek anggota.
    """
    eksak = next(
        (a for a in anggota if a.get("kode_indikator") == str(a.get("nomor_induk"))),
        None,
    )
    if eksak is not None:
        nama = clean_text(eksak.get("nama_indikator"))
        if nama and ":" in nama:
            nama = nama.split(":", 1)[0]
        return _bersih_nama(nama)
    kandidat: set[str] = set()
    for a in anggota:
        nama = clean_text(a.get("nama_indikator")) or ""
        kandidat.add(nama.split(":", 1)[0] if ":" in nama else nama)
    terbersih = {k for k in (_bersih_nama(k) for k in kandidat) if k}
    return min(terbersih, key=len) if terbersih else None


def klasifikasi_kerangka(baris: list[dict[str, Any]]) -> dict[str, dict[str, str | None]]:
    """Derivasi empat dimensi kerangka beserta pembagian kolom arah per kategori.

    Setiap elemen `baris` adalah dict dengan kunci `id_indikator`, `kategori`,
    `kelompok`, `arah_pembangunan`, `kode_indikator`, `nama_indikator` (nilai
    mentah sel). Hasilnya `{id_indikator: {sasaran_visi, misi_agenda, arah_ie,
    indikator_induk, arah_pembangunan}}`. Baris tanpa ID atau kategori yang
    tidak dikenal dilewati.
    """
    pengelompok: dict[int, list[dict[str, Any]]] = {}
    hasil: dict[str, dict[str, str | None]] = {}
    for satu in baris:
        iid = clean_text(satu.get("id_indikator"))
        kategori = (clean_text(satu.get("kategori")) or "").upper()
        if not iid or kategori not in {"ISV", "IUP"}:
            continue
        arah = clean_text(satu.get("arah_pembangunan"))
        kolom: dict[str, str | None] = {
            "sasaran_visi": arah if kategori == "ISV" else None,
            "misi_agenda": clean_text(satu.get("kelompok")) if kategori == "IUP" else None,
            "arah_ie": arah if kategori == "IUP" else None,
            "indikator_induk": None,
            "arah_pembangunan": arah if kategori == "ISV" else None,
        }
        if kategori == "IUP":
            nomor = _nomor_induk(clean_text(satu.get("kode_indikator")))
            if nomor is not None:
                pengelompok.setdefault(nomor, []).append(
                    {
                        "id_indikator": iid,
                        "kode_indikator": clean_text(satu.get("kode_indikator")),
                        "nama_indikator": clean_text(satu.get("nama_indikator")),
                        "nomor_induk": nomor,
                    }
                )
        hasil[iid] = kolom
    for anggota in pengelompok.values():
        nama = _nama_induk(anggota)
        for a in anggota:
            hasil[a["id_indikator"]]["indikator_induk"] = nama
    return hasil
