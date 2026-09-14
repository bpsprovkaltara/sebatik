# Konsolidasi Gaya Kolom Input Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menyatukan tinggi, padding, radius, warna latar, dan gaya fokus/placeholder semua kolom isian (`<input>`, `<select>`, `<textarea>`, pemicu `SmartSelect`, `input[type="file"]`) di seluruh frontend SEBATIK, tanpa mengubah struktur JSX maupun menambah komponen baru.

**Architecture:** Satu aturan CSS baku baru ditambahkan di `frontend/src/styles.css` bagian "16. Kontrol formulir umum", mencakup semua kontrol lewat selektor generik (`input`, `select`, `textarea`, `.smart-select-control`). Lima blok CSS yang sebelumnya mendeklarasikan ulang bentuk yang sama (`.field`, `.role-login`, `.role-form`, `.indicator-form`, `.smart-select-control`) dipangkas jadi hanya menyisakan pengecualian yang memang beralasan (kontras warna terhadap kontainer terdekatnya — lihat catatan di bawah). Tidak ada file JSX yang berubah: semua pembungkus (`.file-field`, `.unggah-berkas`, `.password-modal-secret`, dll.) sudah ada.

**Tech Stack:** CSS murni (custom properties yang sudah ada di `:root`), tidak ada dependensi baru. Verifikasi lewat `pnpm build`, `pnpm lint`, `pnpm test`, dan pemeriksaan visual manual di Chrome (light & dark mode) — bukan lewat unit test, karena tidak ada test yang menilai nilai CSS ter-render.

**Spec:** Tidak ada berkas spec terpisah — tugas ini diklasifikasikan **bounded** saat brainstorming (lingkupnya kode yang sudah ada, satu berkas CSS). Desainnya disepakati langsung di percakapan pada 2026-09-14; ringkasannya diulang di "Global Constraints" dan setiap task di bawah.

## Global Constraints

- **Prinsip kontras kontainer (JANGAN dilanggar):** kotak isian yang duduk langsung di atas panel `--surface` memakai latar `--surface-2`; yang duduk di atas bar/kartu `--surface-2` memakai latar `--surface`. Aturan ini SUDAH benar di seluruh kode saat ini — jangan "diperbaiki", cukup jangan dihapus saat memangkas blok duplikat.
- **Nilai baku:** tinggi 42px, padding horizontal 13px, `border-radius: var(--r-sm)`, `font-size: var(--fs-sm)`, border `1px solid var(--line)`, fokus = `border-color: var(--line-focus)` + `box-shadow: 0 0 0 3px var(--brand-soft)`, placeholder selalu `var(--muted-soft)`, disabled = `opacity: .55`.
- **Textarea:** `min-height: 92px; resize: vertical;` (baku baru — sebelumnya ada yang 88px, ada yang 92px).
- **Tidak ada perubahan JSX.** Semua fix ada di `frontend/src/styles.css` saja.
- **Tidak ada komponen React baru** (`<TextField>` dsb.) — keputusan user saat brainstorming: cukup konsolidasi CSS.
- **Checkbox TIDAK disentuh** — `.indicator-toggle`/`.indicator-toggle-box` di `frontend/src/components/admin/IndikatorManager.jsx` sudah custom-styled dengan baik; base rule baru harus mengecualikan `[type="checkbox"]` dan `[type="radio"]` secara eksplisit.
- **`<select>` native TIDAK diganti `SmartSelect`** — di luar lingkup (itu perubahan komponen, bukan gaya).
- Jalankan tiap task berurutan (Task 1 dulu) — task 2-8 semuanya mengasumsikan base rule dari Task 1 sudah ada.

---

### Task 1: Tambah aturan baku kolom isian (fondasi)

**Files:**
- Modify: `frontend/src/styles.css:1838-1839` (sisipkan blok baru sebelum komentar `.select-pair`, masih di dalam section "16. Kontrol formulir umum")

**Catatan:** Task ini murni aditif — menambah selektor generik (spesifisitas rendah) yang untuk sementara masih dikalahkan oleh blok `.field`, `.role-login`, dst. yang lebih spesifik (belum dipangkas). Jadi setelah task ini **tidak ada perubahan visual yang terlihat sama sekali** — itu justru bukti bahwa penyisipannya aman. Perubahan visual baru muncul di Task 2-8 saat blok lama dipangkas.

- [ ] **Step 1: Baca ulang konteks persis sebelum edit**

