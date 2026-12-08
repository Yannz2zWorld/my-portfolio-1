/**
 * Semua isi website ada di file ini. Ubah teks, proyek, keahlian, dan kontak di sini;
 * komponen akan menyesuaikan sendiri. Jangan isi angka, klien, atau pencapaian yang tidak nyata.
 */

export type VisualKind = 'bot' | 'editor' | 'kinetic' | 'signature' | 'cinematic' | 'portfolio'

export interface Project {
  id: string
  title: string
  category: string
  year?: string
  summary: string
  description: string
  stack: string[]
  details: { label: string; value: string }[]
  highlights: string[]
  /** 'wide' untuk visual 16:10, 'tall' untuk frame vertikal 9:16 */
  format: 'wide' | 'tall'
  visual: VisualKind
  /** opsional: path gambar sungguhan di /public, menggantikan ilustrasi */
  image?: string
  /** opsional: tautan eksternal (demo, repo, video). Tombol hanya muncul bila diisi. */
  url?: string
}

export interface ContactLink {
  label: string
  value: string
  href: string
}

export const site = {
  name: 'YannAjah',
  shortName: 'Yann',
  monogram: 'YA',
  role: 'Pembuat bot & motion editor',
  locale: 'id-ID',
  description:
    'Portfolio YannAjah: bot WhatsApp Roxy AI, video lirik gaya editor kode, kinetic typography, identitas watermark animasi, dan adegan 3D yang ditulis dengan kode.',
  hero: {
    greeting: 'Halo, saya Yann.',
    lead: 'Saya membangun bot WhatsApp yang bekerja di belakang layar, dan video yang bergerak tepat di ketukan.',
    primaryCta: { label: 'Lihat karya', target: 'karya' },
    secondaryCta: { label: 'Mainkan playground', target: 'playground' },
  },
  about: {
    statement: 'Satu tangan menulis kode. Tangan lain menyusun gerak. Hasilnya bot yang bekerja diam-diam dan video yang memukul tepat di ketukan.',
    paragraphs: [
      'Proyek terbesar saya adalah Roxy AI, bot WhatsApp yang terus saya kembangkan: sistem sewa grup, penjaga grup dari spam dan link judi, sampai game survival di dalam chat.',
      'Di sisi lain saya mengarahkan video: lirik yang muncul seperti diketik di editor kode, tipografi kinetik yang mengikuti beat, dan tanda tangan animasi YannAjah yang jadi identitas di setiap video.',
      'Ruangan di atas dibangun dengan kode: dinding putih, jendela, tirai, malam di tepi hutan, sampai cara dia berkedip dan rambutnya tertiup angin. Model karakternya dari kreator lain: saya ganti bajunya jadi putih dengan rok abu, lalu pasangi kerangka supaya bisa bergerak. Pohon pinus dan rumah-rumahnya saya modelkan di Blender lewat skrip.',
    ],
    facts: [
      { label: 'Fokus', value: 'Bot WhatsApp, video lirik, motion identity' },
      { label: 'Sedang dikerjakan', value: 'Portfolio ini' },
      { label: 'Tanda tangan', value: 'YannAjah' },
    ],
  },
  projects: [
    {
      id: 'roxy-ai',
      title: 'Roxy AI',
      category: 'Bot WhatsApp',
      summary: 'Bot grup WhatsApp dengan sistem sewa, penjaga grup, dan game di dalam chat.',
      description:
        'Roxy AI adalah bot WhatsApp berbasis Baileys yang terus saya upgrade. Saat sistem sewa aktif, bot hanya melayani grup yang disewa dan menolak grup lain dengan pesan yang jelas. Lapisan guard menghapus spam media, link phishing dan judi, serta akun yang menautkan perangkat bot.',
      stack: ['Node.js', 'Baileys', 'Canvas'],
      details: [
        { label: 'Platform', value: 'WhatsApp (grup & pribadi)' },
        { label: 'Arsitektur', value: 'Case command + folder plugin' },
        { label: 'Mode', value: 'Sewa on / off, mute global' },
      ],
      highlights: [
        'Sistem sewa: grup yang belum disewa langsung dibalas "Grup belum disewa, harap hubungi owner!"',
        'Guard: antispam media dan pesan beruntun, antiphishing termasuk link judi, antibot perangkat tertaut',
        'Game plugin stickman survival zombie: mode easy sampai extreme, toko koin, boss akhir, simpan progres',
        'AFK bergambar canvas bergaya kartun yang mendukung emoji',
        'Banner startup ASCII "YANN AI" di terminal, serta perintah setprefix',
      ],
      format: 'wide',
      visual: 'bot',
    },
    {
      id: 'breathe',
      title: 'Breathe',
      category: 'Video lirik · gaya editor kode',
      summary: 'Lirik lagu yang muncul baris demi baris seperti sedang diketik di editor kode.',
      description:
        'Video lirik vertikal untuk TikTok dan Reels. Setiap baris lirik diketik pelan sesuai waktu vokal di dalam file lirikgw.py, dengan header judul lagu dan nama pembuat. Versi pertama bernuansa pastel, versi berikutnya dirancang ulang dengan palet baru.',
      stack: ['Lyric video', 'Typing animation'],
      details: [
        { label: 'Format', value: '9:16 · 1080×1920 · 30 fps' },
        { label: 'Output', value: 'MP4 H.264 + AAC' },
        { label: 'Signature', value: 'AkuYannAjah' },
      ],
      highlights: [
        'Lirik tidak diubah, muncul bertahap mengikuti vokal',
        'Header file: "Song Title: Breathe" dan "Created By: YannSiapaSih?"',
        'Dua arah gaya: editor 3D pastel lalu versi orisinal dengan warna baru',
      ],
      format: 'tall',
      visual: 'editor',
    },
    {
      id: 'typography',
      title: 'YannAjah Typography',
      category: 'Kinetic typography',
      summary: 'Tipografi lirik yang memukul tepat di beat, dalam versi vertikal dan landscape.',
      description:
        'Video tipografi dari klip sumber sekitar 33 detik. Arahannya jelas: stabil, halus, terasa diedit manusia, tanpa glow AI. Watermark YannAjah dibuat menyatu dengan konsep, bukan tempelan.',
      stack: ['Kinetic type', 'Beat sync'],
      details: [
        { label: 'Format', value: '9:16 dan 16:9' },
        { label: 'Durasi sumber', value: '± 33 detik' },
        { label: 'Watermark', value: 'Tengah bawah, ikut beranimasi' },
      ],
      highlights: [
        'Setiap hit gerak disesuaikan dengan beat musik',
        'Clip boleh brutal tapi tidak boleh terlihat dibuat AI',
        'Versi landscape menyusul versi vertikal',
      ],
      format: 'tall',
      visual: 'kinetic',
    },
    {
      id: 'signature',
      title: 'Tanda tangan YannAjah',
      category: 'Motion identity',
      summary: 'Watermark animasi transparan yang bisa ditempel di video mana pun.',
      description:
        'Proyek identitas mandiri: nama YannAjah harus selalu terbaca persis, tetap rapi di ukuran kecil, dan bergerak halus. Versi kedua memakai Crimson Text SemiBold Italic dengan goresan swash dan titik.',
      stack: ['Typography', 'Alpha video'],
      details: [
        { label: 'Output', value: 'MOV alpha, WebM alpha' },
        { label: 'Preview', value: 'MP4 dan GIF' },
        { label: 'Varian', value: 'Putih dan gelap' },
      ],
      highlights: [
        'Transparansi diverifikasi, siap di-overlay',
        'Menghindari glow berlebihan, neon, dan distorsi huruf',
        'Jadi identitas visual tetap untuk video berikutnya',
      ],
      format: 'wide',
      visual: 'signature',
    },
    {
      id: 'claude-duo',
      title: 'Claude AI × Claude Code',
      category: 'Video musik sinematik',
      summary: 'Karakter bertopeng glitch dengan dua tangan terbuka: satu untuk Claude AI, satu untuk Claude Code.',
      description:
        'Video musik vertikal yang benar-benar dirender, bukan slideshow foto yang di-zoom. Dikerjakan melalui dua belas fase, dari inspeksi aset dan analisis audio sampai color grading dan QC.',
      stack: ['Editing', 'Compositing', 'Color'],
      details: [
        { label: 'Format', value: '9:16 · 1080×1920 · 30 fps' },
        { label: 'Durasi', value: '± 24,5 detik' },
        { label: 'Karakter', value: 'Topeng glitch hitam, kemeja dan dasi hitam' },
      ],
      highlights: [
        'Tangan kiri: Claude AI. Tangan kanan: Claude Code',
        'Storyboard, motion design, dan render pratinjau sebelum render akhir',
      ],
      format: 'tall',
      visual: 'cinematic',
    },
    {
      id: 'portfolio',
      title: 'Portfolio ini',
      category: '3D & web',
      summary: 'Rumah putih di tepi hutan, jendela terbuka di malam hari, dan seseorang yang menunggu di luarnya.',
      description:
        'Halaman pembuka adalah ruangan yang dibangun dengan Three.js. Karakternya dipasangi kerangka tulang lewat skrip Blender, lalu digerakkan langsung di browser: tangan bertumpu di ambang jendela dengan IK, berkedip, bernapas, bergeser, sesekali mengetuk ambang atau melambai. Angin dari kanan menggerakkan rambut dan tirai ke kiri.',
      stack: ['Three.js', 'Blender', 'React', 'TypeScript'],
      details: [
        { label: 'Gerak', value: 'Pegas dan noise, tanpa klip animasi' },
        { label: 'Tangan', value: 'Inverse kinematics dua tulang' },
        { label: 'Angin', value: 'Shader verteks pada rambut dan tirai' },
      ],
      highlights: [
        'Pinus, rumah, lampu jalan, dan pagar dimodelkan di Blender lewat skrip, lengkap dengan tekstur buatan sendiri',
        'Kedipan dibuat dari nol: bulu mata turun lewat shape key, iris tertutup warna kulit di shader',
        'Tiap beberapa detik dia memilih gerak baru, jadi tidak ada dua menit yang sama',
      ],
      format: 'wide',
      visual: 'portfolio',
      image: './room-cover.jpg',
    },
  ] as Project[],
  contact: {
    statement: 'Punya lagu, bot, atau ide yang perlu digerakkan?',
    note: 'Cari YannAjah di platform tempat kamu menemukan videonya, atau salin namanya di bawah.',
    /**
     * Isi tautanmu di sini. Hanya tautan dengan href yang tampil.
     * Contoh:
     * { label: 'TikTok', value: '@namakamu', href: 'https://www.tiktok.com/@namakamu' },
     * { label: 'Email', value: 'kamu@email.com', href: 'mailto:kamu@email.com' },
     */
    links: [] as ContactLink[],
  },
}

export const sections = [
  { id: 'karya', label: 'Karya' },
  { id: 'tentang', label: 'Tentang' },
  { id: 'kontak', label: 'Kontak' },
] as const

