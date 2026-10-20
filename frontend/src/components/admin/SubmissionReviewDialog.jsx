import { useEffect, useState } from "react";
import { AlertTriangle, Eye } from "lucide-react";
import { Alert, AlertDescription } from "../ui/alert";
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

export function nilaiSaatIni(detail, usulan) {
  if (!detail || !usulan) return null;
  return detail.nilai ?? detail.nilai_teks ?? null;
}

export function SubmissionReviewDialog({
  submission,
  detail,
  files = [],
  loading,
  error,
  saving,
  onClose,
  onRestoreFocus,
  onDecision,
  onEvidence,
}) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [reason, setReason] = useState("");
  const [decision, setDecision] = useState("DISETUJUI");
  useEffect(() => {
    setAcknowledged(false);
    setReason("");
    setDecision("DISETUJUI");
  }, [submission?.id]);
  const current = submission ? nilaiSaatIni(detail, submission) : null;
  const submit = (event) => {
    event.preventDefault();
    if (saving || loading || error) return;
    if (decision === "DISETUJUI" && !acknowledged) return;
    if (decision === "DITOLAK" && !reason.trim()) return;
    onDecision(decision, reason.trim());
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
        ) : error ? (
          <Alert variant="destructive">
            <AlertTriangle size={16} />
            <AlertDescription>{error}</AlertDescription>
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
                      {submission.nilai === null ||
                      submission.nilai === undefined
                        ? "—"
                        : fmt.format(submission.nilai)}
                    </dd>
                  </div>
                  <div>
                    <dt>Jenis dan periode</dt>
                    <dd>
                      {submission.jenis} · {submission.tahun}
                      {submission.periode != null
                        ? ` · periode ${submission.periode}`
                        : ""}
                    </dd>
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
                      onClick={() => onEvidence(file)}
                    >
                      <Eye size={16} aria-hidden="true" /> {file.nama_file}
                    </button>
                  ))
                ) : (
                  <p>Belum ada bukti pendukung.</p>
                )}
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
                {decision === "DISETUJUI" ? (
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
                )}
              </ScrollArea>
              <DialogFooter className="portal-review-actions">
                <button type="button" onClick={onClose} disabled={saving}>
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    saving ||
                    (decision === "DISETUJUI" ? !acknowledged : !reason.trim())
                  }
                >
                  {saving
                    ? "Menyimpan…"
                    : decision === "DISETUJUI"
                      ? "Setujui usulan"
                      : "Tolak usulan"}
                </button>
              </DialogFooter>
            </form>
          )
        )}
      </DialogContent>
    </Dialog>
  );
}
