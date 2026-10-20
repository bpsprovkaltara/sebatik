"""E2E peran operator: login pertama, usulan tunggal, dan usulan massal."""

from __future__ import annotations

import pytest
from playwright.sync_api import expect
from skenario.aktor import harus
from skenario.benih import BULUNGAN, SANDI, SANDI_AWAL
from skenario.berkas import PDF_MINI, workbook_pemenuhan

from .langkah import id_dari, masuk_ui, pilih_opsi

pytestmark = pytest.mark.e2e


def _ganti_sandi(halaman, lama: str, baru: str) -> None:
    form = halaman.locator('[data-uji="form-ganti-sandi"]')
    form.locator('input[name="password_lama"]').fill(lama)
    form.locator('input[name="password_baru"]').fill(baru)
    form.locator('input[name="password_ulang"]').fill(baru)
    form.get_by_role("button", name="Simpan kata sandi").click()


@pytest.mark.kasus("KB-10", "KB-11")
def test_login_pertama_wajib_ganti_sandi_yang_berbeda(halaman, server):
    harus(server.dunia.aktor("admin").buat_akun("operator.pertama", "OPERATOR", BULUNGAN), 200)

    masuk_ui(halaman, "operator.pertama", SANDI_AWAL)
    expect(halaman.locator('[data-uji="form-ganti-sandi"]')).to_be_visible()

    _ganti_sandi(halaman, SANDI_AWAL, SANDI_AWAL)
    expect(halaman.locator('[data-uji="pesan"]')).to_contain_text("berbeda")

    _ganti_sandi(halaman, SANDI_AWAL, "Sandi-Operator-Pertama-2026!")
    expect(halaman.locator('[data-uji="form-usulan"]')).to_be_visible()


@pytest.mark.kasus("KB-48")
def test_usulan_operator_disetujui_verifikator_sampai_angka_publik(halaman, halaman_lain, tmp_path):
    bukti = tmp_path / "bukti.pdf"
    bukti.write_bytes(PDF_MINI)

    masuk_ui(halaman, "operator.6501", SANDI)
    form = halaman.locator('[data-uji="form-usulan"]')
    pilih_opsi(halaman, "Indikator yang dikirim", "PDRB per Kapita")
    form.locator('input[name="tahun"]').fill("2025")
    form.locator('input[name="nilai"]').fill("123.45")
    form.locator('input[name="sumber"]').fill("BRS Bulungan")
    form.locator('input[name="bukti"]').set_input_files(str(bukti))
    form.get_by_role("button", name="Tinjau usulan").click()
    expect(form.get_by_text("Periksa sebelum dikirim")).to_be_visible()
    form.get_by_role("button", name="Kirim untuk disetujui").click()
    pesan = halaman.locator('[data-uji="pesan"]')
    expect(pesan).to_contain_text("dikirim untuk verifikasi")
    usulan_id = id_dari(pesan.inner_text())

    verifikator = halaman_lain()
    masuk_ui(verifikator, "verifikator.65", SANDI)
    verifikator.locator(f'[data-uji="usulan-{usulan_id}"] [data-uji="tinjau-usulan"]').click()
    dialog = verifikator.get_by_role("dialog", name=f"Tinjau usulan #{usulan_id}")
    expect(dialog.get_by_text("Nilai saat ini")).to_be_visible()
    expect(dialog.get_by_text("123,45")).to_be_visible()
    verifikator.evaluate("""() => {
        const buka = window.open;
        window.open = function(url, ...opsi) {
            window.__urlBuktiDibuka = url;
            return buka.call(this, url, ...opsi);
        };
    }""")
    with verifikator.expect_popup() as popup:
        dialog.get_by_role("button", name="bukti.pdf").click()
    assert verifikator.evaluate("window.__urlBuktiDibuka").startswith("blob:")
    popup.value.close()
    dialog.get_by_role("checkbox").check()
    dialog.get_by_role("button", name="Setujui usulan").click()
    expect(verifikator.locator('[data-uji="pesan"]')).to_contain_text("Usulan disetujui")

    halaman.reload()
    expect(halaman.locator(f'[data-uji="usulan-{usulan_id}"] [data-uji="status-usulan"]')).to_contain_text("DISETUJUI")
    publik = halaman.evaluate(
        "async () => (await fetch('/api/v1/capaian-explorer/ISV-001?wilayah_kode=6501&tahun=2025')).json()"
    )
    assert publik["nilai_tahun"] == 123.45


@pytest.mark.kasus("KB-49")
def test_batch_massal_ditolak_terlihat_operator_beserta_alasan(halaman, halaman_lain, tmp_path):
    berkas = tmp_path / "pemenuhan.xlsx"
    berkas.write_bytes(workbook_pemenuhan(BULUNGAN))
    bukti = tmp_path / "bukti.pdf"
    bukti.write_bytes(PDF_MINI)

    masuk_ui(halaman, "operator.6501", SANDI)
    halaman.locator('[data-uji="input-berkas-massal"]').set_input_files(str(berkas))
    halaman.locator('[data-uji="input-bukti-massal"]').set_input_files(str(bukti))
    halaman.locator('[data-uji="tombol-kirim-massal"]').click()
    kabar = halaman.locator('[data-uji="kabar-massal"]')
    expect(kabar).to_contain_text("menunggu verifikasi")
    batch_id = id_dari(kabar.inner_text())
    assert halaman.locator('[data-uji="lihat-batch"]').count() == 0

    verifikator = halaman_lain()
    verifikator.set_viewport_size({"width": 320, "height": 844})
    masuk_ui(verifikator, "verifikator.65", SANDI)
    verifikator.locator(f'[data-uji="batch-{batch_id}"] [data-uji="lihat-batch"]').click()
    dialog = verifikator.get_by_role("dialog", name=f"Pratinjau batch #{batch_id}")
    expect(dialog.locator('[data-uji="ringkasan-massal"]')).to_contain_text("NILAI VALID")
    expect(dialog.locator('[data-uji="ringkasan-massal"]')).to_contain_text("POTENSI KONFLIK")
    expect(dialog.get_by_role("button", name="bukti.pdf")).to_be_visible()
    assert verifikator.get_by_role("dialog").count() == 1
    assert verifikator.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    with verifikator.expect_popup() as popup:
        dialog.get_by_role("button", name="bukti.pdf").click()
    popup.value.close()
    assert verifikator.get_by_role("dialog").count() == 1
    dialog.get_by_role("radio", name="Tolak").check()
    dialog.get_by_role("textbox", name="Alasan penolakan").fill("Angka belum final")
    verifikator.locator('[data-uji="tombol-tolak-massal"]').click()
    expect(verifikator.locator('[data-uji="kabar-massal"]')).to_contain_text("ditolak")

    halaman.reload()
    baris = halaman.locator(f'[data-uji="batch-{batch_id}"]')
    expect(baris).to_contain_text("DITOLAK")
    expect(baris).to_contain_text("Alasan: Angka belum final")