Baca `frontend/src/styles.css` baris 1836-1866 untuk memastikan belum ada perubahan sejak plan ini ditulis (harus masih sama persis dengan kutipan di bawah).

- [ ] **Step 2: Sisipkan blok baku baru**

Sisipkan teks berikut **tepat setelah baris 1838** (`   -------------------------------------------------------------------------- */`) dan **sebelum baris 1840** (komentar `/* \`.select\` dan \`.field-input\`...`):

```css

/* Sumber tunggal bentuk kotak isian: kotak teks, angka, tanggal, area teks,
   `<select>` native, dan pemicu SmartSelect memakai kotak yang sama persis
   secara baku (tinggi, radius, border, latar `--surface`, jenis huruf, cincin
   fokus). Konteks yang duduk langsung di atas panel `--surface` (mis.
   `.role-form`, `.role-login`, modal ganti sandi) membalik latarnya ke
   `--surface-2` lewat satu baris override di bagiannya masing-masing —
   itu bukan bug, itu supaya kotak isian tetap kontras dengan kartu di
   belakangnya. Jangan ulangi properti di bawah ini di kelas lain. */
input:not([type="checkbox"], [type="radio"], [type="file"], [type="hidden"], [type="range"], [type="color"]),
select,
textarea,
.smart-select-control {
  width: 100%;
  height: 42px;
  padding: 0 13px;
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  background: var(--surface);
  color: var(--text);
  font-size: var(--fs-sm);
  transition: border-color var(--dur-2) var(--ease), box-shadow var(--dur-2) var(--ease), background var(--dur-2) var(--ease);
}
textarea { height: auto; min-height: 92px; padding-block: 12px; resize: vertical; }
input::placeholder, textarea::placeholder { color: var(--muted-soft); }
input:disabled, select:disabled, textarea:disabled, .smart-select-control:disabled { opacity: .55; cursor: not-allowed; }
input:focus, select:focus, textarea:focus, .smart-select.is-open .smart-select-control {
  outline: 0;
  border-color: var(--line-focus);
  box-shadow: 0 0 0 3px var(--brand-soft);
}

/* Isian berkas: bingkai putus-putus dan sumur `--surface-2` sebagai bentuk
   dasarnya; tombol pemilih berkas bawaan sistem digambar ulang lewat
   `::file-selector-button` supaya senada dengan tombol lain di aplikasi
   (dukungan browser: Chrome/Firefox/Safari versi terkini — sudah sejalan
   dengan pemakaian `color-mix()`/`:where()` yang sama modernnya di berkas ini). */
input[type="file"] {
  width: 100%;
  height: auto;
  padding: 10px 12px;
  border: 1px dashed var(--line-strong);
  border-radius: var(--r-sm);
  background: var(--surface-2);
  color: var(--text);
  font: inherit;
}
input[type="file"]::file-selector-button {
  margin-right: 10px;
  padding: 7px 12px;
  border: 1px solid var(--line-focus);
  border-radius: var(--r-xs);
  background: var(--brand-soft);
  color: var(--brand-strong);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
```

- [ ] **Step 3: Verifikasi tidak ada galat sintaks CSS**

Jalankan dari `frontend/`:
```bash
pnpm build
```
Ekspektasi: build sukses, tidak ada warning PostCSS/CSS terkait baris yang baru disisipkan.

- [ ] **Step 4: Verifikasi visual — TIDAK ADA perubahan**

