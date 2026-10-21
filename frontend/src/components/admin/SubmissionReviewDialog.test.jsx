/* @vitest-environment jsdom */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SubmissionReviewDialog, nilaiSaatIni } from "./SubmissionReviewDialog";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const usulan = {
  id: 12,
  id_indikator: "ISV-001",
  wilayah_kode: "65",
  wilayah: "Kalimantan Utara",
  tahun: 2025,
  jenis: "realisasi",
  nilai: 8,
  sumber: "BPS",
};
const detail = { nilai: 0, nilai_teks: null };
let root;
let container;
beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

function render(props = {}) {
  act(() =>
    root.render(
      <SubmissionReviewDialog
        review={{
          submission: usulan,
          detail,
          metadata: { satuan: "Persen", periodisitas: "SEMESTERAN" },
          files: [{ id: 1, nama_file: "surat.pdf" }],
        }}
        loading={false}
        loadError=""
        decisionError=""
        canDecide
        saving={false}
        onClose={() => {}}
        onApprove={() => {}}
        onReject={() => {}}
        onOpenEvidence={() => {}}
        {...props}
      />,
    ),
  );
  return document.querySelector('[role="dialog"]');
}

describe("tinjauan usulan", () => {
  it("membedakan nol, teks, dan nilai kosong", () => {
    expect(nilaiSaatIni(detail)).toBe(0);
    expect(nilaiSaatIni({ nilai: null, nilai_teks: "<5" })).toBe("<5");
    expect(nilaiSaatIni({ nilai: null, nilai_teks: "" })).toBeNull();
    expect(nilaiSaatIni({ nilai: null, nilai_teks: null })).toBeNull();
    expect(render().textContent).toContain("Nilai saat ini0");
    expect(
      render({
        review: {
          submission: { ...usulan, periode: 1 },
          detail,
          metadata: { satuan: "Persen", periodisitas: "SEMESTERAN" },
          files: [],
        },
      }).textContent,
    ).toContain("Semester 1 · 2025");
    expect(document.querySelector('[role="dialog"]').textContent).toContain(
      "Persen",
    );
  });

  it("meminta pengakuan sebelum persetujuan dan membuka bukti lewat callback", () => {
    const decision = vi.fn();
    const evidence = vi.fn();
    const dialog = render({ onApprove: decision, onOpenEvidence: evidence });
    const approve = [...dialog.querySelectorAll("button")].find(
      (node) => node.textContent === "Setujui usulan",
    );
    expect(approve.disabled).toBe(true);
    act(() => dialog.querySelector('[role="checkbox"]').click());
    expect(approve.disabled).toBe(false);
    act(() => dialog.querySelector(".evidence-file").click());
    expect(evidence).toHaveBeenCalledWith({ id: 1, nama_file: "surat.pdf" });
    act(() => approve.click());
    expect(decision).toHaveBeenCalledTimes(1);
  });

  it("menahan penolakan kosong dan tombol selama penyimpanan", () => {
    const decision = vi.fn();
    const dialog = render({ onReject: decision });
    act(() => dialog.querySelectorAll('input[name="keputusan"]')[1].click());
    const reject = [...dialog.querySelectorAll("button")].find(
      (node) => node.textContent === "Tolak usulan",
    );
    expect(reject.disabled).toBe(true);
    const textarea = dialog.querySelector("textarea");
    act(() => {
      Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        "value",
      ).set.call(textarea, "  Tidak sesuai  ");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => reject.click());
    expect(decision).toHaveBeenCalledWith("Tidak sesuai");
    render({ onReject: decision, saving: true });
    expect(
      document.querySelector(".portal-review-actions button[type='submit']")
        .disabled,
    ).toBe(true);
  });

  it("menawarkan ulang pemuatan dan menampilkan kesalahan keputusan", () => {
    const retry = vi.fn();
    const dialog = render({ loadError: "Gagal memuat", onRetryLoad: retry });
    expect(dialog.textContent).toContain("Gagal memuat");
    act(() =>
      [...dialog.querySelectorAll("button")]
        .find((button) => button.textContent === "Coba lagi")
        .click(),
    );
    expect(retry).toHaveBeenCalledTimes(1);
    render({ decisionError: "Keputusan gagal" });
    expect(document.querySelector('[role="alert"]').textContent).toContain(
      "Keputusan gagal",
    );
  });

  it("menahan penutupan selama keputusan disimpan", () => {
    const close = vi.fn();
    const dialog = render({ saving: true, onClose: close });
    expect(
      [...dialog.querySelectorAll("button")].find(
        (button) => button.textContent === "Batal",
      ).disabled,
    ).toBe(true);
    act(() =>
      dialog.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      ),
    );
    expect(close).not.toHaveBeenCalled();
  });
});
