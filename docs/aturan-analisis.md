# Aturan analisis indikator

## Capaian dan kekosongan

Sumber: backend/app/services/capaian.py dan repository nilai. Capaian rasio memakai realisasi terakhir teramati dan target tahun/wilayah yang sama, serta arah_baik terverifikasi. Kekurangan salah satu menghasilkan persentase NULL dan BELUM_ADA_DATA, bukan 0%.

- NAIK: realisasi / target × 100; target nol membuat hasil tidak terdefinisi.
- TURUN: target / realisasi × 100; realisasi nol membuat hasil tidak terdefinisi.
- TERCAPAI ≥100%; MENDEKATI ≥90% dan <100%; lainnya PERLU_PERHATIAN. Status memakai hasil sebelum pembulatan; persentase dua desimal.

Fixture backend/app/data/indikator_seed.json tidak menetapkan arah baik. Heuristik legacy src/etl/arah_baik.py menetapkan arah_baik_terverifikasi=0. Klaim lama semua arah heuristik aktif tidak berlaku. Jumlah arah kosong diperiksa pada DB aktual, bukan angka sesi migrasi lama.

## Progres, periode dan provenans

Progres tracker terpisah dari capaian rasio: (sekarang − baseline) / (target − baseline) × 100, dijepit 0–100. Baseline sama target memberi 100 hanya jika sekarang juga sama; lainnya NULL. Detail dapat menentukan arah dari target terhadap baseline; jangan menyamakan arah itu dengan arah_baik_terverifikasi daftar capaian.

Periode terbaru disetujui menjadi tampilan tahunan melalui repository/service; label dihitung dari periodisitas/bulan rilis. Seri teramati dipakai analisis agar pengisi celah tidak dihitung sebagai observasi baru. Pengisi membawa tahun_asal tanpa menulis fakta sintetis ke DB. Proxy tetap ditandai, tidak dianggap sama indikator asli.

## Analitik dan batas interpretasi

Sumber backend/app/services/analitik.py dan nilai.py. Selisih tahunan/peringkat mempertimbangkan NAIK/TURUN. Gap target 2029/2045, laju historis dan kebutuhan laju merupakan aritmetika/ekstrapolasi linear, bukan proyeksi resmi atau bukti kausal. Kebutuhan per tahun tidak tersedia bila horizon lewat/input belum lengkap.

Multi-seri maksimal empat indikator (lebih ditolak 422). Pearson mencocokkan tahun, disembunyikan bila n < 4 atau variasi tidak memadai, selalu membawa peringatan korelasi bukan sebab-akibat. Disclaimer wajib tetap terlihat di UI/ekspor.

## Ketersediaan dan riwayat

Ketersediaan dan keberadaan fakta berbeda: ketersediaan_wilayah memuat klaim eksplisit operator, termasuk sudah diperiksa namun tidak tersedia. snapshot_ketersediaan menyimpan status per tanggal sejak dibuat; jangan mengarang riwayat sebelumnya. PIC tidak boleh masuk serialisasi/ekspor publik. [Kamus data](kamus-data.md), [ETL](etl.md), [keterbatasan](keterbatasan.md).
