/**
 * Log versi web Agendain — ditampilkan di Admin → Audit Log → tab "Log Versi"
 * dan versi terbarunya di sidebar admin.
 *
 * CARA MENAMBAH RILIS (setiap kali commit & push yang membawa perubahan):
 * 1. Tambahkan entri BARU di PALING ATAS array `CHANGELOG`.
 * 2. Naikkan versi (semver):
 *    - major (2.0.0) → perombakan besar / perubahan alur kerja yang terasa.
 *    - minor (1.1.0) → ada fitur baru (`added`).
 *    - patch (1.0.1) → hanya perbaikan/peningkatan kecil (`fixed`/`improved`).
 * 3. Tulis poin dalam bahasa pengguna (apa yang terasa berubah), bukan pesan
 *    commit teknis. Masalah internal/firefighting tidak perlu dicatat.
 * 4. Samakan `version` di package.json.
 */

export type ChangelogEntry = {
  version: string
  /** Format YYYY-MM-DD. */
  date: string
  /** Ringkasan satu baris rilis ini. */
  title: string
  added?: string[]
  improved?: string[]
  fixed?: string[]
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.11.1',
    date: '2026-12-19',
    title: 'Formulir Tambah/Edit User tidak lagi terpotong di layar pendek',
    fixed: [
      'Formulir Tambah/Edit User di Pengguna & Akses kini bisa digulir sampai tombol Simpan, tidak lagi melewati batas layar.',
    ],
    improved: [
      'Syarat password (minimal 8 karakter, huruf besar, huruf kecil, angka, simbol) langsung terlihat saat menambah user, sebelum mulai mengetik.',
    ],
  },
  {
    version: '1.11.0',
    date: '2026-12-18',
    title: 'Menu Cuti & Izin untuk tim: ajukan, setujui, saldo cuti tahunan, dan daftar libur nasional',
    added: [
      'Menu baru Cuti & Izin di grup TIM: anggota mengajukan cuti tahunan, sakit, izin khusus, atau izin lain; hari kerja dihitung otomatis tanpa akhir pekan, libur nasional, dan cuti bersama.',
      'Persetujuan oleh Founder dan Co-Founder: pengajuan disetujui bila semua penyetuju setuju, satu penolakan berarti ditolak; jumlah pengajuan yang menunggu tampil di menu.',
      'Saldo cuti tahunan per orang, termasuk sisa tahun lalu yang berlaku sampai akhir Februari, dan penyesuaian saldo dengan riwayat alasannya.',
      'Jadwal tim untuk melihat siapa yang cuti atau izin dalam waktu dekat, serta Pengaturan untuk jatah cuti, alasan izin khusus, dan daftar libur nasional & cuti bersama.',
      'Tanda Berhak cuti, Penyetuju cuti, dan Pengelola HRD di Manajemen Pengguna.',
    ],
  },
  {
    version: '1.10.1',
    date: '2026-12-13',
    title: 'Kolom Task Tracker tidak lagi menimpa sidebar saat dipindah, pratinjau lampiran di kartu lebih stabil',
    fixed: [
      'Memindahkan kolom orang di papan Task Tracker dengan panah kiri/kanan tidak lagi membuat kolom lain sekilas muncul di atas sidebar; kolom kini bergeser rapi di dalam papan.',
      'Pratinjau gambar dan PDF di kartu tidak lagi bisa tampil rusak saat beberapa orang membuka papan bersamaan untuk pertama kalinya.',
    ],
  },
  {
    version: '1.10.0',
    date: '2026-12-11',
    title: 'Task Tracker tim di admin seperti Planner, lengkap dengan lampiran, dan hero Private Trip lebih rapi di tablet & HP',
    added: [
      'Menu baru TIM → Task Tracker: papan tugas tim seperti Microsoft Planner. Kolom per orang, wadah, label, status, dan prioritas; kartu bisa digeser antarkolom; tampilan Kisi, Papan, dan Kalender; cari, filter, dan kelompokkan tugas.',
      'Detail tugas: penanggung jawab, label, tanggal mulai dan tenggat, daftar periksa (bisa tampil dan dicentang langsung di kartu), catatan dengan editor teks, obrolan tugas, salin tautan, dan bagikan ke WhatsApp.',
      'Lampiran tugas: file (gambar, PDF, Word, Excel, PowerPoint, maks. 10 MB) atau tautan. Lampiran bisa diganti namanya dan dipilih untuk tampil di kartu, dengan pratinjau gambar atau halaman pertama PDF. File hanya bisa dibuka oleh akun yang punya akses Task Tracker.',
      'Ekspor seluruh tugas ke Excel.',
      'Angka di menu Task Tracker menunjukkan tugas Anda yang lewat tenggat. Akses diatur lewat izin baru "Task Tracker" di Peran & Izin, dan perubahan tugas serta lampiran tercatat di Audit Log.',
    ],
    improved: [
      'Hero Private Trip di tablet dan HP: badge di atas judul, foto penuh tanpa garis putih di bawah navbar, dan tombol WhatsApp di atas.',
      'Editor teks (Blog dan catatan tugas) tidak lagi menampilkan bingkai ganda saat mengetik.',
    ],
  },
  {
    version: '1.9.1',
    date: '2026-12-02',
    title: 'Tangan peta Kenapa Agendain lebih lembut, zoom paspor lebih halus, invoice & daftar booking lebih akurat',
    improved: [
      'Tangan yang memegang peta di section "Kenapa Agendain" kini memudar lembut membentuk lengkung, tidak lagi terpotong lurus di bagian bawah.',
      'Foto paspor Tour Leader di Tentang Kami membesar lebih halus saat disorot kursor dan tetap tajam saat diperbesar.',
      'Menyimpan Pengaturan situs tidak lagi tertahan lama bila layanan Cloudflare sedang lambat.',
    ],
    fixed: [
      'Invoice: bila kurs EUR/IDR live sedang tidak bisa diambil, invoice tidak lagi terkunci dengan kurs cadangan; kurs diambil ulang saat invoice disimpan atau statusnya diubah.',
      'Admin Booking dan Private Trip kini menampilkan semua data, bukan hanya 100 yang terbaru.',
      'Gambar pratinjau tautan tetap tampil benar untuk judul yang memakai emoji, dan kartu cadangan saat server sibuk tidak lagi tersimpan di WhatsApp atau Facebook.',
    ],
  },
  {
    version: '1.9.0',
    date: '2026-11-27',
    title: 'Tab Arsitektur, peta animasi Kenapa Agendain, paspor Tour Leader, tampilan tablet & HP lebih rapi',
    added: [
      'Tab Arsitektur di Admin → Audit Log: peta 3D cara kerja website dari HP pengunjung sampai database. Setiap bagian bisa diklik untuk melihat kegunaannya, ada simulasi alur (buka beranda, lihat paket, kirim booking, chat WhatsApp, alamat salah), dan gambarnya bisa diunduh sebagai PNG.',
      'Section "Kenapa Agendain" di Beranda kini berupa peta Eropa yang terbuka saat digulir: rute pesawat tergambar dan titik London, Roma, Istanbul, Stockholm muncul berurutan bersama kartu keunggulan. Berjalan di desktop, tablet, dan HP.',
      'Foto Tour Leader di Tentang Kami tampil sebagai paspor yang miring dan membesar saat disorot kursor, dan kutipan tour leader kini tampil lebih menonjol dengan tanda petik emas. Teks section dari CMS tetap seperti sebelumnya.',
      'CMS: tombol "Atur posisi & zoom" untuk menggeser dan memperbesar bagian foto yang tampil, tanpa memotong file aslinya. Tersedia di galeri mozaik, hero, gambar Accordion, dan foto testimoni Beranda; hero dan gambar Misi Tentang Kami; hero Blog, Kebijakan Privasi, Open Trip, dan Private Trip; serta gambar Kenapa Private Trip.',
    ],
    improved: [
      'Hero Beranda: garis emas dan tombol kini muncul dengan animasi halus, tanpa memperlambat tampilnya judul.',
      'Tampilan tablet dan HP lebih rapi di Beranda, detail Open Trip, Private Trip, Tentang Kami, dan Blog: foto tidak lagi terlalu besar, rekomendasi paket dua kolom, label kecil lebih mudah dibaca, dan tautan lebih mudah disentuh.',
      'Gambar yang diunggah lewat admin kini disimpan dengan kualitas lebih tinggi sehingga lebih tajam. Berlaku untuk unggahan baru.',
      'Gambar situs kini dikirim dalam satu format (WebP) sehingga bisa disimpan di jaringan Cloudflare dekat pengunjung; gambar utama Beranda tidak lagi diambil dari server setiap kunjungan.',
      'Pengunjung yang mengaktifkan "kurangi gerakan" di perangkatnya tetap mendapat animasi versi lembut tanpa gerakan besar.',
      'CMS Beranda: kartu "Kenapa Agendain" tidak lagi meminta gambar, dan ada panduan urutan kartu di peta.',
      'Website kini terbuka untuk asisten AI seperti ChatGPT, Gemini, Claude, dan Perplexity, sehingga Agendain bisa muncul dan ditautkan saat calon pelanggan bertanya ke AI.',
    ],
    fixed: [
      'Gambar pratinjau tautan (saat halaman dibagikan ke WhatsApp/Facebook) kini hanya bisa dibuat oleh website sendiri, sehingga orang lain tidak bisa membuat gambar berlogo Agendain dengan tulisan palsu.',
      'Pengaturan Roles: admin yang boleh mengelola role tidak bisa lagi memberi izin yang tidak dimilikinya sendiri, termasuk ke role-nya sendiri.',
      'Halaman login tidak lagi membocorkan apakah sebuah email terdaftar sebagai admin.',
      'Huruf terakhir subjudul Sudut Pandang ("perjalanan") tidak lagi terpotong.',
      'Tanda tanya dekoratif di section ulasan tidak lagi terpotong di layar HP yang sempit.',
      'Tombol "Baca Selengkapnya" dan garis kartu di Blog dan Tentang Kami tampil kembali.',
      'Teks artikel dan halaman CMS kini hanya menerima pengaturan rata teks, sehingga gaya tampilan sembarang tidak bisa menyusup ke halaman publik.',
      'Alamat file unggahan kini dijaga lebih ketat sehingga tidak bisa dipakai membuka file di luar folder unggahan.',
    ],
  },
  {
    version: '1.8.9',
    date: '2026-11-20',
    title: 'Pembaruan keamanan, halaman tidak ditemukan terbaca benar oleh Google, perbaikan Peran & Izin',
    fixed: [
      'Pembaruan keamanan mesin situs (Next.js) untuk menutup celah yang diumumkan November 2026, termasuk pada optimasi gambar dan cache halaman.',
      'Alamat artikel blog atau paket Open Trip yang salah atau sudah dihapus kini dijawab sebagai "halaman tidak ditemukan" yang sebenarnya (404), sehingga Google tidak lagi menganggapnya halaman aktif.',
      'Peran & Izin: setelah menambah role ditolak karena namanya sudah ada, mengganti nama lalu menyimpan kini langsung berhasil (dulu tetap ditolak sampai dialog dibuka ulang).',
      'Pengguna & Akses: pilihan role kini terkunci saat mengedit akun sendiri.',
    ],
    improved: [
      'Editor artikel dan CMS lebih ringan saat mengetik: tombol toolbar tidak lagi dimuat ulang di setiap ketikan.',
      'Slug artikel baru langsung mengikuti judul saat diketik, dan menu admin di HP otomatis tertutup setelah pindah halaman.',
    ],
  },
  {
    version: '1.8.8',
    date: '2026-11-13',
    title: 'Tanggal Kebijakan Privasi otomatis, judul artikel tidak terpotong di Google',
    improved: [
      'Tanggal "Terakhir Diperbarui" di Kebijakan Privasi kini terisi otomatis (bulan dan tahun) setiap kali isi dokumen diubah lalu disimpan di CMS, untuk versi Indonesia dan Inggris. Menyimpan tanpa mengubah isi tidak menggeser tanggal.',
      'Judul artikel blog di hasil pencarian Google lebih jarang terpotong: akhiran "| Agendain Blog" otomatis dipendekkan atau dibuang bila judul sudah panjang. Meta Title yang diisi di CMS tetap dipakai apa adanya.',
    ],
  },
  {
    version: '1.8.7',
    date: '2026-11-09',
    title: 'Angka Open Trip terbaca Google, gambar share Tentang Kami, penulis artikel atas nama Agendain',
    improved: [
      'Data artikel untuk Google kini mencatat penulis dan penerbit sebagai Agendain secara seragam. Nama penulis di halaman artikel tetap tampil seperti biasa.',
    ],
    fixed: [
      'Link halaman Tentang Kami yang dibagikan (WhatsApp, Facebook, dll) kini menampilkan foto hero halaman itu, bukan gambar umum situs.',
      'Angka statistik di halaman Open Trip kini terbaca utuh oleh Google (mis. 94% Tingkat Kepuasan, bukan 56%). Animasi hitung naik dari 0 tetap ada saat angka terlihat.',
    ],
  },
  {
    version: '1.8.6',
    date: '2026-11-09',
    title: 'Hitungan dibaca artikel saat dibuka, ikon & gambar bawaan lebih cepat dimuat',
    improved: [
      'Artikel blog kini terhitung "dibaca" begitu dibuka dan halamannya terlihat (dulu harus bertahan 15 detik atau menggulir separuh artikel). Tetap sekali per browser per 24 jam, bot dan admin yang login tidak dihitung.',
      'Favicon, ikon, dan gambar bawaan situs kini disimpan di Cloudflare selama sehari, sehingga lebih cepat dimuat pengunjung baru.',
    ],
  },
  {
    version: '1.8.5',
    date: '2026-11-06',
    title: 'Foto Lead Guide berbingkai persegi',
    improved: [
      'Foto Lead Guide di halaman Tentang Kami kini berbingkai persegi di semua layar, sehingga foto bawaan tampil utuh tanpa terpotong. Saran ukuran foto di CMS Tentang Kami ikut menjadi 800x800 px.',
    ],
  },
  {
    version: '1.8.4',
    date: '2026-11-06',
    title: 'Foto Lead Guide di Tentang Kami tidak lagi terpotong',
    fixed: [
      'Foto Lead Guide di halaman Tentang Kami kini selalu berbingkai potret yang sama di desktop, tablet, dan HP. Sebelumnya di tablet bingkainya terlalu lebar sehingga setengah foto terpotong.',
    ],
  },
  {
    version: '1.8.3',
    date: '2026-11-05',
    title: 'Halaman pemeliharaan ikut memakai favicon baru',
    fixed: [
      'Halaman "sedang diperbarui" yang tampil saat website dipasang ulang kini memakai favicon baru bila favicon di Pengaturan dikosongkan.',
    ],
  },
  {
    version: '1.8.2',
    date: '2026-11-05',
    title: 'Favicon baru dari huruf "g" logo agendain.id',
    added: [
      'Set favicon baru: huruf "g" logo agendain.id berwarna putih di kotak navy, tajam di tab browser (SVG dan PNG), di layar utama iPhone, dan saat situs dipasang di Android.',
    ],
    fixed: [
      'Tombol X pada Favicon di Pengaturan Sistem kini benar-benar mengosongkan favicon (sebelumnya membuka jendela crop kosong). Saat dikosongkan, situs memakai favicon baru bawaan.',
    ],
  },
  {
    version: '1.8.1',
    date: '2026-11-05',
    title: 'Ajakan di artikel blog senada dengan banner situs',
    improved: [
      'Kotak "Mau Berangkat?" di akhir artikel kini bergaya sama dengan banner ajakan di halaman Open Trip dan Private Trip: latar biru-navy dan tombol kuning seperti tombol "Agendain aja!".',
    ],
    fixed: [
      'Pratinjau tautan di X (Twitter) tidak lagi mencantumkan akun @agendain, karena akun itu bukan milik Agendain.',
    ],
  },
  {
    version: '1.8.0',
    date: '2026-11-05',
    title: 'Ajakan trip dan artikel terkait yang selalu terisi di halaman artikel blog',
    added: [
      'Di akhir setiap artikel blog kini ada ajakan "Mau Berangkat?" dengan tombol ke halaman Private Trip dan jadwal Open Trip.',
    ],
    improved: [
      'Bagian Artikel Terkait selalu menampilkan 3 artikel: dari kategori yang sama lebih dulu, lalu dilengkapi artikel terbaru lainnya.',
    ],
  },
  {
    version: '1.7.8',
    date: '2026-11-05',
    title: 'Ikon tab situs memakai alamat tetap',
    fixed: [
      'Ikon tab (favicon) kini memakai alamat yang sama di setiap kunjungan, sehingga Google tidak lagi mencatat puluhan alamat ikon yang isinya sama sebagai halaman yang tidak diindeks.',
    ],
  },
  {
    version: '1.7.7',
    date: '2026-10-30',
    title: 'Pembaruan keamanan, tombol Coba Lagi yang andal, dan sorotan judul Beranda',
    improved: [
      'Pembaruan keamanan sistem website: dua celah keamanan tingkat tinggi pada komponen pendukung sudah ditutup.',
      'Tombol Coba Lagi di halaman error kini memuat ulang data lebih dulu, lalu memuat ulang halaman bila masih gagal, lengkap dengan tanda sedang memuat.',
      'Kata sorotan di judul Destinasi, Cerita, dan FAQ Beranda kembali berupa teks kuning; judul Mengapa Agendain memakai sorotan sapuan kuas kuning.',
      'Logo di menu atas langsung tampil dengan ukuran tetap sehingga tampilan tidak bergeser saat halaman dimuat.',
    ],
  },
  {
    version: '1.7.6',
    date: '2026-10-28',
    title: 'Harmonisasi warna tombol WhatsApp hero dan kontras WCAG AAA',
    improved: [
      'Tombol WhatsApp hero diselaraskan kembali ke warna hijau terang asli khas WhatsApp (#25D366) dengan teks hijau hutan gelap berstandar kontras WCAG AAA (7.6:1).',
    ],
  },
  {
    version: '1.7.5',
    date: '2026-10-28',
    title: 'Optimasi performa PageSpeed, aksesibilitas, dan validasi pesanan',
    improved: [
      'Peningkatan kecepatan visual loading beranda (Speed Index & LCP): eliminasi animasi berat berkelanjutan pada foto hero dan penataan prioritas unduhan aset.',
      'Aksesibilitas web diselaraskan dengan standar WCAG AAA: perbaikan rasio kontras warna tombol WhatsApp, footer, serta label pada tombol ganti bahasa.',
      'Pencatatan Audit Log kini otomatis merekam setiap perubahan status dan penghapusan pesanan open trip serta status pengajuan private trip.',
      'Aksesibilitas tombol aksi dan pilihan status pada tabel pesanan ditingkatkan dengan label deskriptif.',
    ],
    fixed: [
      'Pengajuan private trip kini memvalidasi format tanggal di awal untuk mencegah kegagalan sistem saat tanggal tidak valid.',
    ],
  },
  {
    version: '1.7.4',
    date: '2026-10-28',
    title: 'Garis timeline Log Versi rapi dan stabilisasi form artikel blog',
    fixed: [
      'Garis timeline di tab Log Versi Audit Log kini menyambung rapi antar-rilis dan tidak lagi menembus lingkaran versi.',
      'Deteksi perubahan pada formulir editor artikel blog diselaraskan dengan standar React 19 agar status simpan selalu konsisten.',
    ],
  },
  {
    version: '1.7.3',
    date: '2026-10-27',
    title: 'Kolom Qty invoice tidak lagi terpotong',
    fixed: [
      'Angka Qty di item invoice kini selalu terlihat di layar laptop/desktop; sebelumnya kolomnya terlalu sempit saat sidebar terbuka sehingga angka terpotong.',
    ],
  },
  {
    version: '1.7.2',
    date: '2026-10-27',
    title: 'Tombol Tambah tag berfungsi dan pembersihan kode',
    fixed: [
      'Tombol "+ Tambah" di kolom Tag artikel blog dan poin CMS Private Trip kini bisa diklik untuk menambahkan isian (sebelumnya hanya hiasan).',
    ],
    improved: [
      'Komponen dan teks lama yang sudah tidak dipakai di situs dibersihkan.',
    ],
  },
  {
    version: '1.7.1',
    date: '2026-10-27',
    title: 'Tampilan komponen lebih seragam di admin dan situs',
    improved: [
      'Pemilih tanggal di form booking situs kini senada dengan pemilih bulan form Private Trip, dan tanggal yang sudah lewat tidak bisa dipilih.',
      'Animasi pesawat Agendain kini juga dipakai saat mengirim pesanan dan saat memuat filter Open Trip.',
      'Penyesuaian foto profil admin memakai jendela crop yang sama dengan unggahan logo.',
      'Tag artikel blog dan poin di CMS Private Trip tampil dengan gaya label yang seragam.',
    ],
  },
  {
    version: '1.7.0',
    date: '2026-10-27',
    title: 'Pemilih tanggal baru di panel admin',
    added: [
      'Pemilih tanggal berbahasa Indonesia (minggu dimulai Senin, tombol Hari ini & Hapus) di form Invoice, Itinerary, dan Paket Wisata, menggantikan kalender bawaan browser yang tampilannya berbeda-beda.',
    ],
    improved: [
      'Jatuh Tempo invoice tidak bisa dipilih sebelum Tanggal Invoice.',
    ],
  },
  {
    version: '1.6.3',
    date: '2026-10-26',
    title: 'Halaman tidak lagi bergeser saat dimuat di ponsel & pesan login lebih aman',
    fixed: [
      'Footer tidak lagi sempat muncul lalu terdorong ke bawah saat halaman dimuat, sehingga tampilan awal di ponsel lebih stabil.',
      'Saat server database bermasalah, halaman login kini menampilkan pesan singkat yang rapi, bukan detail error teknis server.',
    ],
  },
  {
    version: '1.6.2',
    date: '2026-10-26',
    title: 'Kriteria simbol password lebih ringkas',
    improved: [
      'Kriteria simbol di form password kini ringkas dalam satu baris dan menyebut bahwa titik juga boleh dipakai.',
    ],
  },
  {
    version: '1.6.1',
    date: '2026-10-26',
    title: 'Situs lebih cepat di ponsel dan perbaikan tambah user & ganti password',
    improved: [
      'Halaman situs tampil lebih cepat di ponsel: berkas tampilan yang harus diunduh sebelum halaman muncul berkurang hampir setengahnya.',
      'Deskripsi foto utama beranda yang dibaca Google kini tanpa tanda bintang.',
    ],
    fixed: [
      'Menambah user atau mengganti password tidak lagi gagal dengan "Validasi gagal" padahal semua kriteria sudah hijau; aturan di layar dan sistem kini sama (minimal 8 karakter, simbol apa pun termasuk titik).',
      'Bila password ditolak, pesan error kini menyebut alasannya.',
      'Daftar kriteria password tidak lagi muncul di halaman login.',
    ],
  },
  {
    version: '1.6.0',
    date: '2026-10-26',
    title: 'Beranda lebih mudah ditemukan & jujur, testimoni mode foto, dan isian admin lebih aman',
    added: [
      'Sakelar baru di CMS Beranda: section testimoni bisa tampil hanya berupa foto; nama dan kutipan review baru muncul setelah sakelar dinyalakan.',
      'Menekan F5 atau Ctrl+R saat ada isian admin yang belum disimpan kini memunculkan konfirmasi "Perubahan belum disimpan" lebih dulu.',
    ],
    improved: [
      'Judul dan deskripsi halaman di hasil Google kini menyebut travel Eropa & Italia dari Indonesia dengan tour leader orang Indonesia.',
      'Ringkasan situs untuk mesin pencari AI (llms.txt) diperbarui dan hanya memuat layanan yang benar.',
      'Logo Agendain yang dibaca Google kini versi biru agar terlihat jelas di latar putih.',
      'Label FAQ di beranda cukup diatur lewat satu kolom CMS dan boleh memakai emoji (mis. ❓ FAQ); tulisan "FAQ" tidak lagi muncul dua kali.',
      'Menu Destinasi digabung ke Paket Wisata (tombol Kelola Destinasi) sehingga sidebar admin lebih ringkas.',
      'Tab di seluruh panel admin kini seragam dengan gaya tab Audit Log.',
      'Gambar utama beranda dimuat lebih cepat di ponsel dan teks hero langsung tampil sejak awal.',
      'Tombol WhatsApp di beranda dan footer kini seragam, dengan efek hover yang konsisten.',
      'Teks layar memuat dibuat lebih ringkas dan santai.',
    ],
  },
  {
    version: '1.5.1',
    date: '2026-10-25',
    title: 'Optimasi SEO Teknis, Peta Situs Gambar & Feed RSS',
    added: [
      'Peta situs (sitemap.xml) kini menyertakan metadata gambar Google Image untuk seluruh rute paket dan artikel blog.',
      'Feed RSS publik resmi di /feed.xml untuk percepatan perayapan artikel baru oleh Google dan pembaca konten.',
      'Dukungan file ringkasan AI /llms.txt serta aturan perayapan ramah mesin telusur AI modern di robots.txt.',
      'Schema markup JSON-LD BreadcrumbList di seluruh halaman publik dan TouristTrip terstruktur pada detail paket.',
    ],
    improved: [
      'Pemberian dimensi presisi pada logo navbar dan footer untuk mencegah pergeseran tata letak (CLS).',
      'Peningkatan area sentuh tombol interaktif navbar dan footer sesuai standar aksesibilitas mesin telusur.',
    ],
    fixed: [
      'Eliminasi pergeseran tata letak (CLS 0.400) pada beranda akibat pembungkus streaming data.',
      'Pencegahan pengindeksan artikel tidak ditemukan dengan tag robot noindex otomatis.',
    ],
  },
  {
    version: '1.5.0',
    date: '2026-10-24',
    title: 'Kustomisasi penuh teks Beranda via CMS dan pengelolaan destinasi terintegrasi',
    added: [
      'Seluruh teks tombol CTA dan label di 7 bagian beranda (Hero, Destinasi, Testimonial, Accordion, Bukti Sosial, FAQ) kini dapat diedit langsung lewat CMS Admin.',
      'Dukungan penuh bilingual (Indonesia & English) untuk teks tombol, kutipan testimoni, dan ajakan di beranda.',
      'Pengelolaan destinasi terintegrasi langsung dalam modal di halaman Paket Wisata.',
    ],
    improved: [
      'CMS Beranda otomatis mengisi teks bawaan saat pertama kali dibuka sehingga form tidak kosong.',
      'Penyederhanaan struktur data destinasi sebagai label lokasi paket wisata.',
    ],
  },
  {
    version: '1.4.2',
    date: '2026-10-23',
    title: 'Sidebar admin lebih ringkas dan pengelolaan kategori blog',
    improved: [
      'Artikel Blog tersedia langsung di menu utama; pesanan, dokumen, halaman situs, dan pengaturan dikelompokkan lebih jelas.',
      'Kategori blog dapat dikelola dari daftar artikel dan ditambahkan dari editor artikel.',
      'Menu serta tombol aksi mengikuti hak akses pengguna.',
    ],
    fixed: [
      'Menu tetap bisa dibuka saat sidebar diciutkan; grup dapat dioperasikan dengan keyboard.',
      'Menu HP menutup setelah memilih halaman, dan tautan bagian tetap terbaca pada layar kecil.',
      'Pratinjau artikel draft dari daftar artikel kembali membuka pratinjau yang benar.',
      'Kegagalan memuat kategori menawarkan Coba lagi, dan kategori yang masih digunakan tidak dapat dihapus.',
    ],
  },
  {
    version: '1.4.1',
    date: '2026-10-23',
    title: 'Perlindungan akun admin, penyimpanan CMS, dan pemesanan',
    improved: [
      'Pengaturan internal website terlindungi dari pengunjung.',
      'Pengelola akun hanya dapat memberikan dan mengelola hak akses yang sesuai kewenangannya.',
      'Ganti password mencabut sesi login lama; setelah pembaruan ini admin perlu login ulang.',
    ],
    fixed: [
      'CMS Private Trip: kegagalan menyimpan tidak lagi menghapus paket yang sudah ada.',
      'Pemesanan ditolak bila paket belum terbit, jadwal sudah lewat atau berbeda, maupun kursi tidak mencukupi.',
      'Status Lunas dapat disimpan dan memeriksa ketersediaan kursi.',
      'Paket draft hanya dapat dilihat oleh admin yang memiliki izin paket.',
    ],
  },
  {
    version: '1.4.0',
    date: '2026-10-15',
    title: 'Blog per halaman & jumlah dibaca, form Request Private Trip baru',
    added: [
      'Blog: daftar artikel kini dibagi per halaman (9 artikel per halaman) dengan nomor halaman; kategori, pencarian, dan halaman tersimpan di alamat sehingga bisa dibagikan.',
      'Blog: artikel menampilkan "kali dibaca" setelah dibaca minimal 50 kali; Admin → Blog punya kolom Dibaca yang bisa diurutkan untuk melihat artikel terpopuler.',
      'Artikel blog: garis progres baca tipis di atas layar.',
      'Form Request Private Trip tampil baru: panel biru berisi poin keunggulan, pilihan budget sekali klik, dan pemilih bulan yang serasi dengan desain website.',
      'CMS Private Trip: teks form Request Private Trip (judul, sub-judul, poin keunggulan yang bisa ditambah/dihapus, ajakan WhatsApp) kini bisa diedit, serta pengaturan font untuk judul & sub-judul Cara Booking.',
      'Kolom angka di admin dan form booking memakai tombol − / + yang lebih mudah ditekan.',
    ],
    improved: [
      'Pencarian blog mencocokkan setiap kata tanpa peduli urutan dan ikut mencari judul berbahasa Inggris.',
      'Artikel besar di atas daftar Blog kini berlabel "Artikel Terbaru" (sebelumnya "Artikel Utama"), sesuai isinya: artikel yang paling baru terbit.',
      'Paket Private Trip tampil rapi di tengah saat hanya ada 2 paket.',
      'CMS Private Trip lebih ringkas: teks, ketebalan, dan ukuran font dalam satu baris; daftar keunggulan & langkah tampil 2 per baris.',
      'Isi halaman tetap terlihat walau animasi belum berjalan, dan konten di layar pertama langsung tampil tanpa menunggu animasi.',
      'Di HP, deretan kategori blog memberi tanda bahwa masih bisa digeser.',
      'Halaman lebih ringan dan lebih ramah mesin pencari: isi halaman tidak lagi termuat dua kali.',
      'Pembaruan keamanan sistem website.',
    ],
    fixed: [
      'CMS Private Trip: poin fitur paket kini bisa diketik normal — spasi dan Enter tidak lagi hilang.',
      'Admin → Blog kini menampilkan semua artikel (sebelumnya maksimal 50).',
      'Tautan kategori di halaman artikel kini membuka daftar artikel kategori tersebut.',
      'Halaman artikel blog: label kategori, tombol Bagikan, teks info, dan garis pemisah kini tampil dengan warna brand (sebelumnya polos/hitam).',
      'PDF itinerary & invoice kini menampilkan logo perusahaan (rata kiri seperti di halaman web), tanda tangan, dan gambar aktivitas — sebelumnya hilang bila gambarnya berformat WebP.',
    ],
  },
  {
    version: '1.3.0',
    date: '2026-10-12',
    title: 'Gambar Private Trip dari CMS, halaman error memakai logo situs',
    added: [
      'CMS Private Trip: gambar di samping daftar keunggulan ("Mengapa Memilih Kami") kini bisa diganti.',
      'Halaman login admin: tautan "Kembali ke website".',
    ],
    improved: [
      'Halaman "sedang istirahat" saat website diperbarui kini memakai logo dan favicon yang terpasang di Pengaturan.',
      'Label gambar CMS Beranda lebih jelas: gambar samping Accordion dibedakan dari gambar latar Bukti Sosial (yang tampil buram).',
      'Bila logo di Pengaturan belum diisi, website memakai logo resmi Agendain (versi putih atau biru sesuai latar).',
    ],
    fixed: [
      'Menu dan footer tidak lagi sempat menampilkan kode teks seperti "nav.home" sebelum halaman selesai dimuat.',
      'Logo di halaman login admin kini terlihat di HP.',
      'Favicon pada tab PDF invoice/itinerary kembali tampil.',
    ],
  },
  {
    version: '1.2.1',
    date: '2026-10-10',
    title: 'Halaman error yang rapi saat website gagal dimuat',
    improved: [
      'Saat website sedang diperbarui atau mengalami gangguan, pengunjung kini melihat halaman bermerek Agendain dengan tombol Muat ulang dan Beranda, serta otomatis mencoba lagi, bukan tulisan polos "Internal Server Error".',
    ],
  },
  {
    version: '1.2.0',
    date: '2026-10-10',
    title: 'Statistik Open Trip bisa diatur dari CMS',
    added: [
      'CMS Open Trip: kartu Statistik untuk mengatur angka, akhiran (+, K+, %), dan label Indonesia/Inggris keempat statistik di bawah hero, lengkap dengan pratinjau.',
    ],
    improved: [
      'Kolom angka Statistik memakai tombol − / + yang lebih jelas, menggantikan panah kecil bawaan browser.',
    ],
    fixed: [
      'Judul hero Beranda kembali tampil 2 baris di layar lebar (sebelumnya terpecah 3 baris).',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-10-09',
    title: 'Ukuran judul seragam, kontrol font lebih lengkap, dan CMS Footer standar',
    added: [
      'Halaman Tentang Kami: artikel blog tampil 2 per halaman dengan tombol nomor halaman.',
      'CMS Beranda: ketebalan & ukuran teks pertanyaan dan jawaban FAQ, serta judul dan isi daftar "Sudut Pandang", bisa diatur.',
      'Tombol "Lihat Website" di dashboard membuka halaman yang sedang diedit (mis. CMS Tentang Kami → /tentang, edit paket → halaman paketnya).',
      'Pilihan Font Size di CMS diberi label peran: Hero, Judul Section, Judul Kartu, Lead, Body, Caption.',
    ],
    improved: [
      'Ukuran judul seragam di semua halaman: semua judul hero sama besar, begitu juga semua judul section.',
      'CMS Footer mengikuti standar CMS lain: tiap teks punya Font Weight & Font Size, live preview tagline, dan kartu disusun sesuai urutan footer.',
      'Tagline footer memakai format *bintang* untuk kata kuning, sama dengan halaman CMS lain.',
      'Teks di dashboard admin dirapikan ke Bahasa Indonesia (Roles, Desain, editor artikel, dan lainnya) tanpa emoji dan istilah teknis yang bocor.',
    ],
    fixed: [
      'Tombol "Konsultasi Trip" di halaman Tentang Kami tidak lagi membuka halaman yang tidak ada; kini menuju Private Trip.',
      'Tombol di bawah daftar "Sudut Pandang" berlabel sesuai tujuannya: "Lihat Semua Open Trip".',
      'Statistik Open Trip terbaca "Tahun Pengalaman", dan beberapa teks salah ketik atau kurang tepat di website diperbaiki.',
      'Field "Opsi Penjemputan" yang sudah tidak dipakai dihapus dari Pengaturan Sistem.',
    ],
  },
  {
    version: '1.0.1',
    date: '2026-10-02',
    title: 'Tampilan rapi saat belum ada open trip yang dibuka',
    fixed: [
      'Halaman Open Trip menampilkan "Belum ada open trip yang dibuka saat ini" bila memang belum ada paket terbit; pesan "ubah filter" hanya muncul saat filter destinasi/durasi dipakai.',
      'Section Destinasi Favorit di beranda disembunyikan otomatis selama belum ada paket terbit, dan muncul lagi begitu paket diterbitkan.',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-10-02',
    title: 'Tampilan baru open trip, footer & privacy policy, plus log versi',
    added: [
      'Log Versi di halaman Audit Log, dan versi web saat ini tampil di sidebar admin.',
      'Semua menu Pengaturan masuk Roles & Permissions: Audit Log, Roles & Permissions, dan Akun & Profil kini punya izin sendiri (role lama otomatis tetap punya akses yang sama).',
      'Footer baru: logo & sosial media di atas, kolom brand dengan tombol WhatsApp, kontak ber-ikon; semua teksnya diatur dari CMS → Footer.',
      'Halaman Privacy Policy dengan daftar isi yang mengikuti posisi baca dan nomor bagian otomatis dari konten CMS.',
      'Filter open trip menampilkan jumlah hasil, tombol reset, dan animasi saat hasil berganti.',
      'Kontrol Font Size di CMS bergaya Figma: ketik angka atau pilih dari daftar, tombol ↑/↓ untuk menaikkan/menurunkan.',
    ],
    improved: [
      'Kartu open trip baru yang sama di beranda dan halaman Open Trip: label, durasi, tanggal berangkat, sisa kursi, dan harga lengkap per pax.',
      'Section "Cara Booking Private Trip" kini berupa alur 4 langkah bernomor dengan ikon brand.',
      'Section "Pilih Destinasi Open Trip" dirapikan: judul & subjudul sejajar, dropdown filter membulat ber-ikon.',
      'Section "Destinasi Favorit" di beranda ditata ulang; tombol "Lihat Semua Open Trip" bisa diatur dari CMS.',
      'Kartu testimoni kuning memakai teks navy agar mudah dibaca.',
    ],
    fixed: [
      'Paket contoh (dummy) tidak lagi muncul saat semua paket berstatus Draft atau filter tidak menemukan hasil.',
      'Teks testimoni tidak lagi sempat berwarna putih saat slider digeser.',
      'Nomor WhatsApp tidak lagi memakai nomor contoh bila belum diatur di Pengaturan.',
    ],
  },
  {
    version: '0.8.0',
    date: '2026-09-25',
    title: 'Polesan tampilan beranda, blog & CMS',
    added: [
      'Modal bagikan artikel blog (WhatsApp, Telegram, Facebook, X, LinkedIn, Email, salin link).',
      'Kontrol Font Size di samping Font Weight untuk semua teks CMS.',
      'Web app manifest: situs bisa dipasang ke layar utama HP.',
    ],
    improved: [
      'Section "Kenapa Agendain" dirombak jadi layout bento dengan font Inter Display & Gasoek One.',
      'Animasi loading pesawat lebih mulus; angka statistik tidak lagi sempat tampil 0.',
      'Kartu paket memakai palet navy + gold.',
    ],
  },
  {
    version: '0.7.0',
    date: '2026-09-17',
    title: 'SEO & performa',
    added: [
      'Sitemap, robots.txt, dan canonical per halaman untuk Google Search Console.',
      'Kartu pratinjau saat link dibagikan (WhatsApp/sosial media) memakai foto & judul halaman.',
      'Data terstruktur (JSON-LD) untuk agen perjalanan, artikel blog, dan paket open trip.',
    ],
    improved: [
      'Skor PageSpeed naik: hero mobile tampil lebih cepat dan Best Practices 100.',
    ],
  },
  {
    version: '0.6.0',
    date: '2026-09-14',
    title: 'Form lebih aman & CTA WhatsApp kontekstual',
    added: [
      'Peringatan perubahan belum disimpan di semua form editor admin.',
      'Crop foto profil admin.',
      'Pesan WhatsApp otomatis menyesuaikan tombol/halaman yang diklik.',
      'Kurs EUR invoice bisa diisi manual.',
    ],
    improved: [
      'Tampilan beranda dirapikan untuk tablet & HP.',
      'Sidebar & footer: grup Dokumen tertutup secara default, tautan Threads.',
    ],
  },
  {
    version: '0.5.0',
    date: '2026-09-11',
    title: 'Invoice disempurnakan & fitur Itinerary',
    added: [
      'Fitur Itinerary untuk dokumen perjalanan pelanggan.',
      'Status invoice bisa diubah langsung dari daftar.',
    ],
    improved: [
      'Input harga invoice dengan format ribuan; tampilan cetak & PDF invoice dirapikan.',
      'Kontak di kop invoice bisa diklik.',
    ],
  },
  {
    version: '0.4.0',
    date: '2026-08-30',
    title: 'Detail open trip baru & invoice',
    added: [
      'Halaman detail open trip baru: tanggal keberangkatan, sisa kursi, harga EUR dengan kurs live.',
      'Fitur Invoice untuk tagihan pelanggan.',
    ],
    improved: [
      'Semua gambar hero tampil tajam di semua ukuran layar.',
      'Dialog konfirmasi kustom menggantikan pop-up bawaan browser.',
      'Kartu reservasi open trip kembali menempel (sticky) saat digulir.',
    ],
  },
  {
    version: '0.3.0',
    date: '2026-08-24',
    title: 'Editor konten yang lebih lengkap',
    improved: [
      'Editor rich text CMS: semua tool berfungsi di halaman depan dan gambar bisa disisipkan.',
    ],
  },
  {
    version: '0.2.0',
    date: '2026-08-19',
    title: 'Blog & audit keamanan',
    added: [
      'Blog dengan CMS (editor Tiptap, kategori, dwibahasa).',
      'Audit log: jejak login, perubahan user, role, dan profil.',
      'CMS untuk "Mengapa Memilih Kami" dan "Cara Booking" Private Trip.',
    ],
    improved: [
      'Animasi hitung pada angka statistik.',
      'Pilihan emoji instan untuk badge/chips di CMS.',
    ],
  },
  {
    version: '0.1.0',
    date: '2026-07-26',
    title: 'Fondasi situs Agendain',
    added: [
      'Situs publik: beranda, open trip, private trip, dan tentang kami, terhubung penuh ke CMS.',
      'Dashboard admin dengan peran & hak akses (RBAC).',
    ],
  },
]

export const CURRENT_RELEASE = CHANGELOG[0]
export const APP_VERSION = CURRENT_RELEASE.version
