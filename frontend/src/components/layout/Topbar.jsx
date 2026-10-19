import { useAuth } from "../../context/AuthContext";
import { RUTE, ke } from "../../lib/rute";
import { useTheme } from "../../theme";
import { ScrollProgress, useScrolled } from "../../hooks/useScroll";
import { ChevronRight, Menu, Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NAV_LINKS, authNavItems } from "../../components/layout/navigasi";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from "@/components/ui/navigation-menu";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export function Topbar({ active }) {
  const [theme, toggle] = useTheme();
  const [open, setOpen] = useState(false);
  const scrolled = useScrolled();
  const { token, profil, keluar } = useAuth();
  const authItems = authNavItems(token, profil);
  const sheetNavRef = useRef(null);

  /* Item nav menyala bila rute aktif termasuk keluarga tugasnya; Evaluasi
     menyala di capaian, insight, dan analitik sekaligus. "Keluar" adalah
     tindakan, bukan tujuan — ia tidak pernah aktif. */
  const itemAktif = (item) => !item.logout && item.aktif.includes(active);
  const authAktif = (item) => !item.logout && active === item.jalur;

  const onAuth = (item) => {
    if (item.logout) keluar();
    setOpen(false);
  };

  /* Menu seluler menutup sendiri saat pindah halaman; HashRouter tetap
     memancarkan hashchange, jadi satu pendengar ini cukup. */
  useEffect(() => {
    const close = () => setOpen(false);
    addEventListener("hashchange", close);
    return () => removeEventListener("hashchange", close);
  }, []);

  /* Radix memfokuskan elemen pertama yang bisa difokus saat Sheet terbuka —
     itu tombol tutupnya. Fokus pembuka menu diarahkan ke tautan pertama agar
     pembaca layar langsung berada di deretan tujuan, bukan di tombol tutup. */
  const onOpenAutoFocus = (event) => {
    event.preventDefault();
    sheetNavRef.current?.querySelector("a")?.focus();
  };

  return (
    <>
      <header className="topbar" data-scrolled={String(scrolled)}>
        <a
          className="brand"
          href={ke(RUTE.beranda)}
          aria-label="SEBATIK — kembali ke beranda"
        >
          <span className="brand-mark">
            <img src="/logo-sebatik-monitoring.png" alt="" />
          </span>
          <span className="brand-name">
            <b>SEBATIK</b>
            <small>BPS Provinsi Kalimantan Utara</small>
          </span>
        </a>

        {/* Desktop memakai NavigationMenu (ul/li semantik dari Radix); kelas
          nav-desktop pada <nav> tetap menjadi wadah pil dan seluruh gaya
          tautan ada di CSS — kotak antara dibongkar lewat display:contents. */}
        <nav className="nav-desktop" aria-label="Navigasi utama">
          <NavigationMenu>
            <NavigationMenuList>
              {NAV_LINKS.map((item) => (
                <NavigationMenuItem key={item.jalur}>
                  <NavigationMenuLink
                    href={ke(item.jalur)}
                    className={itemAktif(item) ? "active" : ""}
                    aria-current={itemAktif(item) ? "page" : undefined}
                  >
                    {item.label}
                  </NavigationMenuLink>
                </NavigationMenuItem>
              ))}
              {authItems.map((item) => (
                <NavigationMenuItem key={item.label}>
                  <a
                    href={ke(item.jalur)}
                    onClick={() => onAuth(item)}
                    className={`nav-auth${item.logout ? " is-out" : ""}${authAktif(item) ? " active" : ""}`}
                    aria-current={authAktif(item) ? "page" : undefined}
                  >
                    <item.icon size={16} aria-hidden="true" />
                    {item.label}
                  </a>
                </NavigationMenuItem>
              ))}
            </NavigationMenuList>
          </NavigationMenu>
        </nav>

        <div className="topbar-tools">
          <button
            className="icon-btn"
            onClick={toggle}
            title={
              theme === "dark"
                ? "Beralih ke mode terang"
                : "Beralih ke mode gelap"
            }
            aria-label={
              theme === "dark"
                ? "Beralih ke mode terang"
                : "Beralih ke mode gelap"
            }
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {/* Sheet Radix mengurus relasi aria-controls/expanded pada pemicu,
            kunci fokus, Escape, penguncian gulir, dan pengembalian fokus —
            tanpa forceMount, isi tertutup benar-benar lepas dari DOM. */}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button
                className="icon-btn nav-toggle"
                aria-label="Menu navigasi"
              >
                <Menu size={19} />
              </button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="nav-sheet"
              onOpenAutoFocus={onOpenAutoFocus}
            >
              <SheetTitle className="sr-only">Navigasi utama</SheetTitle>
              <nav
                className="nav-sheet-nav"
                aria-label="Navigasi seluler"
                ref={sheetNavRef}
              >
                {NAV_LINKS.map((item) => (
                  <a
                    key={item.jalur}
                    href={ke(item.jalur)}
                    className={itemAktif(item) ? "active" : ""}
                    aria-current={itemAktif(item) ? "page" : undefined}
                    onClick={() => setOpen(false)}
                  >
                    <span>
                      <item.icon size={18} aria-hidden="true" />
                      {item.label}
                    </span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </a>
                ))}
                {authItems.map((item) => (
                  <a
                    key={item.label}
                    href={ke(item.jalur)}
                    className={`nav-auth${item.logout ? " is-out" : ""}${authAktif(item) ? " active" : ""}`}
                    aria-current={authAktif(item) ? "page" : undefined}
                    onClick={() => onAuth(item)}
                  >
                    <span>
                      <item.icon size={18} aria-hidden="true" />
                      {item.label}
                    </span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </a>
                ))}
                <p className="nav-sheet-note">
                  Dasbor pemantauan capaian indikator ISV–IUP, RPJPN 2025–2045.
                </p>
              </nav>
            </SheetContent>
          </Sheet>
        </div>

        <ScrollProgress />
      </header>
    </>
  );
}

/* Panel alamat dan peta hanya dipasang di beranda — di sana ia berperan sebagai
   penutup identitas. Halaman lain cukup memakai satu baris hak cipta supaya
   kaki halaman tidak mengulang informasi yang sama di setiap layar. */
