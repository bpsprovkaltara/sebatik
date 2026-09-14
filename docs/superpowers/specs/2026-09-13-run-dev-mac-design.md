# Desain Peluncur Pengembangan macOS

## Tujuan

Menyediakan satu perintah macOS untuk menjalankan backend FastAPI dan frontend
Vite SEBATIK dalam mode pengembangan, tanpa mengganti peluncur PowerShell yang
sudah ada.

## Ruang lingkup

- Menambah `run-dev-mac.sh` di root repositori.
- Menjalankan backend pada port 8000 dengan `--reload`.
- Menjalankan frontend Vite pada port 5173 melalui `pnpm dev`.
- Menampilkan keluaran kedua proses pada terminal pemanggil.
- Menghentikan kedua proses saat pengguna menekan `Ctrl-C` atau salah satunya
  berakhir.
- Mendokumentasikan cara menjalankan skrip pada macOS di README.

## Di luar ruang lingkup

- Tidak mengubah `jalankan-sebatik.ps1`, proses pemasangan, database, atau
  konfigurasi Vite.
- Tidak menjalankan layanan sebagai daemon, membuka tab peramban otomatis, atau
  memasang dependensi secara otomatis.

## Rancangan

`run-dev-mac.sh` menentukan root proyek dari lokasi berkasnya agar dapat
dijalankan dari direktori mana pun. Skrip memakai interpreter
`.venv-sebatik/bin/python` agar dependensi dan versi Python proyek terisolasi,
serta memeriksa ketersediaan interpreter itu dan `pnpm`. Skrip kemudian
menjalankan Uvicorn dan Vite sebagai proses anak di latar belakang. Keluaran
keduanya tetap terhubung ke terminal sehingga kesalahan terlihat langsung.
Vite dipaksa memakai port 5173 dan gagal bila port tersebut telah digunakan,
agar alamat yang diumumkan launcher selalu benar.

Skrip menyimpan PID kedua proses. Trap untuk `INT`, `TERM`, dan `EXIT`
menghentikan proses yang masih hidup dan menunggu penghentiannya. Loop pemantau
menunggu sampai salah satu proses berakhir; skrip kemudian mengembalikan status
gagal proses tersebut setelah membersihkan proses pasangannya. Bila pengguna
menekan `Ctrl-C`, skrip keluar bersih tanpa meninggalkan server lokal.

## Antarmuka pengguna

Setelah satu kali memberi izin eksekusi, pengguna menjalankan:

```sh
chmod +x run-dev-mac.sh
./run-dev-mac.sh
```

Frontend tersedia di `http://localhost:5173`; permintaan API diteruskan ke
backend di port 8000 oleh konfigurasi Vite yang telah ada.

## Kriteria selesai

- `./run-dev-mac.sh` memulai API dan frontend dari root repositori.
- Perubahan backend memicu reload Uvicorn.
- `Ctrl-C` menghentikan kedua proses dan tidak menyisakan listener pada port
  8000 atau 5173.
- README memuat instruksi macOS yang tepat.
