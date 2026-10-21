import { RUTE } from "../lib/rute";
import { useToken } from "../auth";
import * as endpoints from "../api/endpoints";
import { ChartSkeleton } from "../components/charts/ChartSkeleton";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../components/ui/empty";
import { Combobox } from "../components/ui/combobox";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { Field, FieldLabel } from "../components/ui/field";
import { Input } from "../components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "../components/ui/dialog";
import { Badge } from "../components/ui/badge";
import { AlertTriangle, Eye, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MetadataModal } from "../components/explorer/MetadataModal";
import { Shell } from "../components/layout/Shell";
import { dateText } from "../lib/format";

function ValidationStatus({ row }) {
  const verified = Boolean(row.terverifikasi_pada);
  return (
    <span className={`validation-state ${verified ? "verified" : "waiting"}`}>
      <i aria-hidden="true" />
      <span>
        {verified ? "Terverifikasi" : "Belum diverifikasi"}
        <small>
          {verified
            ? dateText(row.terverifikasi_pada)
            : "Menunggu data wilayah"}
        </small>
      </span>
    </span>
  );
}

function UpdateStatus({ row }) {
  return (
    <span className="update-cell">
      {row.diperbarui_pada ? (
        <>
          Terakhir diperbarui {dateText(row.diperbarui_pada)}
          <small>oleh {row.update_oleh || "Belum tersedia"}</small>
        </>
      ) : (
        "Belum ada pembaruan"
      )}
    </span>
  );
}

function IndicatorStatus({ row }) {
  return (
    <Badge
      className={`indicator-state ${String(
        row.status_indikator || "BELUM ADA DATA",
      )
        .toLowerCase()
        .replaceAll(" ", "-")}`}
    >
      {row.status_indikator || "Belum tersedia"}
    </Badge>
  );
}

function MetadataButton({ row, onOpen }) {
  return (
    <button
      type="button"
      className="metadata-eye"
      onClick={() => onOpen(row)}
      title={
        row.metadata_tersedia
          ? "Lihat metadata dan tabel nilai"
          : "Metadata belum tersedia"
      }
      aria-label={`Lihat metadata ${row.nama_indikator}`}
    >
      <Eye size={17} />
      <span className="sr-only">Lihat metadata</span>
    </button>
  );
}

