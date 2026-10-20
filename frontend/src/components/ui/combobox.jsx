/* Combobox portal.

   Dua jalur di balik satu kontrak: daftar pendek (< 8 opsi, atau
   `searchable` false) memakai Radix Select — nilai form dibawa select native
   Radix, tanpa input tersembunyi tambahan; daftar panjang memakai
   Popover + Command cmdk dengan satu input tersembunyi bernama. Nilai
   dinormalisasi ke string tanpa uji truthiness (angka 0 valid → "0") dan
   selalu kembali ke konsumen sebagai string. */
import { useMemo, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

/* Jumlah pilihan minimum sebelum kotak pencarian ikut ditampilkan. */
const SEARCH_FROM = 8;

/* null/undefined menjadi "", selain itu String() — angka 0 tetap "0". */
const keString = (x) => (x === null || x === undefined ? "" : String(x));

const kata = (kueri) => kueri.trim().toLowerCase().split(/\s+/).filter(Boolean);
/* Pencarian mencocokkan label dan kode; semua kata kunci harus terkandung. */
const jerami = (opsi) => `${opsi.label} ${opsi.code || ""}`.toLowerCase();

/* Saringan milik komponen sendiri (cmdk dimatikan lewat shouldFilter)
   supaya rankingnya pasti: yang diawali kata kunci pertama naik ke atas,
   disusul kecocokan di tengah; urutan lain tidak diubah. Diekspor agar kotak
   cari beranda memeringkat dengan aturan yang sama. */
export function saringOpsi(options, kueri) {
  const kataKunci = kata(kueri);
  if (!kataKunci.length) return options;
  const kena = options.filter((opsi) =>
    kataKunci.every((k) => jerami(opsi).includes(k)),
  );
  const awal = kataKunci[0];
  return kena.sort(
    (a, b) =>
      Number(String(b.label).toLowerCase().startsWith(awal)) -
      Number(String(a.label).toLowerCase().startsWith(awal)),
  );
}

export function Combobox({
  id,
  value,
  defaultValue = "",
  options = [],
  onChange,
  name,
  placeholder = "Pilih...",
  ariaLabel,
  ariaDescribedBy,
  searchPlaceholder = "Ketik untuk mencari...",
  emptyText = "Tidak ada yang cocok",
  className = "",
  searchable,
  disabled = false,
}) {
  /* Dua cara pakai: terkendali (halaman menyimpan nilainya) dan mandiri
     (formulir membacanya lewat input tersembunyi / select native Radix). */
  const terkendali = value !== undefined;
  const [sendiri, setSendiri] = useState(() => keString(defaultValue));
  const [terbuka, setTerbuka] = useState(false);
  const [kueri, setKueri] = useState("");

  const nilai = keString(terkendali ? value : sendiri);
  const terpilih = options.find((x) => keString(x.value) === nilai);
  const mencari = searchable ?? options.length >= SEARCH_FROM;
  const punyaKosong = options.some((x) => keString(x.value) === "");
  /* Radix Select melarang SelectItem bernilai kosong. Nilai internal ini
     dipilih di luar nilai opsi lain; form tetap menerima string kosong. */
  let penandaKosong = "__pilihan_kosong__";
  while (options.some((x) => keString(x.value) === penandaKosong))
    penandaKosong += "_";

  const daftar = useMemo(() => saringOpsi(options, kueri), [options, kueri]);

  const aturBuka = (buka) => {
    setTerbuka(buka);
    if (!buka) setKueri("");
  };

  const pilih = (berikut) => {
    const nilaiBaru = keString(berikut);
    if (!terkendali) setSendiri(nilaiBaru);
    onChange?.(nilaiBaru);
    /* Menutup lewat `aturBuka(false)` agar kueri ikut ter-reset — tanpa ini
       membuka ulang menampilkan saringan pilihan sebelumnya. */
    aturBuka(false);
  };

  /* Jalur pendek: Radix Select membawa `name` lewat select native-nya, jadi
     tidak ada input tersembunyi kedua. */
  if (!mencari) {
    return (
      <Select
        value={punyaKosong && nilai === "" ? penandaKosong : nilai}
        onValueChange={(berikut) =>
          pilih(punyaKosong && berikut === penandaKosong ? "" : berikut)
        }
        name={punyaKosong ? undefined : name}
        disabled={disabled || !options.length}
      >
        {punyaKosong && name && (
          <input
            type="hidden"
            name={name}
            value={nilai}
            disabled={disabled || !options.length}
          />
        )}
        <SelectTrigger
          id={id}
          aria-label={ariaLabel}
          aria-describedby={ariaDescribedBy}
          className={className}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((opsi) => (
            <SelectItem
              key={keString(opsi.value)}
              value={keString(opsi.value) || penandaKosong}
            >
              {opsi.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  /* Jalur panjang: Popover + Command. Kueri direset saat menutup supaya
     membuka ulang selalu menampilkan daftar penuh. */
  return (
    <Popover open={terbuka} onOpenChange={aturBuka}>
      {name && <input type="hidden" name={name} value={nilai} />}
      <PopoverTrigger asChild>
        <Button
          type="button"
          id={id}
          role="combobox"
          aria-haspopup="listbox"
          variant="outline"
          aria-expanded={terbuka}
          aria-label={ariaLabel}
          aria-describedby={ariaDescribedBy}
          disabled={disabled || !options.length}
          className={cn("w-full justify-between font-normal", className)}
        >
          <span
            className={cn("truncate", !terpilih && "text-muted-foreground")}
          >
            {terpilih ? terpilih.label : placeholder}
          </span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] p-0"
        align="start"
      >
        <Command shouldFilter={false}>
          <CommandInput
            value={kueri}
            onValueChange={setKueri}
            placeholder={searchPlaceholder}
            aria-label={
              ariaLabel ? `Cari pada ${ariaLabel}` : "Cari daftar pilihan"
            }
          />
          <CommandList>
            {!daftar.length && (
              <div className="py-6 text-center text-sm text-muted-foreground">
                {emptyText}
              </div>
            )}
            {daftar.map((opsi) => (
              <CommandItem
                key={keString(opsi.value)}
                value={keString(opsi.value)}
                onSelect={() => pilih(opsi.value)}
              >
                <Check
                  className={cn(
                    "shrink-0",
                    keString(opsi.value) === nilai
                      ? "opacity-100"
                      : "opacity-0",
                  )}
                />
                <span className="truncate">{opsi.label}</span>
                {opsi.code && (
                  <span className="ml-auto text-xs text-muted-foreground">
                    {opsi.code}
                  </span>
                )}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