Jalankan `pnpm dev`, buka halaman login dan halaman admin (form akun) di Chrome. Bandingkan dengan tampilan sebelum edit (screenshot/ingatan) — harus identik, karena blok lama masih lebih spesifik dan menang. Ini konfirmasi bahwa penyisipan aman.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/styles.css
git commit -m "style: tambah aturan baku kolom isian di section kontrol formulir"
```

---

### Task 2: Pangkas `.field` — hapus deklarasi yang sudah jadi duplikat

**Files:**
- Modify: `frontend/src/styles.css:1853-1865`

**Consumes:** aturan baku dari Task 1 (height 42px, padding 0 13px, radius, border, `background: var(--surface)`, font-size, transisi, fokus — semuanya sudah identik dengan nilai `.field` saat ini, jadi aman dihapus).

- [ ] **Step 1: Ganti blok**

Baris 1853-1865 saat ini:
```css
.field select, .field input {
  width: 100%;
  max-width: none;
  height: 42px;
  padding: 0 13px;
  border-radius: var(--r-sm);
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--text);
  font-size: var(--fs-sm);
  transition: border-color var(--dur-2) var(--ease), box-shadow var(--dur-2) var(--ease);
}
.field select:focus, .field input:focus { outline: 0; border-color: var(--line-focus); box-shadow: 0 0 0 3px var(--brand-soft); }
```

Ganti menjadi:
```css
.field select, .field input { max-width: none; }
```

(`max-width: none` dipertahankan karena itu satu-satunya properti yang tidak ada di aturan baku — mencegah kolom pencarian menyusut di grid yang sempit.)

- [ ] **Step 2: `pnpm build`** — pastikan sukses.

- [ ] **Step 3: Verifikasi visual**

Di `pnpm dev`, buka halaman **Capaian** (kolom "Nama indikator" di filter atas) dan **Validitas** (filter wilayah). Keduanya harus tampak identik dengan sebelumnya: tinggi 42px, latar putih (`--surface`) kontras dengan bar abu-abu (`--surface-2`) di belakangnya.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/styles.css
git commit -m "style: pangkas .field ke deklarasi yang benar-benar unik"
```

---

### Task 3: Rapikan input login (`.role-login`) — outlier terbesar

**Files:**
- Modify: `frontend/src/styles.css:3102-3115` (blok utama)
- Modify: `frontend/src/styles.css:3171` (media query tinggi layar pendek)
- Modify: `frontend/src/styles.css:3185` (media query layar sangat pendek)

**Consumes:** aturan baku dari Task 1. Latar `.role-login` (di atas panel `--surface`) tetap perlu override manual ke `--surface-2` — itu BUKAN duplikat, itu pengecualian kontras yang sah (lihat Global Constraints).

**Perubahan perilaku yang disengaja:** efek "latar berubah dari surface-2 ke surface saat fokus" pada input login (baris 3115 lama) dihapus. Efek ini satu-satunya di seluruh aplikasi — tidak ada di `.field`, `.filters`, `.role-form` — jadi ini bagian dari ketidakseragaman yang diminta dirapikan, bukan fitur yang perlu dipertahankan.

- [ ] **Step 1: Ganti blok utama**

Baris 3102-3115 saat ini:
```css
.role-login input {
  width: 100%;
  height: 46px;
  padding: 0 16px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--surface-2);
  color: var(--text);
  font-size: var(--fs-body);
  font-weight: 500;
  transition: border-color var(--dur-2) var(--ease), box-shadow var(--dur-2) var(--ease), background var(--dur-2) var(--ease);
}
.role-login input::placeholder { color: var(--muted); font-weight: 500; }
.role-login input:focus { outline: 0; border-color: var(--line-focus); background: var(--surface); box-shadow: 0 0 0 3px var(--brand-soft); }
```

Ganti menjadi:
```css
.role-login input { background: var(--surface-2); }
```

- [ ] **Step 2: Lepas `.role-login input` dari dua media query tinggi layar pendek**

Baris 3171 saat ini:
```css
  .role-login input, .login-submit { height: 44px; }
```
Ganti menjadi:
```css
  .login-submit { height: 44px; }
```

Baris 3185 saat ini:
```css
  .role-login input, .login-submit { height: 42px; }
```
Ganti menjadi:
```css
  .login-submit { height: 42px; }
```

(Input login sudah 42px secara baku di semua ukuran layar sekarang, jadi tidak perlu diperkecil lagi di layar pendek — hanya tombol submit yang masih menyesuaikan.)

- [ ] **Step 3: `pnpm build`** — pastikan sukses.

- [ ] **Step 4: Verifikasi visual**

