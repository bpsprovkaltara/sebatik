# Keterbatasan SEBATIK

- Data saat ini berfokus pada tingkat Provinsi Kalimantan Utara; belum tersedia seri lengkap kabupaten/kota.
- Sebagian indikator menggunakan proxy. Dasbor tidak menganggap proxy sama dengan indikator asli.
- Fixture seed tidak menetapkan `arah_baik`; heuristik legacy selalu belum terverifikasi. Admin memverifikasi NAIK/TURUN lewat API sebelum capaian rasio dapat dihitung. Jumlah arah kosong bergantung DB aktual.
- Status capaian rasio hanya dihitung jika arah terverifikasi, realisasi dan target tahun/wilayah yang sama tersedia serta pembagi tidak nol. Kekosongan tidak diubah menjadi nol; progres baseline-target di tracker adalah ukuran terpisah.
- Required run-rate memakai ekstrapolasi linear sederhana, bukan proyeksi resmi.
- Korelasi tidak membuktikan sebab-akibat dan disembunyikan saat pasangan tahun kurang dari empat.
- Riwayat monev ketersediaan baru terbentuk sejak snapshot mulai dicatat; sistem tidak mengarang riwayat masa lalu.
- Parser rumus PDF mempertahankan teks ekstraksi yang mungkin rusak dan menandainya untuk verifikasi manual.
- Autentikasi lokal cocok untuk server internal sederhana, bukan pengganti SSO organisasi.
