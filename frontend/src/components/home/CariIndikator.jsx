import { useRef, useState } from "react";
import { Search } from "lucide-react";
import { Command as CommandPrimitive } from "cmdk";

import * as endpoints from "../../api/endpoints";
import { saringOpsi } from "@/components/ui/combobox";
import { RUTE, ke } from "../../lib/rute";

/* Batas saran yang ditampilkan. Lebih dari ini pengunjung sebaiknya
   mempersempit kata kunci, bukan menggulir daftar panjang di bawah kotak. */
const BATAS_SARAN = 8;

/* Daftar indikator diambil sekali per sesi dan baru saat pengunjung mulai
   mencari. Beranda sendiri tetap satu permintaan saat dimuat (kontrak tes
   HomePage); kotak cari menambah permintaan hanya setelah tindakan pengguna. */
let daftarTersimpan = null;
const ambilDaftar = () => {
  daftarTersimpan ??= endpoints
    .indikatorExplorer()
    .then((x) =>
      (x?.data || []).flatMap((kelompok) =>
        kelompok.indikator.map((item) => ({
          value: item.id_indikator,
          label: item.nama_indikator,
          code: item.id_indikator,
          kelompok: kelompok.kelompok,
        })),
      ),
    )
    .catch((galat) => {
      daftarTersimpan = null;
      throw galat;
    });
  return daftarTersimpan;
};

export function CariIndikator() {
  const [kueri, setKueri] = useState("");
  const [opsi, setOpsi] = useState(null);
  const [status, setStatus] = useState("diam");
  const inputRef = useRef(null);

  const muat = () => {
    if (opsi || status === "memuat") return;
    setStatus("memuat");
    ambilDaftar()
      .then((x) => {
        setOpsi(x);
        setStatus("siap");
      })
      .catch(() => setStatus("gagal"));
  };

  const buka = (id) => {
    location.assign(
      ke(`${RUTE.indikator}?indikator=${encodeURIComponent(id)}`),
    );
  };

  const saran = opsi ? saringOpsi(opsi, kueri).slice(0, BATAS_SARAN) : [];
  const tampil = kueri.trim().length > 0;

  return (
    <CommandPrimitive
      className="bx-search"
      shouldFilter={false}
      label="Cari indikator"
      onKeyDown={(e) => {
        if (e.key === "Escape") setKueri("");
      }}
    >
      <div className="bx-search-field">
        <Search className="bx-search-icon" size={20} aria-hidden="true" />
        <CommandPrimitive.Input
          ref={inputRef}
          className="bx-search-input"
          value={kueri}
          onValueChange={(v) => {
            setKueri(v);
            muat();
          }}
          onFocus={muat}
          placeholder="Cari indikator, mis. kemiskinan"
          aria-label="Cari indikator"
        />
      </div>
      {tampil && (
        <CommandPrimitive.List className="bx-search-list">
          {status === "memuat" && (
            <p className="bx-search-note">Memuat daftar indikator…</p>
          )}
          {status === "gagal" && (
            <p className="bx-search-note">
              Daftar indikator gagal dimuat.{" "}
              <button
                type="button"
                className="bx-link-button"
                onClick={() => {
                  setStatus("diam");
                  muat();
                  inputRef.current?.focus();
                }}
              >
                Coba lagi
              </button>
            </p>
          )}
          {status === "siap" && !saran.length && (
            <p className="bx-search-note">
              Tidak ada indikator yang cocok dengan “{kueri.trim()}”. Coba kata
              lain, atau telusuri direktori kerangka pembangunan di bawah.
            </p>
          )}
          {saran.map((item) => (
            <CommandPrimitive.Item
              key={item.value}
              value={item.value}
              onSelect={() => buka(item.value)}
              className="bx-search-item"
            >
              <span>{item.label}</span>
              <small>
                {item.code} · {item.kelompok}
              </small>
            </CommandPrimitive.Item>
          ))}
        </CommandPrimitive.List>
      )}
    </CommandPrimitive>
  );
}
