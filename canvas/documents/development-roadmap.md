# Kids Football Manager — Roadmap Pengembangan

Rencana fitur lanjutan hasil diskusi (tertulis agar tidak hilang). Dokumen desain utama: `canvas/documents/main-design.md`. Centang kotak saat fitur selesai dikerjakan.

## Prioritas utama (dipilih dari diskusi)

### 1. Mode online asynchronous — "Challenge a Friend" ✅ dipilih — inti selesai & teruji (`scripts/challenge-check.ts`, uji HTTP live)
- [x] Backend: tabel `challenges` (satu snapshot klub per manajer, kode share) + `GET/POST /challenges`, `GET/DELETE /challenges/{code}` (Laravel, sudah dimigrasi & diuji live dengan curl)
- [x] Klien: kartu **⚔️ Challenge a Friend** di layar Match Schedule — daftar tantangan, terbitkan/tarik klub sendiri (butuh sign-in ☁️)
- [x] Sim: `playChallenge` membangun klub tamu asing dari snapshot lawan dan memainkan friendly biasa dengan engine yang ada (teruji sampai simulasi pertandingan penuh)
- [x] Hasil: hadiah mengikuti aturan friendly; save lawan tidak tersentuh
- [ ] Riwayat hasil challenge di Dashboard (hasil friendly sudah tercatat di daftar friendly, penanda ⚔️ menyusul)
- [x] Fallback offline: kartu menyebutkan server offline / perlu masuk; sisanya tetap jalan
- Catatan: alur di preview browser belum diuji langsung (butuh dev server + backend jalan bersamaan); proxy dev `kfm/api` sudah mengarah ke `127.0.0.1:8000`

### 2. Pensiun, regen & legenda klub ✅ dipilih — ✅ selesai & teruji (`scripts/legends-check.ts`)
- [x] Usia & pensiun: pemain klub manajer usia ≥ 36 pensiun di akhir musim (`endSeason`); pemain katalog (asli) tidak pensiun agar refresh katalog tidak menghidupkannya kembali
- [x] Regenerasi: saat legenda pensiun, akademi (jika ada ruang) menerima satu **penerus** — pemain muda dengan potensi menempel reputasi legenda (`peak − 8 + level akademi × 2`)
- [x] Legenda klub: `GameState.legends` menyimpan nama, posisi, jumlah musim, laga, gol, assist, OVR puncak, musim pensiun (maks 30 entri)
- [x] UI: kartu **🏅 Club legends** di Trophy Room, entri terbaru di atas
- [x] Migrasi save lama: `ensureExtras` mengisi `legends ??= []`; pemain veteran tetap bermain sampai pensiun musim berikutnya

## Fitur lain (cadangan, belum dijadwalkan)

### 3. Head-to-head / liga komunitas online
- [ ] Simulasi deterministik server-side (seed sama) atau hasil disimulasikan di server
- [ ] Liga 8–16 manajer nyata, jadwal otomatis, klasemen bersama
- Memanfaatkan tabel `game_*` yang sudah dirancang untuk server-run transfers.

### 4. Kehidupan pemain di luar lapangan
- [x] Kepribadian & moral pemain: setiap pemain punya sifat (Tenang/Ceria/Pemarah/Pemalu/Pemimpin) dan semangat tim 0–100 yang naik-turun per laga (main menang +8, dicadangkan −5; friendly dihitung setengah; sifat memodulasi); semangat menggeser atribut efektif ±3 di match sim. Wajah moral di baris Skuad, kartu Karakter + Semangat tim di profil pemain. Save lama migrasi via `ensureMoods`. Teruji: `scripts/mood-check.ts`
- [ ] Dinamika ruang ganti: pengaruh kapten, konflik, tuntutan waktu bermain

### 5. Pengalaman match yang lebih hidup
- [x] Tendangan pojok, lemparan ke dalam & penalti: semua restart kini diumumkan di ticker (🤾 lempar ke dalam, 🥅 tendangan gawang, 🎯 tendangan bebas, 🚩 corner); corner dilakukan sebagai umpan silang ke kotak penalti; frekuensi corner dinaikkan lewat defleksi (tembakan tipis di sisi tiang dan bola serangan di belakang gawang kadang dibelakangkan bek → corner); **penalti di pertandingan**: pelanggaran pada penyerang di kotak penalti → semua keluar kotak kecuali eksekutor & kiper, penendang terbaik mengeksekusi, mode Highlights tetap fokus. Teruji: `scripts/setpiece-check.ts`
- [ ] Highlight dikurasi: 6–10 momen terpenting sebagai cuplikan berkomentar
- [ ] Keputusan mid-match: prompt pergantian saat pemain lelah
- [x] Drama adu penalti di final Piala (sudah ada: adu penalti saat seri di piala/turnamen)

### 6. Konten & replayability
- [x] Skenario/Challenge mode: tombol **🎮 Challenge mode** di Menu utama membuka tiga karier alternatif — 💸 Klub Bangkrut (200 koin, bintang pergi, skuad tua), 🪂 Misi Penyelamatan (divisi Bronze, reputasi 1, klub terlemah naik menggantikan tempatmu), 🏆 Piala Musim Pertama (hadiah 5000 koin saat Kids Cup dimenangkan di musim pertama). Dunia diubah sebelum jadwal digambar (`applyScenario` di dalam `newGame`), status skenario tersimpan di `GameState.scenario`. Teruji: `scripts/scenario-check.ts`
- [x] Penanda ⚔️: hasil challenge kini bertanda di daftar laga persahabatan dengan label manajer lawan
- [x] Kids World Cup: finis dua besar divismu di musim genap meloloskan klubmu ke Piala Dunia — tiga ronde gugur (perempat final, semifinal, final) melawan tiga timnas seleksi yang dibangun dari `nations.ts` (bendera sebagai warna klub, kekuatan disesuaikan levelmu, tim tamu asing tak masuk tabel liga). Menang semuanya = trofi 🏆 World Cup + 8000 koin + reputasi; tersingkir bisa kembali di musim genap berikutnya. Dimainkan dari Home seperti Champions Cup. Teruji: `scripts/worldcup-check.ts`
- [ ] Level manajer: XP manajer membuka taktik lanjutan, slot pelatih, badge

### 7. Audio & presentasi
- [ ] Komentar lisan momen besar (gol, red card) via generate_speech, fallback teks
- [ ] Musik menu bertema (saat ini hanya crowd bed)

## Catatan
- Semua fitur lokal harus tetap jalan tanpa backend (pola yang sudah dipakai Scouting/Cloud).
- Perbaikan sprite (keluhan pemain): tackle/celebrate/realistik tidak lagi terpotong batas frame; alat cek: `scripts/sprite-bounds.ts`.
- Tidak ada judi / loot berbayar — sesuai prinsip desain utama.
- Sumber data yang tersedia dan bisa dipakai ulang: `player.career`, `nations.ts`, fasilitas youth, engine match, backend auth + cloud save.
