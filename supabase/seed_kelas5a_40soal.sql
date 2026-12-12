-- =====================================================================
-- 40 SOAL KUIS REVIEW LOGIKA, KELAS 5A
-- Mencakup seluruh materi Batch Logika:
--   Materi 1: Berpikir komputasional & algoritma (6 soal)
--   Materi 2: Flowchart (5 soal)
--   Materi 3: Boolean (TRUE/FALSE, AND, OR, NOT) (8 soal)
--   Materi 4: Pola (6 soal)
--   Materi 5: Perulangan (looping) (5 soal)
--   Materi 6: Debugging (10 soal)
-- Tingkat: 16 mudah, 14 sedang, 10 sulit (diurutkan dari yang paling mudah).
-- Tipe: 19 pilihan ganda, 11 isian, 4 tabel kebenaran, 6 cari & perbaiki bug.
--
-- CARA PAKAI: tempel SELURUH isi file ini di Supabase > SQL Editor, lalu Run.
--   * Batch "Kelas 5A" dibuat otomatis kalau belum ada (kunci enrol dibuat acak).
--   * Kuis dibuat dalam keadaan NONAKTIF. Aktifkan dari halaman Admin saat siap.
--   * Kalau kuis dengan judul yang sama sudah ada di batch itu, script berhenti
--     dan tidak menambah apa pun, jadi aman kalau tidak sengaja di-Run dua kali.
--   * Mau ganti judul, durasi, atau batas pindah tab? Ubah 4 baris "v_..." di bawah.
-- =====================================================================

do $$
declare
  v_batch_name text := 'Kelas 5A';
  v_title      text := 'Kuis Review Logika Kelas 5A';
  v_minutes    int  := 60;
  v_max_tab    int  := 3;      -- isi null kalau pindah tab hanya mau dicatat
  v_batch uuid;
  v_quiz  uuid;
