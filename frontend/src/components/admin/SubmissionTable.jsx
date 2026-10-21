import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../ui/empty";
import { Eye, ListChecks } from "lucide-react";
import { dateText, fmt } from "../../lib/format";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";

export function SubmissionTable({
  rows,
  canDecide = false,
  onReview,
  onCorrect,
}) {
  return (
    <div className="overflow-auto overscroll-x-contain">
      <Table className="workspace-table">
        <TableHeader>
          <TableRow>
            <TableHead>Indikator</TableHead>
            <TableHead>Wilayah / pengusul</TableHead>
            <TableHead className="numeric-cell">Realisasi</TableHead>
            <TableHead>Bukti</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Keputusan / aksi</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id} data-uji={`usulan-${row.id}`}>
              <TableCell>
                <b>{row.id_indikator}</b>
                <small>
                  Usulan #{row.id} · {dateText(row.dibuat_pada)}
                </small>
              </TableCell>
              <TableCell>
                {row.wilayah}
                <small>{row.pengusul}</small>
              </TableCell>
              <TableCell className="numeric-cell">
                <b>
                  {row.nilai == null
                    ? row.nilai_teks || "Belum tersedia"
                    : fmt.format(row.nilai)}
                </b>
                <small>
                  {row.tahun} · {row.sumber}
                </small>
              </TableCell>
              <TableCell>
                {canDecide ? (
                  <span>{row.jumlah_bukti} file</span>
                ) : (
                  <button
                    type="button"
                    className="evidence-button"
                    onClick={(event) => onReview(row, event.currentTarget)}
                  >
                    <Eye size={14} aria-hidden="true" />
                    Lihat {row.jumlah_bukti} file
                  </button>
                )}
              </TableCell>
              <TableCell>
                <span
                  data-uji="status-usulan"
                  className={`submission-status ${row.status.toLowerCase()}`}
                >
                  {row.status.replaceAll("_", " ")}
                </span>
                {row.alasan_verifikasi && (
                  <small>Alasan: {row.alasan_verifikasi}</small>
                )}
              </TableCell>
              <TableCell>
                {canDecide && row.status === "MENUNGGU_VERIFIKASI" ? (
                  <div className="row-actions">
                    <button
                      type="button"
                      data-uji="tinjau-usulan"
                      onClick={(event) => onReview(row, event.currentTarget)}
                    >
                      Tinjau
                    </button>
                  </div>
                ) : onCorrect && row.status !== "MENUNGGU_VERIFIKASI" ? (
                  <button onClick={() => onCorrect(row)}>Ajukan koreksi</button>
                ) : (
                  <small>
                    {row.verifikator
                      ? `Oleh ${row.verifikator}`
                      : "Menunggu verifikator"}
                  </small>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!rows.length && (
        <Empty className="min-h-40 gap-3 p-4">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ListChecks size={20} />
            </EmptyMedia>
            <EmptyTitle>Belum ada usulan</EmptyTitle>
            <EmptyDescription>
              Usulan yang dikirim operator akan tampil di sini.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </div>
  );
}