Di `pnpm dev`, buka halaman login (`/`). Cek:
- Tinggi kolom Nama Pengguna & Kata Sandi = 42px (sama dengan tombol "Masuk" secara proporsional, bukan lebih besar seperti sebelumnya).
- Radius sudut sama dengan kolom lain di aplikasi (lebih kecil dari sebelumnya).
- Placeholder text agak lebih terang dari sebelumnya (memakai `--muted-soft`).
- Login dengan kredensial salah, ketik ulang untuk memicu fokus — pastikan tidak ada lagi "kedipan" latar saat fokus.
- Buka juga layar "Ganti kata sandi dulu" (login dengan akun yang `harus_ganti_password=true`, atau cek lewat kode) untuk memastikan tiga input password di sana ikut konsisten.
- Ulangi di jendela sempit (resize ke <900px tinggi) untuk memastikan media query tidak pecah.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/styles.css
git commit -m "style: seragamkan tinggi dan radius input login dengan baku aplikasi"
```

---

### Task 4: Rapikan `.indicator-form` — hanya ukuran, latar sudah benar

**Files:**
- Modify: `frontend/src/styles.css:3287-3294`

**Catatan penting (jangan diubah):** `.indicator-form` adalah "kartu bertingkat" yang disengaja (lihat komentar baris 3261-3262): panel luar `--surface` → `.indicator-form-section` `--surface-2` → input `--surface` lagi. Latar `var(--surface)` pada input DI SINI SUDAH BENAR (kontras dengan `.indicator-form-section` yang surface-2) — **jangan diubah ke surface-2**, itu akan merusak tampilan, bukan memperbaikinya.

**Consumes:** aturan baku dari Task 1 untuk height/padding/border/radius/color/font-size/transition/fokus. Yang tersisa di sini hanya latar (override sah) dan penyatuan `min-height` textarea.

- [ ] **Step 1: Ganti blok**

Baris 3287-3294 saat ini:
```css
.indicator-form input:not([type="checkbox"]), .indicator-form select, .indicator-form textarea {
  width: 100%; padding: 11px 13px; border: 1px solid var(--line); border-radius: var(--r-sm);
  background: var(--surface); color: var(--text); font: inherit;
}
.indicator-form textarea { min-height: 88px; resize: vertical; }
.indicator-form input:focus, .indicator-form select:focus, .indicator-form textarea:focus {
  outline: 0; border-color: var(--line-focus); box-shadow: 0 0 0 3px var(--brand-soft);
}
```

Ganti menjadi:
```css
.indicator-form input:not([type="checkbox"]), .indicator-form select, .indicator-form textarea {
  background: var(--surface);
}
```

(Baris `min-height: 88px` dan blok fokus dihapus total — keduanya sudah tercakup aturan baku Task 1, yang memakai `92px`.)

- [ ] **Step 2: `pnpm build`** — pastikan sukses.

- [ ] **Step 3: Verifikasi visual**

Di `pnpm dev`, login sebagai admin, buka **Manajemen Indikator**, klik "Tambah indikator" atau edit salah satu indikator. Cek:
- Semua kolom teks/angka/`<select>`/textarea di form (yang jumlahnya puluhan) punya tinggi 42px yang seragam (textarea tetap lebih tinggi, ~92px, itu wajar).
- Latar kolom (putih/`--surface`) masih terlihat kontras dengan latar fieldset di belakangnya (abu-abu muda/`--surface-2`) — **jika latar kolom menyatu dengan fieldset, berarti ada yang salah, hentikan dan cek ulang.**
- Toggle "Indikator proxy" dan "Perlu verifikasi manual" (checkbox custom) tidak berubah tampilannya sama sekali.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/styles.css
git commit -m "style: seragamkan tinggi kolom form indikator, latar tetap kontras"
```

---

### Task 5: Pangkas `.role-form` — hapus duplikat, hapus override tinggi SmartSelect

**Files:**
- Modify: `frontend/src/styles.css:3223-3237`

**Consumes:** aturan baku dari Task 1. Latar `--surface-2` di sini SAH dipertahankan (role-form = `.panel role-form`, duduk di atas `--surface`).

- [ ] **Step 1: Ganti blok**

Baris 3223-3237 saat ini:
```css
.role-form .smart-select-control { height: auto; }
.role-form input, .role-form select, .role-form textarea, .role-form .smart-select-control {
  width: 100%;
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  background: var(--surface-2);
  color: var(--text);
  padding: 12px 14px;
  font-size: var(--fs-sm);
  transition: border-color var(--dur-2) var(--ease), box-shadow var(--dur-2) var(--ease);
}
.role-form input:focus, .role-form select:focus, .role-form textarea:focus, .role-form .is-open .smart-select-control {
  outline: 0; border-color: var(--line-focus); box-shadow: 0 0 0 3px var(--brand-soft);
}
.role-form textarea { min-height: 92px; resize: vertical; }
```

Ganti menjadi:
```css
.role-form input, .role-form select, .role-form textarea, .role-form .smart-select-control {
  background: var(--surface-2);
}
```