begin
  select id into v_batch from batches where name = v_batch_name order by created_at limit 1;
  if v_batch is null then
    insert into batches (name, enroll_key)
    values (v_batch_name, 'LOGIKA-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)))
    returning id into v_batch;
  end if;

  if exists (select 1 from quizzes where batch_id = v_batch and title = v_title) then
    raise exception 'Kuis "%" sudah ada di batch "%". Tidak ada yang ditambahkan.', v_title, v_batch_name;
  end if;

  insert into quizzes (batch_id, title, duration_minutes, max_tab_switch, is_active)
  values (v_batch, v_title, v_minutes, v_max_tab, false)
  returning id into v_quiz;

  with src (pos, materi, body, tipe, options, k_index, k_accepted, k_table, k_langkah, k_jenis, k_keywords) as (values
  -- Soal 1 | Mudah | Berpikir komputasional & algoritma
  (1, 1, '[Mudah] Urutan langkah-langkah yang disusun untuk menyelesaikan suatu masalah disebut...', 'pilihan_ganda', '["Algoritma", "Pola", "Boolean", "Bug"]'::jsonb, 0::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 2 | Mudah | Berpikir komputasional & algoritma
  (2, 1, '[Mudah] Tugas "membersihkan kelas" dibagi menjadi menyapu, mengepel, merapikan meja, dan membuang sampah. Cara berpikir seperti ini disebut...', 'pilihan_ganda', '["Debugging", "Pengenalan pola", "Dekomposisi", "Abstraksi"]'::jsonb, 2::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 3 | Mudah | Berpikir komputasional & algoritma
  (3, 1, '[Mudah] Memecah masalah besar menjadi bagian-bagian kecil yang lebih mudah dikerjakan disebut ______.', 'isian', null::jsonb, null::int, '["dekomposisi", "decomposition", "dekomposisi masalah", "decompotition", "dekomposisi."]'::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 4 | Mudah | Flowchart
  (4, 2, '[Mudah] Pada flowchart, bentuk oval dipakai untuk menandai...', 'pilihan_ganda', '["Masukan data", "Mulai atau selesai", "Pertanyaan Ya/Tidak", "Proses menghitung"]'::jsonb, 1::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 5 | Mudah | Flowchart
  (5, 2, '[Mudah] Pada flowchart, bentuk belah ketupat (diamond) dipakai ketika...', 'pilihan_ganda', '["Algoritma dimulai", "Menampilkan gambar", "Algoritma selesai", "Ada pertanyaan yang jawabannya Ya atau Tidak"]'::jsonb, 3::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 6 | Mudah | Flowchart
  (6, 2, '[Mudah] Garis berpanah pada flowchart menunjukkan ______ jalannya langkah.', 'isian', null::jsonb, null::int, '["arah", "alur", "urutan", "aliran", "arah alur", "urutan langkah"]'::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 7 | Mudah | Boolean (TRUE/FALSE, AND, OR, NOT)
  (7, 3, '[Mudah] Pernyataan "Matahari terbit dari arah timur" bernilai...', 'pilihan_ganda', '["FALSE", "TRUE", "Kadang TRUE kadang FALSE"]'::jsonb, 1::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 8 | Mudah | Boolean (TRUE/FALSE, AND, OR, NOT)
  (8, 3, '[Mudah] Kebalikan dari TRUE adalah ______.', 'isian', null::jsonb, null::int, '["false", "salah"]'::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 9 | Mudah | Boolean (TRUE/FALSE, AND, OR, NOT)
  (9, 3, '[Mudah] Lengkapi tabel kebenaran untuk NOT A. NOT artinya membalik nilai.', 'tabel_kebenaran', '{"variables": ["A"], "given": [null, null]}'::jsonb, null::int, null::jsonb, '[1, 0]'::jsonb, null::int, null::text, null::jsonb),
  -- Soal 10 | Mudah | Pola
  (10, 4, '[Mudah] Lanjutkan pola bilangan berikut: 2, 4, 6, 8, ______.', 'isian', null::jsonb, null::int, '["10", "sepuluh"]'::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 11 | Mudah | Pola
  (11, 4, '[Mudah] Pola warna manik-manik: merah, biru, merah, biru, merah, ... Warna berikutnya adalah...', 'pilihan_ganda', '["Biru", "Kuning", "Merah", "Hijau"]'::jsonb, 0::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 12 | Mudah | Perulangan (looping)
  (12, 5, '[Mudah] Robot diberi perintah "Ulangi 4 kali: lompat". Berapa kali robot melompat?', 'pilihan_ganda', '["1 kali", "3 kali", "4 kali", "8 kali"]'::jsonb, 2::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 13 | Mudah | Perulangan (looping)
  (13, 5, '[Mudah] Menjalankan langkah yang sama berkali-kali di dalam algoritma disebut ______.', 'isian', null::jsonb, null::int, '["perulangan", "looping", "loop", "pengulangan", "perulangan (looping)", "looping (perulangan)"]'::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 14 | Mudah | Debugging
  (14, 6, '[Mudah] Dalam algoritma, bug adalah...', 'pilihan_ganda', '["Nama tombol untuk mematikan komputer", "Langkah yang sudah pasti benar", "Serangga kecil yang masuk ke komputer", "Kesalahan di langkah-langkah yang membuat hasil meleset dari harapan"]'::jsonb, 3::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 15 | Mudah | Debugging
  (15, 6, '[Mudah] Proses mencari lalu memperbaiki bug disebut ______.', 'isian', null::jsonb, null::int, '["debugging", "debug", "mendebug", "men-debug", "debuging"]'::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 16 | Mudah | Debugging
  (16, 6, '[Mudah] Bobi menulis langkah membuat telur ceplok, tapi hasilnya kacau. Temukan langkah yang salah.
1. Angkat telur dari wajan
2. Panaskan wajan
3. Tuang minyak
4. Pecahkan telur ke wajan
5. Tunggu sampai telur matang', 'cari_bug', null::jsonb, null::int, null::jsonb, null::jsonb, 1::int, 'urutan'::text, '["akhir", "terakhir", "paling bawah", "setelah", "sesudah", "nomor 5", "langkah 5"]'::jsonb),
  -- Soal 17 | Sedang | Berpikir komputasional & algoritma
  (17, 1, '[Sedang] Dika menggambar peta dari rumah ke sekolah. Ia hanya menggambar jalan, belokan, dan gedung penting. Warna atap rumah dan jumlah pohon tidak ia gambar. Dika sedang menerapkan...', 'pilihan_ganda', '["Pengenalan pola", "Dekomposisi", "Perulangan", "Abstraksi"]'::jsonb, 3::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 18 | Sedang | Berpikir komputasional & algoritma
  (18, 1, '[Sedang] Langkah menanam biji ini urutannya diacak:
(A) Siram dengan air
(B) Gali lubang kecil
(C) Masukkan biji ke lubang
(D) Tutup lubang dengan tanah
Tulis urutan yang benar memakai hurufnya saja, contoh: ABCD. Jawaban: ______', 'isian', null::jsonb, null::int, '["bcda", "b c d a", "b,c,d,a", "b, c, d, a", "b-c-d-a", "b - c - d - a", "b > c > d > a", "b>c>d>a", "b-c-d-a"]'::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 19 | Sedang | Berpikir komputasional & algoritma
  (19, 1, '[Sedang] Ikuti algoritma ini:
1. Ambil 3 kelereng merah
2. Ambil 2 kelereng biru
3. Kembalikan 1 kelereng merah
4. Hitung semua kelereng yang kamu pegang
Berapa hasil hitungan di langkah 4?', 'pilihan_ganda', '["3", "4", "5", "6"]'::jsonb, 1::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 20 | Sedang | Flowchart
  (20, 2, '[Sedang] Perhatikan flowchart berikut:
Mulai → Apakah hujan?
   Ya → Bawa payung
   Tidak → Pakai topi
→ Berangkat sekolah → Selesai
Hari ini TIDAK hujan. Apa yang dilakukan?', 'pilihan_ganda', '["Pakai topi", "Tidak berangkat sekolah", "Bawa payung dan pakai topi", "Bawa payung"]'::jsonb, 0::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 21 | Sedang | Boolean (TRUE/FALSE, AND, OR, NOT)
  (21, 3, '[Sedang] Kamu boleh main game JIKA PR sudah selesai AND kamar sudah rapi. PR sudah selesai, tetapi kamar belum rapi. Hasilnya...', 'pilihan_ganda', '["Boleh main setengah waktu", "Boleh main (TRUE)", "Tidak boleh main (FALSE)"]'::jsonb, 2::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 22 | Sedang | Boolean (TRUE/FALSE, AND, OR, NOT)
  (22, 3, '[Sedang] Lampu menyala kalau Saklar 1 AND Saklar 2 sama-sama menyala (1). Baris pertama sudah diisi sebagai contoh. Lengkapi sisanya.', 'tabel_kebenaran', '{"variables": ["Saklar 1", "Saklar 2"], "given": [0, null, null, null]}'::jsonb, null::int, null::jsonb, '[0, 0, 0, 1]'::jsonb, null::int, null::text, null::jsonb),
  -- Soal 23 | Sedang | Boolean (TRUE/FALSE, AND, OR, NOT)
  (23, 3, '[Sedang] Rina senang kalau hari Libur OR dapat Hadiah. Lengkapi tabel kebenaran untuk Libur OR Hadiah.', 'tabel_kebenaran', '{"variables": ["Libur", "Hadiah"], "given": [null, null, null, null]}'::jsonb, null::int, null::jsonb, '[0, 1, 1, 1]'::jsonb, null::int, null::text, null::jsonb),
  -- Soal 24 | Sedang | Pola
  (24, 4, '[Sedang] Lanjutkan pola bilangan berikut: 1, 3, 6, 10, 15, ______.', 'isian', null::jsonb, null::int, '["21", "dua puluh satu"]'::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 25 | Sedang | Pola
  (25, 4, '[Sedang] Pola bentuk: ▲ ● ● ▲ ● ● ▲ ... Bentuk ke-8 adalah...', 'pilihan_ganda', '["■ (kotak)", "● (lingkaran)", "▲ (segitiga)"]'::jsonb, 1::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 26 | Sedang | Perulangan (looping)
  (26, 5, '[Sedang] Robot mulai di kotak 0. Perintahnya: "Ulangi 3 kali: maju 2 kotak". Robot berhenti di kotak nomor...', 'pilihan_ganda', '["3", "5", "6", "8"]'::jsonb, 2::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 27 | Sedang | Debugging
  (27, 6, '[Sedang] Ada 4 langkah jadi detektif bug. Langkah PERTAMA yang harus dilakukan adalah...', 'pilihan_ganda', '["Cari titik mulai meleset", "Benerin bug lalu uji ulang", "Hapus semua langkah dan tulis ulang", "Tentukan dulu hasil yang benar"]'::jsonb, 3::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 28 | Sedang | Debugging
  (28, 6, '[Sedang] Apa gunanya tabel jejak (trace table) saat debugging?', 'pilihan_ganda', '["Mencatat nilai di setiap langkah supaya ketahuan di mana hasil mulai meleset", "Menggambar bentuk-bentuk flowchart", "Menghitung berapa banyak programmer", "Menyimpan jawaban kuis"]'::jsonb, 0::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 29 | Sedang | Debugging
  (29, 6, '[Sedang] Algoritma berangkat sekolah saat cuaca tidak menentu:
1. Lihat ke luar jendela
2. Jika hujan, maka pakai topi
3. Jika tidak hujan, langsung pakai sepatu
4. Berangkat ke sekolah', 'cari_bug', null::jsonb, null::int, null::jsonb, null::jsonb, 2::int, 'kondisi'::text, '["payung", "jas hujan", "mantel"]'::jsonb),
  -- Soal 30 | Sedang | Debugging
  (30, 6, '[Sedang] Robot ditugaskan menyiram 5 pot bunga, tapi robotnya tidak pernah berhenti.
1. Isi ember dengan air
2. Ulangi terus: siram satu pot lalu pindah ke pot berikutnya
3. Kembalikan ember ke tempatnya', 'cari_bug', null::jsonb, null::int, null::jsonb, null::jsonb, 2::int, 'perulangan'::text, '["5 kali", "lima kali", "5 pot", "lima pot", "berhenti", "sampai", "semua pot"]'::jsonb),
  -- Soal 31 | Sulit | Flowchart
  (31, 2, '[Sulit] Perhatikan flowchart berikut:
Mulai → angka = 5 → angka = angka × 2 → Apakah angka > 8?
   Ya → Tampilkan "Besar"
   Tidak → Tampilkan "Kecil"
→ Selesai
Apa yang ditampilkan?', 'pilihan_ganda', '["5", "Besar", "Kecil", "10"]'::jsonb, 1::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 32 | Sulit | Boolean (TRUE/FALSE, AND, OR, NOT)
  (32, 3, '[Sulit] Kamu pergi ke taman kalau hari Cerah AND NOT ada PR. Lengkapi hasilnya untuk setiap baris.', 'tabel_kebenaran', '{"variables": ["Cerah", "PR"], "given": [null, null, null, null]}'::jsonb, null::int, null::jsonb, '[0, 0, 1, 0]'::jsonb, null::int, null::text, null::jsonb),
  -- Soal 33 | Sulit | Boolean (TRUE/FALSE, AND, OR, NOT)
  (33, 3, '[Sulit] Jika A = TRUE dan B = FALSE, hasil dari (A OR B) AND (NOT B) adalah ______.', 'isian', null::jsonb, null::int, '["true", "benar"]'::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 34 | Sulit | Pola
  (34, 4, '[Sulit] Lanjutkan pola bilangan berikut: 1, 4, 9, 16, 25, ______.', 'isian', null::jsonb, null::int, '["36", "tiga puluh enam"]'::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 35 | Sulit | Pola
  (35, 4, '[Sulit] Jadwal piket kelas berputar: Kelompok 1, Kelompok 2, Kelompok 3, lalu kembali ke Kelompok 1. Piket hanya di hari sekolah (Senin sampai Jumat). Senin ini Kelompok 1, Selasa Kelompok 2, dan seterusnya. Kelompok berapa yang piket pada hari Jumat minggu DEPAN?', 'pilihan_ganda', '["Kelompok 1", "Kelompok 3", "Kelompok 2"]'::jsonb, 0::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 36 | Sulit | Perulangan (looping)
  (36, 5, '[Sulit] Celengan Sari berisi Rp1.000. Setiap hari ia menambah Rp2.000, dan ini diulang selama 5 hari. Berapa rupiah isi celengan setelah 5 hari? Tulis angkanya saja.', 'isian', null::jsonb, null::int, '["11000", "11.000", "rp11.000", "rp 11.000", "rp11000", "rp 11000", "11 ribu", "sebelas ribu", "11.000 rupiah", "11000 rupiah"]'::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 37 | Sulit | Perulangan (looping)
  (37, 5, '[Sulit] Ikuti algoritma ini:
1. Mulai dengan nilai = 1
2. Ulangi selama nilai < 20: nilai = nilai × 2
3. Tampilkan nilai
Angka berapa yang ditampilkan?', 'pilihan_ganda', '["16", "20", "32", "64"]'::jsonb, 2::int, null::jsonb, null::jsonb, null::int, null::text, null::jsonb),
  -- Soal 38 | Sulit | Debugging
  (38, 6, '[Sulit] Algoritma menentukan hasil ujian. Aturannya: nilai 70 ke atas Lulus, di bawah 70 Remedial. Tapi siswa yang nilainya 65 tidak mendapat hasil apa pun.
1. Baca nilai siswa
2. Jika nilai ≥ 70, tulis "Lulus"
3. Jika nilai < 60, tulis "Remedial"
4. Selesai', 'cari_bug', null::jsonb, null::int, null::jsonb, null::jsonb, 3::int, 'kondisi'::text, '["70", "tujuh puluh"]'::jsonb),
  -- Soal 39 | Sulit | Debugging
  (39, 6, '[Sulit] Algoritma ini harusnya menulis kelipatan 3 dan berhenti di sekitar angka 10. Ternyata angkanya terus bertambah tanpa henti.
1. Mulai dari angka 0
2. Tambah 3
3. Tulis angkanya
4. Ulangi langkah 2 dan 3 sampai angkanya tepat sama dengan 10', 'cari_bug', null::jsonb, null::int, null::jsonb, null::jsonb, 4::int, 'perulangan'::text, '["lebih", "≥", ">=", "melewati", "lewat", "9", "12", "tidak pernah"]'::jsonb),
  -- Soal 40 | Sulit | Debugging
  (40, 6, '[Sulit] Algoritma menghitung uang jajan seminggu. Tapi total yang ditulis selalu salah.
1. Siapkan kertas dan pensil
2. Tulis total uang jajan seminggu
3. Catat uang jajan hari Senin sampai Jumat
4. Jumlahkan semua catatan', 'cari_bug', null::jsonb, null::int, null::jsonb, null::jsonb, 2::int, 'urutan'::text, '["akhir", "terakhir", "setelah", "sesudah", "paling bawah", "langkah 4", "nomor 4"]'::jsonb)
  ),
  ins as (
    insert into questions (quiz_id, materi, body, question_type, options, position)
    select v_quiz, materi, body, tipe, options, pos from src
    returning id, position
  )
  insert into question_keys (question_id, correct_index, accepted_answers, correct_table, correct_langkah, correct_jenis, perbaikan_keywords)
  select ins.id, s.k_index, s.k_accepted, s.k_table, s.k_langkah, s.k_jenis, s.k_keywords
  from ins join src s on s.pos = ins.position;
end $$;

-- Hasil: kunci enrol batch dan jumlah soal yang masuk
select b.name as batch, b.enroll_key as kunci_enrol, q.title as kuis, q.is_active as aktif,
       (select count(*) from questions where quiz_id = q.id) as jumlah_soal
from quizzes q join batches b on b.id = q.batch_id
where b.name = 'Kelas 5A' and q.title = 'Kuis Review Logika Kelas 5A';
