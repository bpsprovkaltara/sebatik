import { EmptyState } from "../ui/async-state";
import { Eye, ListChecks } from "lucide-react";
import { dateText, fmt } from "../../lib/format";

export function SubmissionTable({
  rows,
  canDecide = false,
  onReview,
  onCorrect,
}) {
  return (
    <div className="table-scroll">
      <table className="workspace-table">
        <thead>
          <tr>
            <th>Indikator</th>
            <th>Wilayah / pengusul</th>
            <th>Realisasi</th>
            <th>Bukti</th>
            <th>Status</th>
            <th>Keputusan / aksi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} data-uji={`usulan-${row.id}`}>
              <td>
                <b>{row.id_indikator}</b>
                <small>
                  Usulan #{row.id} · {dateText(row.dibuat_pada)}
                </small>
              </td>
              <td>
                {row.wilayah}
                <small>{row.pengusul}</small>
              </td>
              <td>
                <b>{row.nilai == null ? "—" : fmt.format(row.nilai)}</b>
                <small>
                  {row.tahun} · {row.sumber}
                </small>
              </td>
              <td>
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
              </td>
              <td>
                <span
                  data-uji="status-usulan"
                  className={`submission-status ${row.status.toLowerCase()}`}
                >
                  {row.status.replaceAll("_", " ")}
                </span>
                {row.alasan_verifikasi && (
                  <small>Alasan: {row.alasan_verifikasi}</small>
                )}
              </td>
              <td>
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
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && (
        <EmptyState
          icon={ListChecks}
          compact
          title="Belum ada usulan"
          desc="Usulan yang dikirim operator akan tampil di sini."
        />
      )}
    </div>
  );
}