(Baris `.role-form .is-open .smart-select-control` yang dihapus sebenarnya sudah tidak pernah menyala — selektornya salah bentuk, seharusnya `.smart-select.is-open .smart-select-control`, jadi bukan kehilangan efek nyata.)

- [ ] **Step 2: `pnpm build`** — pastikan sukses.

- [ ] **Step 3: Verifikasi visual**

Di `pnpm dev`, login sebagai admin: buka form "Tambahkan pengguna" dan form "Kirim data indikator" (operator). Cek:
- `<input>`, `<select name="jenis">`, `<textarea name="catatan">`, dan pemicu `SmartSelect` (pilih indikator/wilayah) semuanya persis 42px tingginya — sebelumnya `SmartSelect` di sini punya tinggi "auto" (sedikit lebih besar), sekarang harus sama rata dengan kolom teks di sampingnya (lihat baris berpasangan `.form-pair`).
- Buka dropdown SmartSelect, pastikan border biru + ring fokus tetap muncul saat terbuka (memverifikasi aturan baku Task 1 mengambil alih efek yang tadinya coba dilakukan `.role-form .is-open ...` yang mati itu).

- [ ] **Step 4: Commit**

```bash
git add frontend/src/styles.css
git commit -m "style: pangkas .role-form, samakan tinggi SmartSelect dengan input lain"
```

---

### Task 6: Pangkas `.smart-select-control` — buang deklarasi yang kini duplikat

**Files:**
- Modify: `frontend/src/styles.css:4022-4051`

**Consumes:** aturan baku dari Task 1 (width, height, border, radius, background `--surface` [default, benar untuk konteks bar/toolbar surface-2 seperti filter dan validitas], color, font-size, transition, fokus saat `is-open`, disabled).

- [ ] **Step 1: Ganti blok**

Baris 4022-4051 saat ini:
```css
.smart-select-control {
  width: 100%;
  min-width: 0;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
  padding: 0 11px 0 14px;
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  background: var(--surface);
  color: var(--text);
  font-size: var(--fs-sm);
  font-weight: 600;
  text-align: left;
  transition: border-color var(--dur-2) var(--ease), box-shadow var(--dur-2) var(--ease), background var(--dur-2) var(--ease);
}
.smart-select-control > span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.smart-select-control > span.is-placeholder { color: var(--muted-soft); font-weight: 500; }
.smart-select-control > svg { flex: 0 0 auto; color: var(--muted); transition: transform var(--dur-2) var(--ease); }
.smart-select-control:hover:not(:disabled) { border-color: var(--line-strong); }
.smart-select-control:disabled { opacity: .55; cursor: not-allowed; }
.smart-select.is-open .smart-select-control { border-color: var(--line-focus); box-shadow: 0 0 0 3px var(--brand-soft); }
.smart-select.is-open .smart-select-control > svg { transform: rotate(180deg); color: var(--brand); }
```

Ganti menjadi:
```css
.smart-select-control {
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
  padding: 0 11px 0 14px;
  font-weight: 600;
  text-align: left;
}
.smart-select-control > span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.smart-select-control > span.is-placeholder { color: var(--muted-soft); font-weight: 500; }
.smart-select-control > svg { flex: 0 0 auto; color: var(--muted); transition: transform var(--dur-2) var(--ease); }
.smart-select-control:hover:not(:disabled) { border-color: var(--line-strong); }
.smart-select.is-open .smart-select-control > svg { transform: rotate(180deg); color: var(--brand); }
```

(Padding `0 11px 0 14px` sengaja dipertahankan sebagai override — asimetris karena ada ikon panah di sisi kanan, beda dari kolom teks biasa yang `0 13px` rata.)

- [ ] **Step 2: `pnpm build`** — pastikan sukses.

- [ ] **Step 3: Verifikasi visual**

Di `pnpm dev`, buka **Beranda** (year-picker), **Capaian** (filter kelompok), **Validitas** (filter wilayah), dan form operator (pilih indikator). Semua pemicu `SmartSelect` harus tetap tampak identik seperti sebelum task ini: tinggi 42px, teks agak lebih rapat ke kiri dari ikon panah di kanan, hover mengubah warna border, dan saat dropdown terbuka border+ring fokus tetap muncul (sekarang datang dari aturan baku Task 1, bukan blok ini lagi).

- [ ] **Step 4: Commit**

```bash
git add frontend/src/styles.css
git commit -m "style: pangkas .smart-select-control ke properti yang benar-benar unik"
```

---

