import { useEffect, useState } from "react";
import { AlertTriangle, Eye } from "lucide-react";
import { Alert, AlertDescription } from "../ui/alert";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { ScrollArea } from "../ui/scroll-area";
import { fmt } from "../../lib/format";

export function nilaiSaatIni(detail) {
  if (!detail) return null;
  const nilai = detail.nilai ?? detail.nilai_teks;
  return nilai === "" ? null : (nilai ?? null);
}

function labelPeriode(submission, metadata) {
  if (submission.periode == null) return `Tahun ${submission.tahun}`;
  const jenis =
    {
      SEMESTERAN: "Semester",
      TRIWULANAN: "Triwulan",
      BULANAN: "Bulan",
    }[metadata?.periodisitas] || "Periode";
  return `${jenis} ${submission.periode} · ${submission.tahun}`;
}

export function SubmissionReviewDialog({
  review,
  loading,
  loadError,
  decisionError,
  canDecide,
  saving,
  onRetryLoad,
  onClose,
  onRestoreFocus,
  onOpenEvidence,
  onApprove,
  onReject,
}) {
  const submission = review?.submission;
  const files = review?.files || [];
  const [acknowledged, setAcknowledged] = useState(false);
  const [reason, setReason] = useState("");
  const [decision, setDecision] = useState("DISETUJUI");
  useEffect(() => {
    setAcknowledged(false);
    setReason("");
    setDecision("DISETUJUI");
  }, [submission?.id]);
  const current = nilaiSaatIni(review?.detail);
  const submit = (event) => {
    event.preventDefault();
    if (!canDecide || saving || loading || loadError) return;
    if (decision === "DISETUJUI" && !acknowledged) return;
    if (decision === "DITOLAK" && !reason.trim()) return;
    if (decision === "DISETUJUI") onApprove();
    else onReject(reason.trim());
  };

  return (
    <Dialog
      open={Boolean(submission)}
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent
        className="portal-review-dialog !max-w-[680px]"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus?.();
        }}
        onEscapeKeyDown={(event) => {
          if (saving) event.preventDefault();
        }}
        onInteractOutside={(event) => {
          if (saving) event.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>Tinjau usulan #{submission?.id}</DialogTitle>
          <DialogDescription>
            {submission?.id_indikator} · {submission?.wilayah} ·{" "}
            {submission?.tahun}
          </DialogDescription>
        </DialogHeader>
        {loading ? (
          <p role="status">Memuat nilai dan bukti…</p>
        ) : loadError ? (
          <Alert variant="destructive">
            <AlertTriangle size={16} />
            <AlertDescription>{loadError}</AlertDescription>
            <Button type="button" variant="outline" onClick={onRetryLoad}>
              Coba lagi
            </Button>
          </Alert>
        ) : (
          submission && (
            <form onSubmit={submit}>
              <ScrollArea className="portal-review-scroll">
                <dl className="portal-review-values">
                  <div>
                    <dt>Nilai saat ini</dt>
                    <dd>
                      {current === null
                        ? "Belum ada nilai"
                        : typeof current === "number"
                          ? fmt.format(current)
                          : current}
                    </dd>
                  </div>
                  <div>
                    <dt>Nilai usulan</dt>
                    <dd>
                      {submission.nilai == null
                        ? submission.nilai_teks || "Belum tersedia"
                        : fmt.format(submission.nilai)}
                    </dd>
                  </div>
                  <div>
                    <dt>Jenis dan periode</dt>
                    <dd>
                      {submission.jenis} ·{" "}
                      {labelPeriode(submission, review?.metadata)}
                    </dd>
                  </div>
                  <div>
                    <dt>Satuan</dt>
                    <dd>{review?.metadata?.satuan || "Belum tercatat"}</dd>
                  </div>
                  <div>
                    <dt>Sumber</dt>
                    <dd>{submission.sumber || "Belum tersedia"}</dd>
                  </div>
                </dl>
                <h3>Bukti pendukung</h3>
                {files.length ? (
                  files.map((file) => (
                    <button
                      className="evidence-file"
                      type="button"
                      key={file.id}
                      onClick={() => onOpenEvidence(file)}
                    >
                      <Eye size={16} aria-hidden="true" /> {file.nama_file}
                    </button>
                  ))
                ) : (
                  <p>Belum ada bukti pendukung.</p>
                )}
                {canDecide && (
                  <fieldset className="portal-review-decision">
                    <legend>Keputusan</legend>
                    <label>
                      <input
                        type="radio"
                        name="keputusan"
                        checked={decision === "DISETUJUI"}
                        onChange={() => setDecision("DISETUJUI")}
                      />{" "}
                      Setujui
                    </label>
                    <label>
                      <input
                        type="radio"
                        name="keputusan"
                        checked={decision === "DITOLAK"}
                        onChange={() => setDecision("DITOLAK")}
                      />{" "}
                      Tolak
                    </label>
                  </fieldset>
                )}
                {canDecide &&
                  (decision === "DISETUJUI" ? (
                    <label className="portal-review-ack">
                      <Checkbox
                        checked={acknowledged}
                        onCheckedChange={(value) =>
                          setAcknowledged(value === true)
                        }
                      />{" "}
                      Saya telah memeriksa nilai dan bukti pendukung.
                    </label>
                  ) : (
                    <label className="portal-review-reason">
                      Alasan penolakan
                      <textarea
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        required
                      />
                    </label>
                  ))}
              </ScrollArea>
              {decisionError && (
                <Alert variant="destructive" role="alert">
                  <AlertTriangle size={16} />
                  <AlertDescription>{decisionError}</AlertDescription>
                </Alert>
              )}
              <DialogFooter className="portal-review-actions">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  disabled={saving}
                >
                  Batal
                </Button>
                {canDecide && (
                  <Button
                    type="submit"
                    disabled={
                      saving ||
                      (decision === "DISETUJUI"
                        ? !acknowledged
                        : !reason.trim())
                    }
                  >
                    {saving
                      ? "Menyimpan…"
                      : decision === "DISETUJUI"
                        ? "Setujui usulan"
                        : "Tolak usulan"}
                  </Button>
                )}
              </DialogFooter>
            </form>
          )
        )}
      </DialogContent>
    </Dialog>
  );
}
