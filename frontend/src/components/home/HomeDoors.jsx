import { RUTE, ke } from "../../lib/rute";
import {
  ArrowUpRight,
  Compass,
  ShieldCheck,
  Target,
  UserRound,
} from "lucide-react";
import { Reveal } from "../motion/Reveal";

/* Empat pintu tugas beranda, muncul langsung setelah hero. Angka pada kartu
   diambil dari muatan beranda yang sama, jadi tidak ada permintaan tambahan
   ke backend. "Ruang kerja" menuju halaman masuk bagi pengunjung umum —
   petugas akan terarahkan ke ruang kerjanya setelah masuk. */
const HOME_DOORS = [
  {
    jalur: RUTE.indikator,
    label: "Jelajah indikator",
    icon: Compass,
    desc: "Telusuri seri realisasi, target, dan pertumbuhan tiap indikator",
  },
  {
    jalur: RUTE.capaian,
    label: "Evaluasi capaian",
    icon: Target,
    /* Capaian memakai target 2029 bila ada, baru jatuh ke 2045
       (services/capaian.py tahun_target_analisis) — sebut keduanya. */
    desc: "Ukur jarak setiap indikator menuju target 2029 dan 2045",
  },
  {
    jalur: RUTE.validitas,
    label: "Mutu data",
    icon: ShieldCheck,
    desc: "Periksa status verifikasi, pembaruan, dan metadata indikator",
  },
  {
    jalur: RUTE.masuk,
    label: "Ruang kerja",
    icon: UserRound,
    desc: "Kirim usulan nilai dan tinjau verifikasi untuk petugas BPS",
  },
];

export function HomeDoors() {
  return (
    <Reveal as="nav" className="home-doors" aria-label="Pintu masuk utama">
      {HOME_DOORS.map(({ jalur, label, icon: Icon, desc }, i) => (
        <a
          key={jalur}
          href={ke(jalur)}
          className="home-door"
          style={{ "--tone": `var(--series-${(i % 6) + 1})`, "--i": i }}
        >
          <span className="home-door-band" aria-hidden="true" />
          <span className="home-door-icon">
            <Icon size={20} />
          </span>
          <b>{label}</b>
          <ArrowUpRight className="home-door-go" size={16} aria-hidden="true" />
          <small>{desc}</small>
        </a>
      ))}
    </Reveal>
  );
}