### Task 7: Rapikan ukuran kolom kata sandi di modal reset password

**Files:**
- Modify: `frontend/src/styles.css:3980,3982-3983`

**Catatan:** ini bukan soal duplikat — `.password-modal-secret` tidak tercakup base rule Task 1 sama sekali (dia `<span>` pembungkus, bukan `<input>`). Masalahnya murni tinggi yang tidak eksplisit (mengandalkan padding vertikal 13px, hasilnya sedikit berbeda dari 42px baku).

- [ ] **Step 1: Baca ulang konteks**

Baca `frontend/src/styles.css` baris 3979-3983, pastikan masih sama persis dengan kutipan berikut.

- [ ] **Step 2: Ganti baris 3980**

Saat ini:
```css
.password-modal-secret { display: grid; grid-template-columns: 1fr auto; align-items: center; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-2); transition: border-color var(--dur-2) var(--ease), box-shadow var(--dur-2) var(--ease); }
```
Ganti menjadi:
```css
.password-modal-secret { display: grid; grid-template-columns: 1fr auto; align-items: center; height: 42px; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-2); transition: border-color var(--dur-2) var(--ease), box-shadow var(--dur-2) var(--ease); }
```

- [ ] **Step 3: Ganti baris 3982 dan 3983**

Saat ini:
```css
.password-modal-secret input { min-width: 0; padding: 13px 14px; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; font-size: var(--fs-sm); }
.password-modal-secret button { width: 44px; height: 44px; display: grid; place-items: center; border: 0; background: transparent; color: var(--muted); }
```
Ganti menjadi:
```css
.password-modal-secret input { min-width: 0; height: 100%; padding: 0 14px; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; font-size: var(--fs-sm); }
.password-modal-secret button { width: 42px; height: 42px; display: grid; place-items: center; border: 0; background: transparent; color: var(--muted); }
```

- [ ] **Step 4: `pnpm build`** — pastikan sukses.

- [ ] **Step 5: Verifikasi visual**

Di `pnpm dev`, login sebagai admin, buka **Daftar akun** → klik "Reset password" pada salah satu akun. Cek kolom "Kata sandi baru" tingginya 42px persis (bandingkan sejajar dengan tombol "Batal"/"Simpan kata sandi" di footer modal — footer sudah pakai `min-height: 42px`, harus terlihat sama), dan tombol mata (show/hide) tidak terpotong atau menggeser border.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/styles.css
git commit -m "style: samakan tinggi kolom kata sandi di modal reset password ke 42px"
```

---

### Task 8: Konsolidasi input berkas — satu tombol pilih berkas untuk semua

**Files:**
- Modify: `frontend/src/styles.css:3362` (`.file-field input`)
- Modify: `frontend/src/styles.css:4287-4295` (`.unggah-berkas input[type="file"]` — dihapus, sudah diserap Task 1)

**Consumes:** aturan baku `input[type="file"]` + `::file-selector-button` dari Task 1.

**Dampak yang diharapkan (ini perbaikan visual nyata, bukan cuma rapi-rapi):** kolom "Bukti dukung wajib" di form operator (`AdminPage`) dan "Bukti pendukung wajib" di `ImportMassal` — keduanya memakai `.file-field` — saat ini masih menampilkan tombol "Choose File" bawaan sistem operasi (tidak bergaya). Setelah task ini, tombolnya jadi pil biru muda bertulisan senada dengan tombol lain di aplikasi, sama seperti yang sudah ada di "Berkas Excel (.xlsx)" (`.unggah-berkas`) di `UnggahExcelPanel` dan "Berkas Pemenuhan Data (.xlsx)" di `ImportMassal`.

- [ ] **Step 1: Ganti `.file-field input`**

Baris 3362 saat ini:
```css
.file-field input { padding: 9px; background: var(--surface); }
```
Ganti menjadi:
```css
.file-field input { border: 0; background: var(--surface); }
```

(`border: 0` menghilangkan bingkai putus-putus ganda — `.file-field` sudah punya bingkai putus-putus berwarna di pembungkus luarnya; `background: var(--surface)` dipertahankan sebagai override sah karena pembungkus luar `.file-field` berwarna `--brand-softer`, bukan salah satu dari surface/surface-2 baku, jadi butuh kontras tersendiri.)

- [ ] **Step 2: Hapus blok `.unggah-berkas input[type="file"]`**

Baris 4287-4295 saat ini:
```css
.unggah-berkas input[type="file"] {
  width: 100%; padding: 10px 12px; border: 1px dashed var(--line-strong);
  border-radius: var(--r-sm); background: var(--surface-2); color: var(--text); font: inherit;
}
.unggah-berkas input[type="file"]::file-selector-button {
  margin-right: 10px; padding: 7px 12px; border: 1px solid var(--line-focus);
  border-radius: var(--r-xs); background: var(--brand-soft); color: var(--brand-strong);
  font: inherit; font-weight: 700; cursor: pointer;
}
```
Hapus kedua rule ini sepenuhnya (nilainya identik dengan aturan baku `input[type="file"]` dari Task 1, jadi tidak ada perubahan tampilan untuk `.unggah-berkas` — ini murni dedup).

- [ ] **Step 3: `pnpm build`** — pastikan sukses.

- [ ] **Step 4: Verifikasi visual**

Di `pnpm dev`:
- Buka **Admin → Unggah Excel indikator**: kolom "Berkas Excel (.xlsx)" harus identik seperti sebelumnya (tombol biru muda "Choose File" bergaya).
- Buka **Operator → Import massal** (butuh akun operator kab/kota, atau baca kode untuk memverifikasi kelas yang sama dipakai): kolom "Berkas Pemenuhan Data (.xlsx)" (`.unggah-berkas`) tetap identik; kolom "Bukti pendukung wajib" (`.file-field`) sekarang **berubah** — tombol "Choose File" harus sudah bergaya sama (bukan tombol OS lagi), dan tidak ada bingkai putus-putus dobel di sekitar tombol tersebut.
- Buka **Operator → Input satuan**, scroll ke "Bukti dukung wajib" (`.file-field` juga, di `AdminPage`): sama, tombolnya harus sudah bergaya.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/styles.css
git commit -m "style: satukan tombol pilih berkas di semua input file lewat aturan baku"
```

