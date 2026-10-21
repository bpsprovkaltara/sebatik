"""Aktor: satu pengguna yang bekerja lewat HTTP, persis seperti klien sungguhan.

Aktor tidak pernah menulis basis data. Tes boleh MEMBACA basis data untuk
menegaskan hasil, tetapi setiap perubahan keadaan lewat API — supaya yang
teruji adalah perilaku yang dilihat pengguna, bukan jalan pintas repository.
"""

from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient
from httpx import Response

from .benih import SANDI_AWAL
from .berkas import MIME_XLSX, bukti_pdf

Lampiran = tuple[str, bytes, str]


def harus(respons: Response, kode: int) -> Response:
    """Tegaskan kode status dengan pesan yang langsung menunjukkan isi galat."""
    assert respons.status_code == kode, (
        f"{respons.request.method} {respons.request.url} -> {respons.status_code}: {respons.text}"
    )
    return respons


class Aktor:
    def __init__(self, klien: TestClient, username: str, sandi: str) -> None:
        self.klien = klien
        self.username = username
        self.sandi = sandi
        self.header: dict[str, str] = {}

    # --- sesi ---------------------------------------------------------------
    def masuk(self, sandi: str | None = None) -> Response:
        respons = self.klien.post(
            "/api/v1/auth/login", data={"username": self.username, "password": sandi or self.sandi}
        )
        if respons.status_code == 200:
            self.header = {"Authorization": f"Bearer {respons.json()['access_token']}"}
        return respons

    def segarkan(self) -> Response:
        return self.klien.post("/api/v1/auth/refresh")

    def ganti_sandi(self, lama: str, baru: str) -> Response:
        respons = self.klien.post(
            "/api/v1/auth/ganti-password",
            headers=self.header,
            data={"password_lama": lama, "password_baru": baru, "password_ulang": baru},
        )
        if respons.status_code == 200:
            self.sandi = baru
        return respons

    def get(self, jalur: str, **opsi: Any) -> Response:
        return self.klien.get(jalur, headers=self.header, **opsi)

    def _post(self, jalur: str, **opsi: Any) -> Response:
        return self.klien.post(jalur, headers=self.header, **opsi)

    # --- akun (admin) -------------------------------------------------------
    def buat_akun(
        self, username: str, peran: str, wilayah_kode: str | None = None, *, sandi: str = SANDI_AWAL
    ) -> Response:
        data = {"username": username, "nama": username, "password": sandi, "peran": peran}
        if wilayah_kode is not None:
            data["wilayah_kode"] = wilayah_kode
        return self._post("/api/v1/admin/pengguna", data=data)

    def id_akun(self, username: str) -> int:
        daftar = harus(self.get("/api/v1/admin/pengguna"), 200).json()["data"]
        return next(akun["id"] for akun in daftar if akun["username"] == username)

    def ubah_status(self, pengguna_id: int, aktif: bool) -> Response:
        return self.klien.patch(
            f"/api/v1/admin/pengguna/{pengguna_id}/status", headers=self.header, data={"aktif": str(aktif).lower()}
        )

    def reset_sandi(self, pengguna_id: int, baru: str) -> Response:
        return self._post(f"/api/v1/admin/pengguna/{pengguna_id}/reset-password", data={"password_baru": baru})

    # --- indikator (admin) --------------------------------------------------
    def buat_indikator(self, id_indikator: str, **field: Any) -> Response:
        kategori, nomor = id_indikator.split("-")
        data = {"id_indikator": id_indikator, "kategori": kategori, "nomor": int(nomor)}
        data.setdefault("nama_indikator", f"Indikator {id_indikator}")
        return self._post("/api/v1/admin/indikator", data={**data, **field})

    def perbarui_indikator(self, id_indikator: str, nama_indikator: str, **field: Any) -> Response:
        kategori, nomor = id_indikator.split("-")
        data = {"kategori": kategori, "nomor": int(nomor), "nama_indikator": nama_indikator, **field}
        return self.klien.put(f"/api/v1/admin/indikator/{id_indikator}", headers=self.header, data=data)

    def hapus_indikator(self, id_indikator: str, *, konfirmasi: bool = True) -> Response:
        return self.klien.delete(
            f"/api/v1/admin/indikator/{id_indikator}",
            headers=self.header,
            params={"konfirmasi": str(konfirmasi).lower()},
        )

    def koreksi_arah_baik(self, id_indikator: str, arah: str) -> Response:
        return self.klien.put(f"/api/v1/arah-baik/{id_indikator}", headers=self.header, data={"arah_baik": arah})

    # --- usulan tunggal -----------------------------------------------------
    def kirim_usulan(
        self,
        id_indikator: str = "ISV-001",
        *,
        tahun: int | str = 2024,
        jenis: str = "realisasi",
        nilai: str = "12.5",
        periode: str = "",
        sumber: str = "BRS",
        wilayah_kode: str | None = None,
        bukti: list[Lampiran] | None = None,
    ) -> Response:
        """`nilai` sengaja string: kasus batas mengirim 'nan', 'inf', '1e309'."""
        data = {
            "id_indikator": id_indikator,
            "tahun": str(tahun),
            "jenis": jenis,
            "nilai": nilai,
            "periode": periode,
            "sumber": sumber,
        }
        if wilayah_kode is not None:
            data["wilayah_kode"] = wilayah_kode
        lampiran = [bukti_pdf()] if bukti is None else bukti
        berkas = [("bukti", item) for item in lampiran]
        return self._post("/api/v1/admin/usulan", data=data, files=berkas or None)

    def putuskan(self, usulan_id: int, keputusan: str, alasan: str | None = None) -> Response:
        data = {"keputusan": keputusan}
        if alasan:
            data["alasan"] = alasan
        return self._post(f"/api/v1/admin/usulan/{usulan_id}/verifikasi", data=data)

    def daftar_usulan(self) -> list[dict[str, Any]]:
        return harus(self.get("/api/v1/admin/usulan"), 200).json()["data"]

    # --- usulan massal ------------------------------------------------------
    def unduh_template(self) -> Response:
        return self.get("/api/v1/usulan-massal/template")

    def unggah_massal(
        self, isi: bytes, *, bukti: list[Lampiran] | None = None, nama: str = "pemenuhan.xlsx"
    ) -> Response:
        lampiran = [bukti_pdf()] if bukti is None else bukti
        berkas = [("berkas", (nama, isi, MIME_XLSX))] + [("bukti", item) for item in lampiran]
        return self._post("/api/v1/usulan-massal", files=berkas)

    def putuskan_massal(self, massal_id: int, keputusan: str, alasan: str | None = None) -> Response:
        data = {"keputusan": keputusan}
        if alasan:
            data["alasan"] = alasan
        return self._post(f"/api/v1/usulan-massal/{massal_id}/verifikasi", data=data)

    # --- unggahan Excel admin -----------------------------------------------
    def unggah_admin(self, isi: bytes, nama: str = "master.xlsx") -> Response:
        return self._post("/api/v1/admin/unggah/pratinjau", files={"file": (nama, isi, MIME_XLSX)})

    def setujui_unggahan(self, unggahan_id: int) -> Response:
        return self._post(f"/api/v1/admin/unggah/{unggahan_id}/setujui")

    def tolak_unggahan(self, unggahan_id: int, alasan: str) -> Response:
        return self._post(f"/api/v1/admin/unggah/{unggahan_id}/tolak", data={"alasan": alasan})
