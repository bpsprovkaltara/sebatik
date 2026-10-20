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
        submission={usulan}
        detail={detail}
        files={[{ id: 1, nama_file: "surat.pdf" }]}
        loading={false}
        error=""
        saving={false}
        onClose={() => {}}
        onDecision={() => {}}
        onEvidence={() => {}}
        {...props}
      />,
    ),
  );
  return document.querySelector('[role="dialog"]');
}

describe("tinjauan usulan", () => {
  it("membedakan nol, teks, dan nilai kosong", () => {
    expect(nilaiSaatIni(detail, usulan)).toBe(0);
    expect(nilaiSaatIni({ nilai: null, nilai_teks: "<5" }, usulan)).toBe("<5");
    expect(nilaiSaatIni({ nilai: null, nilai_teks: null }, usulan)).toBeNull();
    expect(nilaiSaatIni(detail, { ...usulan, periode: 1 })).toBe(0);
    expect(render().textContent).toContain("Nilai saat ini0");
  });

  it("meminta pengakuan sebelum persetujuan dan membuka bukti lewat callback", () => {
    const decision = vi.fn();
    const evidence = vi.fn();
    const dialog = render({ onDecision: decision, onEvidence: evidence });
    const approve = [...dialog.querySelectorAll("button")].find(
      (node) => node.textContent === "Setujui usulan",
    );
    expect(approve.disabled).toBe(true);
    act(() => dialog.querySelector('[role="checkbox"]').click());
    expect(approve.disabled).toBe(false);
    act(() => dialog.querySelector(".evidence-file").click());
    expect(evidence).toHaveBeenCalledWith({ id: 1, nama_file: "surat.pdf" });
    act(() => approve.click());
    expect(decision).toHaveBeenCalledWith("DISETUJUI", "");
  });

  it("menahan penolakan kosong dan tombol selama penyimpanan", () => {
    const decision = vi.fn();
    const dialog = render({ onDecision: decision });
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
    expect(decision).toHaveBeenCalledWith("DITOLAK", "Tidak sesuai");
    render({ onDecision: decision, saving: true });
    expect(
      document.querySelector(".portal-review-actions button[type='submit']")
        .disabled,
    ).toBe(true);
  });
});
