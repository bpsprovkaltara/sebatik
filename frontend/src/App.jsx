import { lazy, Suspense, useEffect } from "react";
import {
  HashRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import { Toaster } from "./components/ui/sonner";
import { Skeleton } from "./components/ui/skeleton";
import { RUTE, alihkanTautanLama } from "./lib/rute";
import { sinkronkanWarnaBrowser } from "./theme";
import HomePage from "./pages/HomePage";
const AdminPage = lazy(() => import("./pages/AdminPage"));
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage"));
const CapaianPage = lazy(() => import("./pages/CapaianPage"));
const DetailPage = lazy(() => import("./pages/DetailPage"));
const IndicatorExplorerPage = lazy(
  () => import("./pages/IndicatorExplorerPage"),
);
const InsightPage = lazy(() => import("./pages/InsightPage"));
const ValidityPage = lazy(() => import("./pages/ValidityPage"));

function MemuatHalaman() {
  return (
    <main
      className="portal-route-loading"
      role="status"
      aria-label="Memuat halaman"
    >
      <Skeleton className="portal-route-loading-bar" />
      <Skeleton className="portal-route-loading-heading" />
      <Skeleton className="portal-route-loading-card" />
    </main>
  );
}

/* Pindah halaman selalu kembali ke puncak. Tanpa ini, membuka indikator dari
   posisi gulir tengah membuat halaman baru terbuka di tengah badannya. */
function GulirKeAtas() {
  const { pathname } = useLocation();
  useEffect(() => {
    scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}

export default function App() {
  useEffect(sinkronkanWarnaBrowser, []);
  /* Tautan lama ('#capaian') dialihkan ke bentuk baru supaya penanda buku yang
     sudah tersebar tidak berujung halaman kosong. Pendengar hashchange ikut
     dipasang karena tautan semacam itu juga bisa diklik dari dalam aplikasi,
     dan pengalihan sekali saat mount tidak akan menangkapnya. */
  useEffect(() => {
    const alihkan = () => {
      const tujuan = alihkanTautanLama();
      if (tujuan) location.replace(`#${tujuan}`);
    };
    alihkan();
    addEventListener("hashchange", alihkan);
    return () => removeEventListener("hashchange", alihkan);
  }, []);

  return (
    <AuthProvider>
      <HashRouter>
        <GulirKeAtas />
        <Suspense fallback={<MemuatHalaman />}>
          <Routes>
            <Route path={RUTE.beranda} element={<HomePage />} />
            <Route path={RUTE.indikator} element={<IndicatorExplorerPage />} />
            <Route path={RUTE.capaian} element={<CapaianPage />} />
            <Route path={`${RUTE.detail}/:id`} element={<DetailPage />} />
            <Route path={RUTE.insight} element={<InsightPage />} />
            <Route path={RUTE.validitas} element={<ValidityPage />} />
            <Route path={RUTE.analitik} element={<AnalyticsPage />} />
            <Route path={RUTE.masuk} element={<AdminPage />} />
            <Route path="*" element={<Navigate to={RUTE.beranda} replace />} />
          </Routes>
        </Suspense>
      </HashRouter>
      {/* Toast global memakai satu tema terang portal. */}
      <Toaster />
    </AuthProvider>
  );
}