export default function ValidityPage() {
  const [data, setData] = useState(null),
    [region, setRegion] = useState("65"),
    [query, setQuery] = useState(""),
    [error, setError] = useState(""),
    [metadata, setMetadata] = useState(null);
  const metadataRequest = useRef(0);
  /* Dibaca dari sumber bersama, bukan langsung dari localStorage: saat pengguna
     menekan Keluar di bilah atas, tabel ini ikut dimuat ulang sebagai tamu. */
  const token = useToken();

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        /* Bukti dukung hanya tampil bagi yang berhak; token disisipkan client,
           dan 401 ditangani di sana — halaman ini tidak perlu tahu caranya. */
        const result = await endpoints.validitas({
          wilayah_kode: region,
          q: query,
        });
        if (!cancelled) {
          setData(result);
          setError("");
        }
      } catch {
        if (!cancelled) setError("Daftar mutu data belum dapat dimuat.");
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [region, query, token]);

  const viewMetadata = async (row) => {
    const requestId = ++metadataRequest.current;
    try {
      setMetadata({
        id_indikator: row.id_indikator,
        nama_indikator: row.nama_indikator,
        loading: true,
      });
      const result = await endpoints.metadataIndikator(row.id_indikator);
      if (metadataRequest.current === requestId) setMetadata(result);
    } catch {
      if (metadataRequest.current === requestId) {
        setMetadata(null);
        setError("Metadata belum dapat dimuat. Coba lagi nanti.");
      }
    }
  };

  return (
    <Shell
      active={RUTE.validitas}
      title="Mutu Data"
      subtitle="Status verifikasi, pembaruan, dan metadata setiap indikator menurut wilayah"
    >
      {error && (
        <div className="error">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      <Card className="validity-panel portal-card">
        <CardHeader>
          <CardTitle>
            <h2>Daftar Indikator</h2>
          </CardTitle>
          <div className="validity-toolbar portal-validity-toolbar">
            <Field>
              <FieldLabel htmlFor="validitas-wilayah">Wilayah</FieldLabel>
              <Combobox
                id="validitas-wilayah"
                value={region}
                onChange={setRegion}
                options={(data?.wilayah_opsi || []).map((x) => ({
                  value: x.kode,
                  label: x.nama,
                }))}
                ariaLabel="Wilayah"
                placeholder="Pilih wilayah"
              />
            </Field>
            <Field className="portal-search-field">
              <FieldLabel htmlFor="validitas-cari">Cari Indikator</FieldLabel>
              <div className="portal-search-control">
                <Search size={17} aria-hidden="true" />
                <Input
                  id="validitas-cari"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari nama atau kode indikator..."
                  aria-label="Cari indikator"
                />
              </div>
            </Field>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-auto overscroll-x-contain portal-validity-desktop">
            <Table className="validity-table">
              <TableHeader>
                <TableRow>
                  <TableHead>Nama indikator</TableHead>
                  <TableHead>Instansi pengampu</TableHead>
                  <TableHead>Validasi</TableHead>
                  <TableHead>Pembaruan</TableHead>
                  <TableHead>Status indikator</TableHead>
                  <TableHead>Metadata</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.data || []).map((row) => (
                  <TableRow key={row.id_indikator}>
                    <TableCell>
                      <b>{row.nama_indikator}</b>
                      <small>{row.id_indikator}</small>
                    </TableCell>
                    <TableCell>
                      {row.instansi_pengampu || "Belum tersedia"}
                    </TableCell>
                    <TableCell>
                      <ValidationStatus row={row} />
                    </TableCell>
                    <TableCell>
                      <UpdateStatus row={row} />
                    </TableCell>
                    <TableCell>
                      <IndicatorStatus row={row} />
                    </TableCell>
                    <TableCell>
                      <MetadataButton row={row} onOpen={viewMetadata} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="portal-validity-mobile">
            {(data?.data || []).map((row) => (
              <Card className="portal-validity-row" key={row.id_indikator}>
                <CardHeader>
                  <CardTitle className="portal-validity-name">
                    {row.nama_indikator}
                  </CardTitle>
                  <small>{row.id_indikator}</small>
                </CardHeader>
                <CardContent>
                  <dl>
                    <div>
                      <dt>Instansi pengampu</dt>
                      <dd>{row.instansi_pengampu || "Belum tersedia"}</dd>
                    </div>
                    <div>
                      <dt>Validasi</dt>
                      <dd>
                        <ValidationStatus row={row} />
                      </dd>
                    </div>
                    <div>
                      <dt>Pembaruan</dt>
                      <dd>
                        <UpdateStatus row={row} />
                      </dd>
                    </div>
                    <div>
                      <dt>Status indikator</dt>
                      <dd>
                        <IndicatorStatus row={row} />
                      </dd>
                    </div>
                    <div>
                      <dt>Metadata</dt>
                      <dd>
                        <MetadataButton row={row} onOpen={viewMetadata} />
                      </dd>
                    </div>
                  </dl>
                </CardContent>
              </Card>
            ))}
          </div>
          {data && !data.data?.length && (
            <Empty className="min-h-40 gap-3 p-4">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Search size={20} />
                </EmptyMedia>
                <EmptyTitle>Tidak ada indikator yang cocok</EmptyTitle>
                <EmptyDescription>
                  Ubah kata kunci atau pilih wilayah lain.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </CardContent>
      </Card>
      <Dialog
        open={Boolean(metadata?.loading)}
        onOpenChange={(open) => {
          if (!open) {
            metadataRequest.current += 1;
            setMetadata(null);
          }
        }}
      >
        <DialogContent>
          <DialogTitle>Memuat metadata</DialogTitle>
          <ChartSkeleton height={180} />
        </DialogContent>
      </Dialog>
      {metadata && !metadata.loading && (
        <MetadataModal item={metadata} onClose={() => setMetadata(null)} />
      )}
    </Shell>
  );
}

/* ==========================================================================
   Dasbor analitik
   ========================================================================== */
