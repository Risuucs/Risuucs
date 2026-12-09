# QRIS Gateway (Next.js + MongoDB + Tasker)

Alur: kasir/website minta QR -> API bikin nominal unik + QRIS dinamis -> pembeli bayar -> HP server
menangkap notifikasi DANA -> kirim ke webhook -> status jadi `success` -> halaman otomatis LUNAS.

## 1. Setup lokal (urutan wajib)

### a. Buat database MongoDB Atlas (gratis)

1. Daftar/login di https://www.mongodb.com/cloud/atlas -> **Create** cluster -> pilih **M0 (Free)**, region Singapore.
2. **Database Access** -> Add New Database User -> isi username + password (catat, hindari karakter aneh) -> role *Read and write to any database*.
3. **Network Access** -> Add IP Address -> **Allow access from anywhere** (`0.0.0.0/0`).
4. **Database** -> tombol **Connect** -> **Drivers** -> salin connection string, bentuknya:
   `mongodb+srv://USERNAME:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`
   Ganti `USERNAME` dan `PASSWORD` dengan milikmu (tanpa tanda `< >`). Kalau password ada simbol seperti `@` atau `#`, ubah dulu jadi kode URL (`@` -> `%40`, `#` -> `%23`).
   Database dan koleksi dibuat otomatis, tidak perlu bikin manual.

### b. Jalankan server pembayaran

```bash
npm install
cp .env.example .env.local     # Windows: copy .env.example .env.local
```

Buka `.env.local`, isi `MONGODB_URI` (dari langkah a) dan `WEBHOOK_SECRET` (string acak panjang). Sisanya sudah terisi.

```bash
npm run test    # cek CRC16 + konversi QRIS (harus pass semua)
npm run dev     # server jalan di http://localhost:3000
```

Cek koneksi Atlas: buka http://localhost:3000/api/health -> harus muncul `"ok": true`.

### c. Buka website kantin

Biarkan `npm run dev` tetap jalan, lalu buka `Website Kantin Sudut Rasa.html` dengan Live Server (VS Code) seperti biasa.
Pilih menu -> Checkout -> isi data -> **Bayar dengan QRIS**.

> Website (`:5500`) dan server pembayaran (`:3000`) adalah dua program terpisah. Kalau server tidak jalan, popup QR menampilkan "Gagal membuat QR".
> Alamat server diatur di `Website Kantin Sudut Rasa.html` pada konstanta `API_URL`.

### d. Tes tanpa HP server

Saat popup QR terbuka dan menampilkan total (misal Rp20.667), simulasikan uang masuk lewat terminal:

```bash
curl -X POST http://localhost:3000/api/webhook/payment \
  -H "x-webhook-secret: ISI_WEBHOOK_SECRET" -H "Content-Type: application/json" \
  -d '{"app":"DANA","title":"DANA","text":"Kamu menerima Rp20.667 dari Budi"}'
```

Dalam 3 detik popup berubah jadi **Pembayaran diterima**.

## 2. Deploy ke Vercel

1. Push ke GitHub, import di Vercel.
2. Isi Environment Variables: `MONGODB_URI`, `MONGODB_DB`, `WEBHOOK_SECRET`, `ALLOWED_APPS`, `QRIS_STATIC`, `ALLOWED_ORIGIN` (alamat websitemu).
4. Setelah deploy, ganti `API_URL` di `Website Kantin Sudut Rasa.html` dengan alamat Vercel-mu, dan URL webhook di Tasker.
3. MongoDB Atlas (free M0): Network Access -> allow `0.0.0.0/0` (Vercel IP-nya dinamis).

## 3. Setup HP server (Tasker)

HP ini harus: online terus, aplikasi DANA login, izin baca notifikasi untuk Tasker aktif, dan
penghemat baterai dimatikan untuk Tasker dan DANA.

Profile di Tasker:

- Event -> UI -> Notification -> Owner Application: `DANA`
- Task -> Net -> HTTP Request
  - Method: `POST`
  - URL: `https://NAMA-APP.vercel.app/api/webhook/payment`
  - Headers: `x-webhook-secret: ISI_WEBHOOK_SECRET` dan `Content-Type: application/json`
  - Body:
    ```json
    {"app":"DANA","title":"%antitle","text":"%antext"}
    ```

Alternatif tanpa Tasker: MacroDroid (trigger Notification Received, action HTTP Request, isinya sama).

Tes manual webhook:

```bash
curl -X POST https://NAMA-APP.vercel.app/api/webhook/payment \
  -H "x-webhook-secret: ISI_WEBHOOK_SECRET" -H "Content-Type: application/json" \
  -d '{"app":"DANA","title":"DANA","text":"Kamu menerima Rp10.123 dari Budi"}'
```

## 4. Pakai dari website lain

```js
// buat transaksi
const r = await fetch("/api/qris/create", { method: "POST",
  headers: {"Content-Type":"application/json"},
  body: JSON.stringify({ amount: 50000, orderId: "INV-1023" }) });
const { id, total, qr } = await r.json();   // qr = gambar base64, total = nominal unik

// cek status (polling tiap 3 detik)
const s = await (await fetch(`/api/qris/status/${id}`)).json(); // pending | success | expired
```

## Catatan penting

- Pembeli harus membayar sesuai nominal unik (mis. Rp50.012), bukan Rp50.000. Kode unik 1-999.
- Kalau kamu menerima uang dengan nominal yang sama dari orang lain di luar sistem saat ada transaksi pending, bisa salah terdeteksi. Pakai kode unik yang cukup lebar kalau ramai.
- Ini bukan payment gateway resmi: tidak ada jaminan dari DANA/BI. Cocok untuk toko kecil, cek saldo DANA sebelum kirim barang bernilai besar.
- Jangan bagikan `WEBHOOK_SECRET` dan jangan commit `.env.local`.
- Perubahan format teks notifikasi DANA bisa memengaruhi regex di `lib/qris.js` (`extractAmount`).