---

### Task 9: Verifikasi akhir menyeluruh

**Files:** tidak ada perubahan kode — task ini murni verifikasi.

- [ ] **Step 1: Jalankan seluruh gerbang mutu**

Dari root repo:
```bash
python -m pytest -q
```
Dari `frontend/`:
```bash
pnpm lint
pnpm test
pnpm build
```
Ekspektasi: semua lulus seperti sebelum perubahan (tidak ada test yang menguji nilai CSS, jadi seharusnya tidak ada yang gagal karena task 1-8; kegagalan berarti ada regresi tak terduga — hentikan dan investigasi sebelum lanjut).

- [ ] **Step 2: Pemeriksaan visual menyeluruh — mode terang**

Jalankan `pnpm dev`, buka Chrome (pakai `claude-in-chrome`), susuri semua layar berikut dan pastikan tinggi/radius/latar kolom terasa seragam satu sama lain (semua mestinya 42px, radius kecil sama, latar kontras dengan kartu di belakangnya):
1. Halaman login (`/`)
2. Layar "Ganti kata sandi dulu" (jika bisa dipicu)
3. Admin → Tambahkan pengguna
4. Admin → Daftar akun → modal Reset password
5. Admin → Manajemen Indikator → form tambah/edit
6. Admin → Unggah Excel indikator
7. Operator → Input satuan (form usulan realisasi/target)
8. Operator → Import massal (jika ada akses kab/kota)
9. Halaman Capaian (filter pencarian)
10. Halaman Validitas (filter pencarian & wilayah)

- [ ] **Step 3: Ulangi di mode gelap**

Toggle tema gelap (lihat kontrol tema di header aplikasi), ulangi susuran 10 layar di atas. Perhatikan khusus kontras kolom-vs-kartu (token `--surface`/`--surface-2` punya nilai berbeda di dark mode — pastikan tetap kebaca, tidak ada kolom yang "menghilang" karena warnanya terlalu mirip kartunya).

- [ ] **Step 4: Laporkan hasil ke user**

Ringkas temuan (semua konsisten / ada yang masih janggal) sebelum menganggap tugas selesai. Jika ada yang janggal, catat lokasi persisnya (halaman + elemen) untuk task perbaikan tambahan — jangan menambal langsung tanpa mencatat dulu apa yang berubah dari rencana ini.

(Tidak ada commit di task ini — murni verifikasi. Jika Step 4 menemukan masalah, task tambahan dibuat terpisah, bukan menambal diam-diam ke commit sebelumnya.)
