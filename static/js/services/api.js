/**
 * GlamBooking - Mock API Service Layer (Client-Side)
 * ============================================================================
 * Seluruh pengambilan dan perubahan data klien terpusat di modul ini.
 * Menggunakan jeda buatan, data awal (seed), dan localStorage agar state demo
 * tetap tersimpan saat halaman dimuat ulang (refresh).
 *
 * Saat backend FastAPI + MongoDB siap:
 * - Ganti implementasi internal tiap fungsi di bawah dengan fetch(`${API_BASE_URL}...`)
 *   sesuai komentar endpoint REST yang tertera di atas setiap fungsi.
 */

import {
  GLAM_CONFIG,
  ORDER_STATUS,
  PAYMENT_STATUS,
  REFUND_STATUS,
  PROOF_REVIEW_STATUS,
} from '../glambooking.config.js';
import {
  calculateCancellationBreakdown,
  daysUntilDate,
  formatDateID,
  minutesToTime,
  normalizeWhatsApp,
  timeToMinutes,
} from '../utils/format.js';

/**
 * URL dasar API dibaca dari satu variabel environment (GLAMBOOKING_API_BASE_URL)
 * yang disuntikkan ke <meta name="api-base-url"> oleh server Flask.
 */
export const API_BASE_URL =
  (typeof document !== 'undefined' &&
    document.querySelector('meta[name="api-base-url"]')?.getAttribute('content')) ||
  '/api';

const STORAGE_KEY = 'glambooking_client_mock_db_v1';
const MOCK_DELAY_MS = 220;

const delay = (ms = MOCK_DELAY_MS) => new Promise((resolve) => setTimeout(resolve, ms));

function getStorage() {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function toISODateLocal(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(baseDate, days) {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

function addHoursISO(baseDate, hours) {
  return new Date(baseDate.getTime() + hours * 3600 * 1000).toISOString();
}

/**
 * Buat gambar SVG data-URI sederhana untuk mockup bukti transfer / bukti refund
 */
function createMockReceiptDataUrl(title, amountText, subtitle) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="320" viewBox="0 0 520 320">
    <rect width="520" height="320" rx="16" fill="#FFF7F8" stroke="#FFB3BC" stroke-width="2"/>
    <rect x="24" y="24" width="472" height="54" rx="10" fill="#4A1E2B"/>
    <text x="44" y="57" fill="#FFFFFF" font-family="sans-serif" font-size="18" font-weight="bold">${title}</text>
    <text x="44" y="118" fill="#57454A" font-family="sans-serif" font-size="14">Nominal Transfer:</text>
    <text x="44" y="152" fill="#4A1E2B" font-family="sans-serif" font-size="28" font-weight="bold">${amountText}</text>
    <text x="44" y="196" fill="#8E7A80" font-family="sans-serif" font-size="13">${subtitle}</text>
    <rect x="44" y="232" width="160" height="34" rx="17" fill="#E8F5E9" stroke="#A5D6A7"/>
    <text x="124" y="254" fill="#2E7D32" font-family="sans-serif" font-size="13" font-weight="bold" text-anchor="middle">BERHASIL (MOCK)</text>
    <text x="44" y="294" fill="#8E7A80" font-family="sans-serif" font-size="11">Dokumen simulasi untuk keperluan pratinjau UI GlamBooking</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// ============================================================================
// DATA AWAL (SEED): PORTOFOLIO, PAKET, ADD-ON, JADWAL, DAN 9 PESANAN DEMO
// ============================================================================

const SEED_PORTFOLIO = [
  {
    id: 'pf-1',
    title: 'Classic Royal Sunda Bride',
    category: 'Bridal',
    description: 'Complexion satin tahan 14 jam dengan detail mata soft bronze dan lipstik rosewood elegan.',
    imageUrl: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80',
    fallbackColor: '#F5D3DA',
    durationTag: '3 jam',
    featured: true,
  },
  {
    id: 'pf-2',
    title: 'Modern International Bridal Glow',
    category: 'Bridal',
    description: 'Tampilan dewy clean-girl bridal dengan bulu mata natural berlayer untuk resepsi outdoor.',
    imageUrl: 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=800&q=80',
    fallbackColor: '#F8D9DF',
    durationTag: '3 jam',
    featured: false,
  },
  {
    id: 'pf-3',
    title: 'Fresh Graduation Peach Glam',
    category: 'Wisuda',
    description: 'Riasan cerah anti-oksidasi untuk acara wisuda pagi hingga sesi foto sore bersama keluarga.',
    imageUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80',
    fallbackColor: '#FAD7DE',
    durationTag: '1 jam 30 menit',
    featured: false,
  },
  {
    id: 'pf-4',
    title: 'Soft Mauve Hijab Graduation',
    category: 'Wisuda',
    description: 'Kombinasi blush mauve lembut, shimmer kelopak mata tipis, dan hijab styling rapi.',
    imageUrl: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=800&q=80',
    fallbackColor: '#FDE2E7',
    durationTag: '1 jam 30 menit',
    featured: false,
  },
  {
    id: 'pf-5',
    title: 'Romantic Rose Gold Engagement',
    category: 'Engagement',
    description: 'Harmoni warna rose gold dan bibir nude glossy yang manis untuk momen lamaran intim.',
    imageUrl: 'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=900&q=80',
    fallbackColor: '#F8CBD5',
    durationTag: '2 jam',
    featured: true,
  },
  {
    id: 'pf-6',
    title: 'Intimate Sangjit Velvet Look',
    category: 'Engagement',
    description: 'Winged liner tegas berpadu kulit halus matte-velvet untuk acara lamaran dan sangjit.',
    imageUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=800&q=80',
    fallbackColor: '#F5CAD3',
    durationTag: '2 jam',
    featured: false,
  },
  {
    id: 'pf-7',
    title: 'Gala Dinner & Bridesmaid Glam',
    category: 'Event',
    description: 'Riasan pesta malam berdimensi lembut yang tetap ringan dan nyaman dipakai berjam-jam.',
    imageUrl: 'https://images.unsplash.com/photo-1596704017254-9b121068fb31?auto=format&fit=crop&w=800&q=80',
    fallbackColor: '#FBD8DF',
    durationTag: '1 jam',
    featured: false,
  },
  {
    id: 'pf-8',
    title: 'High-Fashion Studio Editorial',
    category: 'Photoshoot',
    description: 'Kontur tajam, kilau tulang pipi, dan tekstur kulit high-definition di bawah lampu studio.',
    imageUrl: 'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?auto=format&fit=crop&w=800&q=80',
    fallbackColor: '#F3BAC5',
    durationTag: '2 jam',
    featured: false,
  },
];

// CONTOH HARGA & DURASI - GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
const SEED_PACKAGES = [
  {
    id: 'pkg-wisuda',
    name: 'Makeup Wisuda',
    tagline: 'Riasan segar, awet, dan foto-siap untuk momen kelulusan.',
    description: 'Termasuk complexion tahan 12+ jam, pilihan hairdo atau hijab styling rapi, serta bulu mata natural.',
    durationMinutes: 90,
    price: 550000,
    featured: false,
    features: [
      'Flawless HD Makeup tahan 12+ jam',
      'Hairdo modern atau Hijab Styling elegan',
      'Pemasangan bulu mata 2-layer natural',
      'Mini touch-up kit (lipstick sample & puff)',
    ],
  },
  {
    id: 'pkg-pengantin',
    name: 'Makeup Pengantin',
    tagline: 'Signature Luxury Bridal Look untuk ratu sehari di pelaminan.',
    description: 'Paket lengkap akad atau resepsi dengan skin prep intensif, pemasangan siger/paes/veil, dan bulu mata 3D.',
    durationMinutes: 180,
    price: 2500000,
    featured: true,
    badge: 'Paling Populer',
    features: [
      'Exclusive Luxury Flawless Waterproof Makeup',
      'Pemasangan Siger Sunda / Paes / Veil Modern',
      'Softlens premium & 3D Mink Lashes custom',
      'Konsultasi look & skin prep sebelum hari-H',
    ],
  },
  {
    id: 'pkg-engagement',
    name: 'Makeup Engagement & Lamaran',
    tagline: 'Riasan romantis dan lembut yang memikat di depan kamera.',
    description: 'Dirancang khusus untuk acara lamaran, tunangan, atau sangjit dengan tone warna hangat dan tahan lama.',
    durationMinutes: 120,
    price: 850000,
    featured: false,
    features: [
      'Soft Glam Radiant Skin Finish',
      'Hairdo atau Hijab Styling khusus lamaran',
      'Bulu mata premium nyaman & ringan',
      'Termasuk setting spray anti-transfer',
    ],
  },
  {
    id: 'pkg-express',
    name: 'Express Event & Photoshoot',
    tagline: 'Riasan cepat, rapi, dan berseri untuk pesta maupun sesi foto.',
    description: 'Solusi praktis untuk bridesmaid, pesta malam, maternity shoot, atau konten studio.',
    durationMinutes: 60,
    price: 400000,
    featured: false,
    features: [
      'Quick Glam Makeup efisien (60 menit)',
      'Radiant natural glow finish',
      'Simple hair blow atau hijab rapi',
      'Ideal untuk event, pesta, & photoshoot',
    ],
  },
];

// CONTOH ADD-ON - GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
const SEED_ADDONS = [
  {
    id: 'addon-hairdo-extra',
    name: 'Hairdo / Hijab Do Tambahan (1 Orang)',
    description: 'Penataan rambut atau hijab rapi untuk anggota keluarga atau pendamping.',
    durationMinutes: 30,
    price: 150000,
  },
  {
    id: 'addon-retouch',
    name: 'Standby Retouch (2 Jam)',
    description: 'MUA standby untuk touch-up riasan dan ganti look di lokasi acara.',
    durationMinutes: 120,
    price: 450000,
  },
  {
    id: 'addon-pendamping',
    name: 'Makeup Pendamping (Ibu / Bridesmaid)',
    description: 'Layanan rias tambahan untuk 1 orang ibu atau bridesmaid di jadwal yang sama.',
    durationMinutes: 60,
    price: 350000,
  },
  {
    id: 'addon-softlens',
    name: 'Softlens Premium (Normal/Minus)',
    description: 'Softlens nyaman kadar air tinggi sesuai ukuran mata klien.',
    durationMinutes: 0,
    price: 100000,
  },
];

function createSeedState() {
  const now = new Date();
  const dPlus3 = toISODateLocal(addDays(now, 3));
  const dPlus5 = toISODateLocal(addDays(now, 5));
  const dPlus8 = toISODateLocal(addDays(now, 8));
  const dPlus10 = toISODateLocal(addDays(now, 10));
  const dPlus12 = toISODateLocal(addDays(now, 12));
  const dPlus14 = toISODateLocal(addDays(now, 14));
  const dPlus15 = toISODateLocal(addDays(now, 15));
  const dPlus16 = toISODateLocal(addDays(now, 16));
  const dPlus18 = toISODateLocal(addDays(now, 18));
  const dPlus21 = toISODateLocal(addDays(now, 21));
  const dMinus5 = toISODateLocal(addDays(now, -5));
  const dMinus2 = toISODateLocal(addDays(now, -2));

  // Tanggal diblokir/penuh seharian (merah di kalender)
  const blockedDates = [
    { date: toISODateLocal(addDays(now, 4)), status: 'booked', reason: 'Jadwal Pengantin Full Day' },
    { date: toISODateLocal(addDays(now, 9)), status: 'closed', reason: 'Studio Libur / Maintenance' },
    { date: toISODateLocal(addDays(now, 19)), status: 'booked', reason: 'Jadwal Event Luar Kota' },
  ];

  const makeOrder = (overrides) => {
    const dpBase = Math.round((overrides.totalPrice * GLAM_CONFIG.dpPercentage) / 100);
    const uniqueCode = overrides.uniqueCode ?? 137;
    const dpWithUnique = dpBase + uniqueCode;
    return {
      id: overrides.id,
      token: overrides.token,
      orderCode: overrides.orderCode,
      packageId: overrides.packageId,
      packageName: overrides.packageName,
      addons: overrides.addons || [],
      totalDurationMinutes: overrides.totalDurationMinutes,
      eventDate: overrides.eventDate,
      startTime: overrides.startTime,
      endTime: overrides.endTime,
      customerName: overrides.customerName,
      customerEmail: overrides.customerEmail,
      customerPhone: normalizeWhatsApp(overrides.customerPhone),
      eventLocation: overrides.eventLocation,
      notes: overrides.notes || '',
      packagePrice: overrides.packagePrice,
      addonsPrice: overrides.addonsPrice || 0,
      totalPrice: overrides.totalPrice,
      dpBaseAmount: dpBase,
      uniqueCode,
      dpAmount: dpWithUnique,
      remainingAmount: Math.max(0, overrides.totalPrice - dpBase),
      orderStatus: overrides.orderStatus,
      paymentStatus: overrides.paymentStatus,
      paymentStage: overrides.paymentStage || 'DP',
      dpVerified: overrides.dpVerified ?? false,
      refundStatus: overrides.refundStatus || REFUND_STATUS.TIDAK_ADA,
      createdAt: overrides.createdAt || addHoursISO(now, -6),
      dpDeadlineAt: overrides.dpDeadlineAt || addHoursISO(now, 18),
      dpProof: overrides.dpProof || null,
      dpProofStatus: overrides.dpProofStatus || PROOF_REVIEW_STATUS.BELUM_UNGGAH,
      dpRejectionReason: overrides.dpRejectionReason || '',
      settlementProof: overrides.settlementProof || null,
      settlementProofStatus: overrides.settlementProofStatus || PROOF_REVIEW_STATUS.BELUM_UNGGAH,
      settlementRejectionReason: overrides.settlementRejectionReason || '',
      rescheduleRequest: overrides.rescheduleRequest || null,
      refundInfo: overrides.refundInfo || null,
      activityLog: overrides.activityLog || [],
    };
  };

  const demoOrders = [
    // 1. demo-menunggu-dp
    makeOrder({
      id: 'ord-demo-1',
      token: 'demo-menunggu-dp',
      orderCode: 'GB-104821',
      packageId: 'pkg-pengantin',
      packageName: 'Makeup Pengantin',
      addons: [{ id: 'addon-softlens', name: 'Softlens Premium (Normal/Minus)', price: 100000, durationMinutes: 0 }],
      totalDurationMinutes: 180,
      eventDate: dPlus12,
      startTime: '08:00',
      endTime: '11:00',
      customerName: 'Nadia Kusuma (Demo)',
      customerEmail: 'nadia.kusuma@contoh.id',
      customerPhone: '6281290001111',
      eventLocation: 'Gedung Puri Ardhya, Jakarta Timur',
      notes: 'Request complexion semi-matte dan hijab siger.',
      packagePrice: 2500000,
      addonsPrice: 100000,
      totalPrice: 2600000,
      uniqueCode: 137,
      orderStatus: ORDER_STATUS.MENUNGGU_DP,
      paymentStatus: PAYMENT_STATUS.BELUM_BAYAR,
      dpDeadlineAt: addHoursISO(now, 18),
      activityLog: [
        {
          timestamp: addHoursISO(now, -6),
          actor: 'Sistem',
          action: 'Pesanan dibuat (GB-104821). Slot 08:00–11:00 ditahan sementara menunggu pembayaran DP.',
        },
      ],
    }),

    // 2. demo-menunggu-verifikasi
    makeOrder({
      id: 'ord-demo-2',
      token: 'demo-menunggu-verifikasi',
      orderCode: 'GB-208415',
      packageId: 'pkg-engagement',
      packageName: 'Makeup Engagement & Lamaran',
      addons: [],
      totalDurationMinutes: 120,
      eventDate: dPlus14,
      startTime: '09:00',
      endTime: '11:00',
      customerName: 'Salsabila Maharani (Demo)',
      customerEmail: 'salsabila.m@contoh.id',
      customerPhone: '6281377772222',
      eventLocation: 'Jl. Tebet Barat Dalam No. 12, Jakarta Selatan',
      notes: 'Nuansa pastel rose gold.',
      packagePrice: 850000,
      addonsPrice: 0,
      totalPrice: 850000,
      uniqueCode: 248,
      orderStatus: ORDER_STATUS.MENUNGGU_DP,
      paymentStatus: PAYMENT_STATUS.MENUNGGU_VERIFIKASI,
      dpProofStatus: PROOF_REVIEW_STATUS.MENUNGGU,
      dpProof: {
        fileName: 'bukti-transfer-dp-salsabila.png',
        fileType: 'image/png',
        fileSize: 245760,
        senderName: 'Salsabila Maharani',
        originBank: 'Mandiri',
        uploadedAt: addHoursISO(now, -2),
        previewUrl: createMockReceiptDataUrl('Bukti Transfer DP', 'Rp425.248', 'Mandiri a.n. Salsabila Maharani'),
      },
      activityLog: [
        {
          timestamp: addHoursISO(now, -5),
          actor: 'Sistem',
          action: 'Pesanan dibuat. Status awal MENUNGGU_DP / BELUM_BAYAR.',
        },
        {
          timestamp: addHoursISO(now, -2),
          actor: 'Klien',
          action: 'Mengunggah bukti transfer DP dari Bank Mandiri a.n. Salsabila Maharani.',
        },
      ],
    }),

    // 3. demo-bukti-ditolak
    makeOrder({
      id: 'ord-demo-3',
      token: 'demo-bukti-ditolak',
      orderCode: 'GB-309112',
      packageId: 'pkg-wisuda',
      packageName: 'Makeup Wisuda',
      addons: [{ id: 'addon-hairdo-extra', name: 'Hairdo / Hijab Do Tambahan (1 Orang)', price: 150000, durationMinutes: 30 }],
      totalDurationMinutes: 120,
      eventDate: dPlus15,
      startTime: '06:30',
      endTime: '08:30',
      customerName: 'Rania Permata (Demo)',
      customerEmail: 'rania.permata@contoh.id',
      customerPhone: '6285712343333',
      eventLocation: 'Apartemen Margonda Residence, Depok',
      notes: 'Wisuda pagi sesi 1.',
      packagePrice: 550000,
      addonsPrice: 150000,
      totalPrice: 700000,
      uniqueCode: 319,
      orderStatus: ORDER_STATUS.MENUNGGU_DP,
      paymentStatus: PAYMENT_STATUS.BELUM_BAYAR,
      dpProofStatus: PROOF_REVIEW_STATUS.DITOLAK,
      dpRejectionReason: 'Nominal pada bukti transfer tidak sesuai 3 digit kode unik (terbaca Rp350.000, seharusnya Rp350.319). Silakan unggah bukti yang sesuai atau hubungi admin jika salah nominal.',
      dpProof: {
        fileName: 'struk-transfer-lama.png',
        fileType: 'image/png',
        fileSize: 180200,
        senderName: 'Rania Permata',
        originBank: 'BNI',
        uploadedAt: addHoursISO(now, -4),
        previewUrl: createMockReceiptDataUrl('Bukti Sebelumnya (Ditolak)', 'Rp350.000', 'BNI a.n. Rania Permata'),
      },
      activityLog: [
        {
          timestamp: addHoursISO(now, -7),
          actor: 'Sistem',
          action: 'Pesanan dibuat (GB-309112).',
        },
        {
          timestamp: addHoursISO(now, -4),
          actor: 'Klien',
          action: 'Mengunggah bukti transfer DP (Bank BNI).',
        },
        {
          timestamp: addHoursISO(now, -1),
          actor: 'Admin',
          action: 'Bukti ditolak: Nominal tidak sesuai kode unik Rp350.319.',
        },
      ],
    }),

    // 4. demo-terkonfirmasi (event >= H-7 sehingga bisa test ubah jadwal otomatis & refund sebelum batas)
    makeOrder({
      id: 'ord-demo-4',
      token: 'demo-terkonfirmasi',
      orderCode: 'GB-412990',
      packageId: 'pkg-pengantin',
      packageName: 'Makeup Pengantin',
      addons: [{ id: 'addon-pendamping', name: 'Makeup Pendamping (Ibu / Bridesmaid)', price: 350000, durationMinutes: 60 }],
      totalDurationMinutes: 240,
      eventDate: dPlus16,
      startTime: '07:00',
      endTime: '11:00',
      customerName: 'Aurellya Putri (Demo)',
      customerEmail: 'aurellya.p@contoh.id',
      customerPhone: '6281288884444',
      eventLocation: 'Hotel Bidakara, Pancoran, Jakarta Selatan',
      notes: 'Akad nikah jam 09:00, ibu pengantin berhijab.',
      packagePrice: 2500000,
      addonsPrice: 350000,
      totalPrice: 2850000,
      uniqueCode: 412,
      orderStatus: ORDER_STATUS.TERKONFIRMASI,
      paymentStatus: PAYMENT_STATUS.DP_LUNAS,
      dpVerified: true,
      dpProofStatus: PROOF_REVIEW_STATUS.DISETUJUI,
      dpProof: {
        fileName: 'transfer-dp-aurellya.png',
        fileType: 'image/png',
        fileSize: 210000,
        senderName: 'Aurellya Putri',
        originBank: 'BCA',
        uploadedAt: addHoursISO(now, -20),
        previewUrl: createMockReceiptDataUrl('Bukti DP Terverifikasi', 'Rp1.425.412', 'BCA a.n. Aurellya Putri'),
      },
      activityLog: [
        {
          timestamp: addHoursISO(now, -24),
          actor: 'Sistem',
          action: 'Pesanan dibuat (GB-412990).',
        },
        {
          timestamp: addHoursISO(now, -20),
          actor: 'Klien',
          action: 'Mengunggah bukti transfer DP BCA a.n. Aurellya Putri.',
        },
        {
          timestamp: addHoursISO(now, -18),
          actor: 'Admin',
          action: 'DP diverifikasi (DP_LUNAS). Status menjadi TERKONFIRMASI dan jadwal masuk Google Calendar MUA.',
        },
      ],
    }),

    // 5. demo-lunas (event H+3 sehingga di bawah batas H-5 -> test ubah jadwal diteruskan ke admin)
    makeOrder({
      id: 'ord-demo-5',
      token: 'demo-lunas',
      orderCode: 'GB-519004',
      packageId: 'pkg-engagement',
      packageName: 'Makeup Engagement & Lamaran',
      addons: [],
      totalDurationMinutes: 120,
      eventDate: dPlus3,
      startTime: '10:00',
      endTime: '12:00',
      customerName: 'Keisya Azhari (Demo)',
      customerEmail: 'keisya.az@contoh.id',
      customerPhone: '6281999995555',
      eventLocation: 'Bintaro Sektor 7, Tangerang Selatan',
      notes: 'Acara lamaran jam 13:00.',
      packagePrice: 850000,
      addonsPrice: 0,
      totalPrice: 850000,
      uniqueCode: 509,
      orderStatus: ORDER_STATUS.TERKONFIRMASI,
      paymentStatus: PAYMENT_STATUS.LUNAS,
      paymentStage: 'LUNAS',
      dpVerified: true,
      dpProofStatus: PROOF_REVIEW_STATUS.DISETUJUI,
      settlementProofStatus: PROOF_REVIEW_STATUS.DISETUJUI,
      settlementProof: {
        fileName: 'pelunasan-keisya.png',
        fileType: 'image/png',
        fileSize: 195000,
        senderName: 'Keisya Azhari',
        originBank: 'BCA',
        uploadedAt: addHoursISO(now, -10),
        previewUrl: createMockReceiptDataUrl('Bukti Pelunasan Terverifikasi', 'Rp425.000', 'BCA a.n. Keisya Azhari'),
      },
      activityLog: [
        {
          timestamp: addHoursISO(now, -72),
          actor: 'Sistem',
          action: 'Pesanan dibuat (GB-519004).',
        },
        {
          timestamp: addHoursISO(now, -68),
          actor: 'Admin',
          action: 'DP diverifikasi. Pesanan TERKONFIRMASI.',
        },
        {
          timestamp: addHoursISO(now, -10),
          actor: 'Klien',
          action: 'Mengunggah bukti transfer pelunasan sisa Rp425.000.',
        },
        {
          timestamp: addHoursISO(now, -8),
          actor: 'Admin',
          action: 'Pelunasan diverifikasi. Pembayaran menjadi LUNAS.',
        },
      ],
    }),

    // 6. demo-selesai
    makeOrder({
      id: 'ord-demo-6',
      token: 'demo-selesai',
      orderCode: 'GB-623441',
      packageId: 'pkg-wisuda',
      packageName: 'Makeup Wisuda',
      addons: [],
      totalDurationMinutes: 90,
      eventDate: dMinus5,
      startTime: '06:00',
      endTime: '07:30',
      customerName: 'Dinda Oktavia (Demo)',
      customerEmail: 'dinda.oktavia@contoh.id',
      customerPhone: '6281211116666',
      eventLocation: 'Balairung UI, Depok',
      notes: 'Look fresh natural glossy lips.',
      packagePrice: 550000,
      addonsPrice: 0,
      totalPrice: 550000,
      uniqueCode: 162,
      orderStatus: ORDER_STATUS.SELESAI,
      paymentStatus: PAYMENT_STATUS.LUNAS,
      paymentStage: 'LUNAS',
      dpVerified: true,
      dpProofStatus: PROOF_REVIEW_STATUS.DISETUJUI,
      settlementProofStatus: PROOF_REVIEW_STATUS.DISETUJUI,
      activityLog: [
        { timestamp: addHoursISO(now, -240), actor: 'Sistem', action: 'Pesanan dibuat (GB-623441).' },
        { timestamp: addHoursISO(now, -220), actor: 'Admin', action: 'DP diverifikasi. Pesanan TERKONFIRMASI.' },
        { timestamp: addHoursISO(now, -140), actor: 'Admin', action: 'Pelunasan diverifikasi (LUNAS).' },
        { timestamp: addHoursISO(now, -110), actor: 'Admin', action: 'Layanan telah dilaksanakan pada hari-H. Pesanan ditandai SELESAI.' },
      ],
    }),

    // 7. demo-kedaluwarsa
    makeOrder({
      id: 'ord-demo-7',
      token: 'demo-kedaluwarsa',
      orderCode: 'GB-731208',
      packageId: 'pkg-express',
      packageName: 'Express Event & Photoshoot',
      addons: [],
      totalDurationMinutes: 60,
      eventDate: dPlus8,
      startTime: '14:00',
      endTime: '15:00',
      customerName: 'Tari Wulandari (Demo)',
      customerEmail: 'tari.wulandari@contoh.id',
      customerPhone: '6285622227777',
      eventLocation: 'Studio Kemang Raya, Jakarta Selatan',
      notes: 'Photoshoot katalog brand.',
      packagePrice: 400000,
      addonsPrice: 0,
      totalPrice: 400000,
      uniqueCode: 208,
      createdAt: addHoursISO(now, -36),
      dpDeadlineAt: addHoursISO(now, -12),
      orderStatus: ORDER_STATUS.KEDALUWARSA,
      paymentStatus: PAYMENT_STATUS.BELUM_BAYAR,
      activityLog: [
        { timestamp: addHoursISO(now, -36), actor: 'Sistem', action: 'Pesanan dibuat (GB-731208). Batas DP 24 jam.' },
        { timestamp: addHoursISO(now, -12), actor: 'Sistem', action: 'Batas waktu DP terlewati tanpa unggah bukti. Status menjadi KEDALUWARSA dan slot dilepas.' },
      ],
    }),

    // 8. demo-dibatalkan-refund-diproses
    makeOrder({
      id: 'ord-demo-8',
      token: 'demo-dibatalkan-refund-diproses',
      orderCode: 'GB-840552',
      packageId: 'pkg-pengantin',
      packageName: 'Makeup Pengantin',
      addons: [],
      totalDurationMinutes: 180,
      eventDate: dPlus18,
      startTime: '07:00',
      endTime: '10:00',
      customerName: 'Bella Natasha (Demo)',
      customerEmail: 'bella.natasha@contoh.id',
      customerPhone: '6281133338888',
      eventLocation: 'Grand Hyatt, Jakarta Pusat',
      notes: 'Acara diundur ke tahun depan.',
      packagePrice: 2500000,
      addonsPrice: 0,
      totalPrice: 2500000,
      uniqueCode: 194,
      orderStatus: ORDER_STATUS.DIBATALKAN,
      paymentStatus: PAYMENT_STATUS.DP_LUNAS,
      dpVerified: true,
      refundStatus: REFUND_STATUS.DIPROSES,
      refundInfo: {
        paidAmount: 1250194,
        deductionPercent: 25,
        deductionAmount: 312549,
        refundPercent: 75,
        refundAmount: 937645,
        bankName: 'BCA',
        accountNumber: '8820192837',
        accountHolder: 'Bella Natasha',
        requestedAt: addHoursISO(now, -5),
        proofImageUrl: null,
      },
      activityLog: [
        { timestamp: addHoursISO(now, -96), actor: 'Sistem', action: 'Pesanan dibuat (GB-840552).' },
        { timestamp: addHoursISO(now, -80), actor: 'Admin', action: 'DP diverifikasi. Pesanan TERKONFIRMASI.' },
        { timestamp: addHoursISO(now, -5), actor: 'Klien', action: 'Mengajukan pembatalan. Slot dilepas, Refund DIPROSES sebesar Rp937.645 ke BCA 8820192837.' },
      ],
    }),

    // 9. demo-dibatalkan-refund-selesai
    makeOrder({
      id: 'ord-demo-9',
      token: 'demo-dibatalkan-refund-selesai',
      orderCode: 'GB-955710',
      packageId: 'pkg-engagement',
      packageName: 'Makeup Engagement & Lamaran',
      addons: [],
      totalDurationMinutes: 120,
      eventDate: dPlus21,
      startTime: '13:00',
      endTime: '15:00',
      customerName: 'Melati Kartika (Demo)',
      customerEmail: 'melati.k@contoh.id',
      customerPhone: '6281744449999',
      eventLocation: 'Menteng, Jakarta Pusat',
      notes: 'Perubahan rencana acara keluarga.',
      packagePrice: 850000,
      addonsPrice: 0,
      totalPrice: 850000,
      uniqueCode: 305,
      orderStatus: ORDER_STATUS.DIBATALKAN,
      paymentStatus: PAYMENT_STATUS.DP_LUNAS,
      dpVerified: true,
      refundStatus: REFUND_STATUS.SELESAI,
      refundInfo: {
        paidAmount: 425305,
        deductionPercent: 25,
        deductionAmount: 106326,
        refundPercent: 75,
        refundAmount: 318979,
        bankName: 'Mandiri',
        accountNumber: '1320099887766',
        accountHolder: 'Melati Kartika',
        requestedAt: addHoursISO(now, -30),
        completedAt: addHoursISO(now, -3),
        proofImageUrl: createMockReceiptDataUrl('Bukti Transfer Refund', 'Rp318.979', 'Ke Mandiri a.n. Melati Kartika'),
      },
      activityLog: [
        { timestamp: addHoursISO(now, -120), actor: 'Sistem', action: 'Pesanan dibuat (GB-955710).' },
        { timestamp: addHoursISO(now, -110), actor: 'Admin', action: 'DP diverifikasi. Pesanan TERKONFIRMASI.' },
        { timestamp: addHoursISO(now, -30), actor: 'Klien', action: 'Mengajukan pembatalan. Refund DIPROSES.' },
        { timestamp: addHoursISO(now, -3), actor: 'Admin', action: 'Dana refund Rp318.979 telah ditransfer & bukti transfer diunggah. Refund SELESAI.' },
      ],
    }),
  ];

  // Tambahan slot terisi agar kalender & aturan bentrok jam terlihat nyata di tanggal terdekat
  const extraBusyBookings = [
    makeOrder({
      id: 'ord-busy-1',
      token: 'busy-slot-h5',
      orderCode: 'GB-880101',
      packageId: 'pkg-wisuda',
      packageName: 'Makeup Wisuda',
      totalDurationMinutes: 90,
      eventDate: dPlus5,
      startTime: '08:00',
      endTime: '09:30',
      customerName: 'Klien Terjadwal Pagi',
      customerEmail: 'terjadwal1@contoh.id',
      customerPhone: '6281200001001',
      eventLocation: 'Jakarta Selatan',
      packagePrice: 550000,
      totalPrice: 550000,
      orderStatus: ORDER_STATUS.TERKONFIRMASI,
      paymentStatus: PAYMENT_STATUS.DP_LUNAS,
      dpVerified: true,
    }),
    makeOrder({
      id: 'ord-busy-2',
      token: 'busy-slot-h10',
      orderCode: 'GB-880202',
      packageId: 'pkg-engagement',
      packageName: 'Makeup Engagement & Lamaran',
      totalDurationMinutes: 120,
      eventDate: dPlus10,
      startTime: '13:00',
      endTime: '15:00',
      customerName: 'Klien Terjadwal Siang',
      customerEmail: 'terjadwal2@contoh.id',
      customerPhone: '6281200001002',
      eventLocation: 'Jakarta Barat',
      packagePrice: 850000,
      totalPrice: 850000,
      orderStatus: ORDER_STATUS.TERKONFIRMASI,
      paymentStatus: PAYMENT_STATUS.DP_LUNAS,
      dpVerified: true,
    }),
  ];

  return {
    portfolio: SEED_PORTFOLIO,
    packages: SEED_PACKAGES,
    addons: SEED_ADDONS,
    blockedDates,
    orders: [...demoOrders, ...extraBusyBookings],
    seededOnDate: toISODateLocal(now),
  };
}

function loadDB() {
  const storage = getStorage();
  if (storage) {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.orders)) {
          return expireOverdueOrders(parsed);
        }
      }
    } catch (err) {
      console.warn('Gagal membaca penyimpanan mock lokal, memuat ulang seed:', err);
    }
  }
  const initial = createSeedState();
  saveDB(initial);
  return initial;
}

function saveDB(db) {
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (err) {
      console.warn('Gagal menyimpan state mock ke localStorage:', err);
    }
  }
}

/**
 * Otomatis tandai pesanan MENUNGGU_DP yang melewati batas waktu (dan belum unggah bukti) sebagai KEDALUWARSA.
 */
function expireOverdueOrders(db) {
  const nowMs = Date.now();
  let mutated = false;
  for (const ord of db.orders) {
    if (
      ord.orderStatus === ORDER_STATUS.MENUNGGU_DP &&
      ord.paymentStatus === PAYMENT_STATUS.BELUM_BAYAR &&
      ord.dpProofStatus !== PROOF_REVIEW_STATUS.MENUNGGU &&
      ord.dpDeadlineAt
    ) {
      const deadlineMs = new Date(ord.dpDeadlineAt).getTime();
      if (!Number.isNaN(deadlineMs) && nowMs > deadlineMs) {
        ord.orderStatus = ORDER_STATUS.KEDALUWARSA;
        ord.activityLog = ord.activityLog || [];
        ord.activityLog.push({
          timestamp: new Date().toISOString(),
          actor: 'Sistem',
          action: 'Batas waktu bayar DP terlewati. Status berubah menjadi KEDALUWARSA dan slot dilepas.',
        });
        mutated = true;
      }
    }
  }
  if (mutated) saveDB(db);
  return db;
}

/**
 * Cek aturan bentrok interval + jeda:
 * Interval baru [newStart, newEnd) bentrok jika ada interval aktif lain [s, e) dengan:
 *   s < newEnd + buffer && e > newStart - buffer
 */
export function hasTimeCollision(existingIntervals, newStartMin, newEndMin, bufferMin = GLAM_CONFIG.bufferMinutesBetweenClients) {
  return existingIntervals.some(
    (item) => item.startMin < newEndMin + bufferMin && item.endMin > newStartMin - bufferMin
  );
}

/**
 * Hitung daftar slot jam mulai yang tersedia untuk tanggal dan total durasi tertentu.
 */
export function computeAvailableTimeSlots(db, dateStr, totalDurationMinutes, excludeOrderId = null) {
  const blocked = db.blockedDates.find((b) => b.date === dateStr);
  if (blocked) {
    return { blockedReason: blocked.reason, slots: [] };
  }

  const today = new Date();
  const todayStr = toISODateLocal(today);
  if (dateStr < todayStr) {
    return { blockedReason: 'Tanggal sudah berlalu', slots: [] };
  }

  const activeBookings = db.orders.filter(
    (o) =>
      o.id !== excludeOrderId &&
      o.eventDate === dateStr &&
      (o.orderStatus === ORDER_STATUS.MENUNGGU_DP || o.orderStatus === ORDER_STATUS.TERKONFIRMASI)
  );

  const existingIntervals = activeBookings.map((b) => ({
    orderCode: b.orderCode,
    startMin: timeToMinutes(b.startTime),
    endMin: timeToMinutes(b.endTime),
  }));

  const workStart = GLAM_CONFIG.workHours.startHour * 60;
  const workEnd = GLAM_CONFIG.workHours.endHour * 60;
  const step = GLAM_CONFIG.workHours.slotStepMinutes;
  const buffer = GLAM_CONFIG.bufferMinutesBetweenClients;
  const currentMinutesToday = today.getHours() * 60 + today.getMinutes();

  const slots = [];
  for (let start = workStart; start + totalDurationMinutes <= workEnd; start += step) {
    const end = start + totalDurationMinutes;
    if (dateStr === todayStr && start <= currentMinutesToday + 60) {
      continue;
    }
    if (!hasTimeCollision(existingIntervals, start, end, buffer)) {
      slots.push({
        startTime: minutesToTime(start),
        endTime: minutesToTime(end),
        label: `${minutesToTime(start)} – ${minutesToTime(end)}`,
      });
    }
  }

  return { blockedReason: null, slots, existingIntervals };
}

function generateOrderCode(existingOrders) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let suffix = '';
    for (let i = 0; i < 6; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    const code = `GB-${suffix}`;
    if (!existingOrders.some((o) => o.orderCode === code)) return code;
  }
  return `GB-${Date.now().toString().slice(-6)}`;
}

function generateToken() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function generateUnique3Digits() {
  return Math.floor(101 + Math.random() * 799);
}

// ============================================================================
// PUBLIK API FUNCTIONS (SESUAI KONTRAK PROMPT)
// ============================================================================

/**
 * Mengambil daftar item portofolio berdasarkan kategori (opsional).
 * REST endpoint: GET ${API_BASE_URL}/portfolio?category={category}
 */
export async function getPortfolio(category = 'Semua') {
  await delay();
  const db = loadDB();
  if (!category || category.toLowerCase() === 'semua' || category.toLowerCase() === 'all') {
    return db.portfolio;
  }
  return db.portfolio.filter((item) => item.category.toLowerCase() === category.toLowerCase());
}

/**
 * Mengambil daftar paket makeup dan add-on layanan.
 * REST endpoint: GET ${API_BASE_URL}/services
 */
export async function getServices() {
  await delay();
  const db = loadDB();
  return {
    packages: db.packages,
    addons: db.addons,
  };
}

/**
 * Mengambil status ketersediaan tanggal dalam bulan tertentu + slot jam jika date & duration diberikan.
 * REST endpoint: GET ${API_BASE_URL}/availability?year={year}&month={month}&date={date}&duration={duration}
 */
export async function getAvailability(year, month, { date = null, durationMinutes = 90, excludeOrderId = null } = {}) {
  await delay();
  const db = loadDB();
  const daysInMonth = new Date(year, month, 0).getDate();
  const todayStr = toISODateLocal(new Date());

  const days = {};
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const blocked = db.blockedDates.find((b) => b.date === dateStr);
    const activeOrdersOnDay = db.orders.filter(
      (o) =>
        o.id !== excludeOrderId &&
        o.eventDate === dateStr &&
        (o.orderStatus === ORDER_STATUS.MENUNGGU_DP || o.orderStatus === ORDER_STATUS.TERKONFIRMASI)
    );

    if (dateStr < todayStr) {
      days[dateStr] = { date: dateStr, day, status: 'past', label: 'Lewat', bookingCount: 0 };
    } else if (blocked) {
      days[dateStr] = {
        date: dateStr,
        day,
        status: blocked.status || 'booked',
        label: blocked.status === 'closed' ? 'Tutup' : 'Penuh',
        reason: blocked.reason,
        bookingCount: activeOrdersOnDay.length,
      };
    } else {
      // Cek apakah masih ada minimal 1 slot jam muat untuk durasi yang dipilih
      const slotCheck = computeAvailableTimeSlots(db, dateStr, durationMinutes, excludeOrderId);
      if (slotCheck.slots.length === 0) {
        days[dateStr] = {
          date: dateStr,
          day,
          status: 'booked',
          label: 'Penuh',
          reason: 'Semua jam sudah terisi untuk durasi ini',
          bookingCount: activeOrdersOnDay.length,
        };
      } else {
        days[dateStr] = {
          date: dateStr,
          day,
          status: 'available',
          label: activeOrdersOnDay.length > 0 ? `${slotCheck.slots.length} Slot` : 'Tersedia',
          availableSlotCount: slotCheck.slots.length,
          bookingCount: activeOrdersOnDay.length,
        };
      }
    }
  }

  let timeSlots = null;
  if (date) {
    timeSlots = computeAvailableTimeSlots(db, date, durationMinutes, excludeOrderId);
  }

  return {
    year,
    month,
    days,
    timeSlots,
  };
}

/**
 * Membuat booking baru tanpa login setelah validasi bentrok interval (+ jeda).
 * REST endpoint: POST ${API_BASE_URL}/bookings
 */
export async function createBooking(payload) {
  await delay(350);
  const db = loadDB();

  const pkg = db.packages.find((p) => p.id === payload.packageId);
  if (!pkg) {
    throw new Error('Paket layanan yang dipilih tidak ditemukan.');
  }

  const selectedAddons = db.addons.filter((a) => (payload.addonIds || []).includes(a.id));
  const totalDurationMinutes =
    pkg.durationMinutes + selectedAddons.reduce((sum, a) => sum + a.durationMinutes, 0);

  // Re-validasi bentrok di "server" mock sebelum membuat booking
  const { blockedReason, slots } = computeAvailableTimeSlots(db, payload.eventDate, totalDurationMinutes);
  if (blockedReason) {
    throw new Error(`Ditolak: ${blockedReason}. Silakan pilih tanggal lain.`);
  }
  const chosenSlot = slots.find((s) => s.startTime === payload.startTime);
  if (!chosenSlot) {
    throw new Error('Ditolak: slot tidak tersedia atau bertabrakan dengan jadwal lain (+ jeda). Silakan pilih jam lain.');
  }

  const packagePrice = pkg.price;
  const addonsPrice = selectedAddons.reduce((sum, a) => sum + a.price, 0);
  const totalPrice = packagePrice + addonsPrice;
  const dpBaseAmount = Math.round((totalPrice * GLAM_CONFIG.dpPercentage) / 100);
  const uniqueCode = generateUnique3Digits();
  const dpAmount = dpBaseAmount + uniqueCode;
  const remainingAmount = Math.max(0, totalPrice - dpBaseAmount);

  const now = new Date();
  const dpDeadlineAt = addHoursISO(now, GLAM_CONFIG.dpDeadlineHours);
  const orderCode = generateOrderCode(db.orders);
  const token = generateToken();
  const normalizedPhone = normalizeWhatsApp(payload.customerPhone);

  const newOrder = {
    id: `ord-${Date.now()}`,
    token,
    orderCode,
    packageId: pkg.id,
    packageName: pkg.name,
    addons: selectedAddons.map((a) => ({
      id: a.id,
      name: a.name,
      price: a.price,
      durationMinutes: a.durationMinutes,
    })),
    totalDurationMinutes,
    eventDate: payload.eventDate,
    startTime: chosenSlot.startTime,
    endTime: chosenSlot.endTime,
    customerName: payload.customerName.trim(),
    customerEmail: payload.customerEmail.trim().toLowerCase(),
    customerPhone: normalizedPhone,
    eventLocation: payload.eventLocation.trim(),
    notes: (payload.notes || '').trim(),
    packagePrice,
    addonsPrice,
    totalPrice,
    dpBaseAmount,
    uniqueCode,
    dpAmount,
    remainingAmount,
    orderStatus: ORDER_STATUS.MENUNGGU_DP,
    paymentStatus: PAYMENT_STATUS.BELUM_BAYAR,
    paymentStage: 'DP',
    dpVerified: false,
    refundStatus: REFUND_STATUS.TIDAK_ADA,
    createdAt: now.toISOString(),
    dpDeadlineAt,
    dpProof: null,
    dpProofStatus: PROOF_REVIEW_STATUS.BELUM_UNGGAH,
    dpRejectionReason: '',
    settlementProof: null,
    settlementProofStatus: PROOF_REVIEW_STATUS.BELUM_UNGGAH,
    settlementRejectionReason: '',
    rescheduleRequest: null,
    refundInfo: null,
    activityLog: [
      {
        timestamp: now.toISOString(),
        actor: 'Sistem',
        action: `Booking dibuat (${orderCode}). Slot ${formatDateID(payload.eventDate)} ${chosenSlot.startTime}–${chosenSlot.endTime} ditahan menunggu DP.`,
      },
      {
        timestamp: now.toISOString(),
        actor: 'Sistem',
        action: `Tautan pesanan unik dikirim ke ${payload.customerEmail.trim()} (simulasi).`,
      },
    ],
  };

  db.orders.unshift(newOrder);
  saveDB(db);
  return newOrder;
}

/**
 * Mengambil detail pesanan berdasarkan token unik di URL /pesanan/:token atau /konfirmasi/:token.
 * REST endpoint: GET ${API_BASE_URL}/orders/{token}
 */
export async function getOrderByToken(token) {
  await delay();
  const db = loadDB();
  const order = db.orders.find((o) => o.token === token);
  if (!order) {
    const err = new Error('Pesanan tidak ditemukan atau tautan tidak valid.');
    err.statusCode = 404;
    throw err;
  }
  return JSON.parse(JSON.stringify(order));
}

/**
 * Melacak pesanan dengan mencocokkan kode pesanan + email atau nomor WhatsApp.
 * Tidak membocorkan apakah kode pesanan ada atau tidak saat gagal.
 * REST endpoint: POST ${API_BASE_URL}/orders/track
 */
export async function trackOrder(orderCode, contactInput) {
  await delay(300);
  const db = loadDB();
  const normalizedCode = String(orderCode || '').trim().toUpperCase();
  const rawContact = String(contactInput || '').trim();
  const contactEmail = rawContact.toLowerCase();
  const contactPhone = normalizeWhatsApp(rawContact);

  const match = db.orders.find((o) => {
    if (o.orderCode.toUpperCase() !== normalizedCode) return false;
    const emailMatch = o.customerEmail.toLowerCase() === contactEmail;
    const phoneMatch = contactPhone.length >= 9 && normalizeWhatsApp(o.customerPhone) === contactPhone;
    return emailMatch || phoneMatch;
  });

  if (!match) {
    throw new Error('Data tidak cocok');
  }

  return {
    token: match.token,
    orderCode: match.orderCode,
  };
}

/**
 * Mengunggah bukti pembayaran DP atau pelunasan.
 * REST endpoint: POST ${API_BASE_URL}/orders/{token}/payment-proof
 */
export async function uploadPaymentProof(token, proofData) {
  await delay(350);
  const db = loadDB();
  const order = db.orders.find((o) => o.token === token);
  if (!order) throw new Error('Pesanan tidak ditemukan.');

  if (order.orderStatus === ORDER_STATUS.KEDALUWARSA || order.orderStatus === ORDER_STATUS.DIBATALKAN) {
    throw new Error('Pesanan sudah berakhir sehingga tidak dapat menerima unggahan bukti.');
  }

  const stage = proofData.stage === 'PELUNASAN' ? 'PELUNASAN' : 'DP';
  const nowIso = new Date().toISOString();

  if (stage === 'DP') {
    if (order.dpDeadlineAt && Date.now() > new Date(order.dpDeadlineAt).getTime()) {
      order.orderStatus = ORDER_STATUS.KEDALUWARSA;
      order.activityLog.push({
        timestamp: nowIso,
        actor: 'Sistem',
        action: 'Unggahan ditolak karena melewati batas waktu pembayaran DP. Pesanan KEDALUWARSA.',
      });
      saveDB(db);
      throw new Error('Batas waktu pembayaran DP sudah habis. Pesanan menjadi KEDALUWARSA.');
    }

    order.dpProof = {
      fileName: proofData.fileName,
      fileType: proofData.fileType,
      fileSize: proofData.fileSize,
      senderName: proofData.senderName.trim(),
      originBank: proofData.originBank.trim(),
      uploadedAt: nowIso,
      previewUrl: proofData.previewUrl || null,
    };
    order.dpProofStatus = PROOF_REVIEW_STATUS.MENUNGGU;
    order.dpRejectionReason = '';
    order.paymentStatus = PAYMENT_STATUS.MENUNGGU_VERIFIKASI;
    order.paymentStage = 'DP';
    order.activityLog.push({
      timestamp: nowIso,
      actor: 'Klien',
      action: `Mengunggah bukti bayar DP (${proofData.originBank.trim()} a.n. ${proofData.senderName.trim()}). Menunggu verifikasi admin.`,
    });
  } else {
    order.settlementProof = {
      fileName: proofData.fileName,
      fileType: proofData.fileType,
      fileSize: proofData.fileSize,
      senderName: proofData.senderName.trim(),
      originBank: proofData.originBank.trim(),
      uploadedAt: nowIso,
      previewUrl: proofData.previewUrl || null,
    };
    order.settlementProofStatus = PROOF_REVIEW_STATUS.MENUNGGU;
    order.settlementRejectionReason = '';
    order.paymentStatus = PAYMENT_STATUS.MENUNGGU_VERIFIKASI;
    order.paymentStage = 'PELUNASAN';
    order.activityLog.push({
      timestamp: nowIso,
      actor: 'Klien',
      action: `Mengunggah bukti pelunasan (${proofData.originBank.trim()} a.n. ${proofData.senderName.trim()}). Menunggu verifikasi admin.`,
    });
  }

  saveDB(db);
  return JSON.parse(JSON.stringify(order));
}

/**
 * Mengajukan ubah jadwal (reschedule) pada pesanan TERKONFIRMASI.
 * - Jika masih dalam batas ubah jadwal (>= H-5): disetujui otomatis, slot pindah, status tetap TERKONFIRMASI.
 * - Jika lewat batas (< H-5): diteruskan ke admin, jadwal lama tetap berlaku sampai ada keputusan.
 * REST endpoint: POST ${API_BASE_URL}/orders/{token}/reschedule
 */
export async function requestReschedule(token, { newDate, newStartTime, reason = '' }) {
  await delay(350);
  const db = loadDB();
  const order = db.orders.find((o) => o.token === token);
  if (!order) throw new Error('Pesanan tidak ditemukan.');
  if (order.orderStatus !== ORDER_STATUS.TERKONFIRMASI) {
    throw new Error('Ubah jadwal hanya tersedia untuk pesanan berstatus TERKONFIRMASI.');
  }

  const { blockedReason, slots } = computeAvailableTimeSlots(
    db,
    newDate,
    order.totalDurationMinutes,
    order.id
  );
  if (blockedReason) {
    throw new Error(`Tanggal baru tidak tersedia: ${blockedReason}.`);
  }
  const chosenSlot = slots.find((s) => s.startTime === newStartTime);
  if (!chosenSlot) {
    throw new Error('Slot jam baru bertabrakan dengan jadwal lain atau di luar jam kerja.');
  }

  const daysBeforeOldEvent = daysUntilDate(order.eventDate);
  const withinDeadline = daysBeforeOldEvent >= GLAM_CONFIG.rescheduleDeadlineDays;
  const nowIso = new Date().toISOString();

  if (withinDeadline) {
    const oldDesc = `${formatDateID(order.eventDate)} ${order.startTime}–${order.endTime}`;
    const newDesc = `${formatDateID(newDate)} ${chosenSlot.startTime}–${chosenSlot.endTime}`;
    order.eventDate = newDate;
    order.startTime = chosenSlot.startTime;
    order.endTime = chosenSlot.endTime;
    order.rescheduleRequest = {
      status: 'DISETUJUI_OTOMATIS',
      requestedDate: newDate,
      requestedStartTime: chosenSlot.startTime,
      requestedEndTime: chosenSlot.endTime,
      reason: reason.trim(),
      decidedAt: nowIso,
    };
    order.activityLog.push({
      timestamp: nowIso,
      actor: 'Sistem',
      action: `Ubah jadwal disetujui otomatis (H-${daysBeforeOldEvent} memenuhi batas H-${GLAM_CONFIG.rescheduleDeadlineDays}): ${oldDesc} → ${newDesc}. Kalender diperbarui, status tetap TERKONFIRMASI.`,
    });
    saveDB(db);
    return {
      outcome: 'AUTO_APPROVED',
      message: 'Jadwal baru disetujui otomatis! Slot lama dilepas, kalender diperbarui, dan status tetap TERKONFIRMASI.',
      order: JSON.parse(JSON.stringify(order)),
    };
  }

  order.rescheduleRequest = {
    status: 'MENUNGGU_ADMIN',
    requestedDate: newDate,
    requestedStartTime: chosenSlot.startTime,
    requestedEndTime: chosenSlot.endTime,
    reason: reason.trim(),
    requestedAt: nowIso,
  };
  order.activityLog.push({
    timestamp: nowIso,
    actor: 'Klien',
    action: `Mengajukan ubah jadwal ke ${formatDateID(newDate)} ${chosenSlot.startTime}–${chosenSlot.endTime} (melewati batas H-${GLAM_CONFIG.rescheduleDeadlineDays}). Diteruskan ke admin; jadwal lama tetap berlaku sampai ada keputusan.`,
  });
  saveDB(db);
  return {
    outcome: 'FORWARDED_TO_ADMIN',
    message: `Permintaan ubah jadwal melewati batas H-${GLAM_CONFIG.rescheduleDeadlineDays} sehingga diteruskan ke admin MUA. Jadwal lama Anda tetap berlaku sampai ada keputusan.`,
    order: JSON.parse(JSON.stringify(order)),
  };
}

/**
 * Membatalkan pesanan.
 * - Jika belum bayar apa pun: pesanan DIBATALKAN, slot dilepas, refund TIDAK_ADA.
 * - Jika sudah bayar (DP/Lunas) dan ada pengembalian > 0: wajib sertakan rekening refund -> DIBATALKAN, refund DIPROSES.
 * REST endpoint: POST ${API_BASE_URL}/orders/{token}/cancel
 */
export async function cancelOrder(token, { agreed = false, bankAccount = null } = {}) {
  await delay(350);
  const db = loadDB();
  const order = db.orders.find((o) => o.token === token);
  if (!order) throw new Error('Pesanan tidak ditemukan.');
  if (
    order.orderStatus !== ORDER_STATUS.MENUNGGU_DP &&
    order.orderStatus !== ORDER_STATUS.TERKONFIRMASI
  ) {
    throw new Error('Pesanan pada status ini tidak dapat dibatalkan.');
  }
  if (!agreed) {
    throw new Error('Anda harus menyetujui rincian pembatalan terlebih dahulu.');
  }

  const breakdown = calculateCancellationBreakdown(order);
  const nowIso = new Date().toISOString();

  if (breakdown.hasRefund) {
    if (
      !bankAccount ||
      !bankAccount.bankName?.trim() ||
      !bankAccount.accountNumber?.trim() ||
      !bankAccount.accountHolder?.trim()
    ) {
      throw new Error('Silakan lengkapi data rekening pengembalian dana (bank, nomor rekening, dan atas nama).');
    }
    order.refundStatus = REFUND_STATUS.DIPROSES;
    order.refundInfo = {
      paidAmount: breakdown.paidAmount,
      deductionPercent: breakdown.deductionPercent,
      deductionAmount: breakdown.deductionAmount,
      refundPercent: breakdown.refundPercent,
      refundAmount: breakdown.refundAmount,
      bankName: bankAccount.bankName.trim(),
      accountNumber: bankAccount.accountNumber.trim(),
      accountHolder: bankAccount.accountHolder.trim(),
      requestedAt: nowIso,
      proofImageUrl: null,
    };
    order.activityLog.push({
      timestamp: nowIso,
      actor: 'Klien',
      action: `Pesanan DIBATALKAN, slot dilepas. Refund DIPROSES ke ${bankAccount.bankName.trim()} ${bankAccount.accountNumber.trim()} a.n. ${bankAccount.accountHolder.trim()}.`,
    });
  } else {
    order.refundStatus = REFUND_STATUS.TIDAK_ADA;
    order.refundInfo = null;
    order.activityLog.push({
      timestamp: nowIso,
      actor: 'Klien',
      action: 'Pesanan DIBATALKAN sebelum ada pembayaran terverifikasi. Slot dilepas, tidak ada proses refund.',
    });
  }

  order.orderStatus = ORDER_STATUS.DIBATALKAN;
  saveDB(db);
  return JSON.parse(JSON.stringify(order));
}

// ============================================================================
// FUNGSI SIMULASI DEMO SAJA (HANYA DIGUNAKAN OLEH HALAMAN /demo DI MODE DEV)
// Di aplikasi nyata, aksi-aksi ini dijalankan oleh Dashboard Admin yang terpisah.
// ============================================================================

export async function demoListAllOrders() {
  await delay(100);
  const db = loadDB();
  return JSON.parse(JSON.stringify(db.orders));
}

export async function demoSimulateAdminAction(token, action, payload = {}) {
  await delay(200);
  const db = loadDB();
  const order = db.orders.find((o) => o.token === token);
  if (!order) throw new Error('Pesanan tidak ditemukan.');
  const nowIso = new Date().toISOString();

  switch (action) {
    case 'VERIFY_DP': {
      order.orderStatus = ORDER_STATUS.TERKONFIRMASI;
      order.paymentStatus = PAYMENT_STATUS.DP_LUNAS;
      order.paymentStage = 'DP';
      order.dpVerified = true;
      order.dpProofStatus = PROOF_REVIEW_STATUS.DISETUJUI;
      order.dpRejectionReason = '';
      order.activityLog.push({
        timestamp: nowIso,
        actor: 'Admin (Simulasi Demo)',
        action: 'Bukti DP diverifikasi valid. Status: TERKONFIRMASI / DP_LUNAS. Invoice PDF & sinkronisasi kalender aktif.',
      });
      break;
    }
    case 'REJECT_DP': {
      const reason = payload.reason?.trim() || 'Nominal transfer atau mutasi rekening tidak cocok.';
      order.orderStatus = ORDER_STATUS.MENUNGGU_DP;
      order.paymentStatus = PAYMENT_STATUS.BELUM_BAYAR;
      order.dpProofStatus = PROOF_REVIEW_STATUS.DITOLAK;
      order.dpRejectionReason = reason;
      order.activityLog.push({
        timestamp: nowIso,
        actor: 'Admin (Simulasi Demo)',
        action: `Bukti DP ditolak dengan alasan: "${reason}"`,
      });
      break;
    }
    case 'VERIFY_SETTLEMENT': {
      order.orderStatus = ORDER_STATUS.TERKONFIRMASI;
      order.paymentStatus = PAYMENT_STATUS.LUNAS;
      order.paymentStage = 'LUNAS';
      order.dpVerified = true;
      order.settlementProofStatus = PROOF_REVIEW_STATUS.DISETUJUI;
      order.settlementRejectionReason = '';
      order.activityLog.push({
        timestamp: nowIso,
        actor: 'Admin (Simulasi Demo)',
        action: 'Bukti pelunasan diverifikasi. Pembayaran sekarang LUNAS.',
      });
      break;
    }
    case 'REJECT_SETTLEMENT': {
      const reason = payload.reason?.trim() || 'Bukti pelunasan kurang jelas atau nominal belum sesuai sisa tagihan.';
      order.paymentStatus = PAYMENT_STATUS.DP_LUNAS;
      order.paymentStage = 'DP';
      order.settlementProofStatus = PROOF_REVIEW_STATUS.DITOLAK;
      order.settlementRejectionReason = reason;
      order.activityLog.push({
        timestamp: nowIso,
        actor: 'Admin (Simulasi Demo)',
        action: `Bukti pelunasan ditolak: "${reason}"`,
      });
      break;
    }
    case 'APPROVE_RESCHEDULE': {
      if (!order.rescheduleRequest || order.rescheduleRequest.status !== 'MENUNGGU_ADMIN') {
        throw new Error('Tidak ada pengajuan ubah jadwal yang menunggu keputusan admin.');
      }
      const req = order.rescheduleRequest;
      order.eventDate = req.requestedDate;
      order.startTime = req.requestedStartTime;
      order.endTime = req.requestedEndTime;
      req.status = 'DISETUJUI_ADMIN';
      req.decidedAt = nowIso;
      order.activityLog.push({
        timestamp: nowIso,
        actor: 'Admin (Simulasi Demo)',
        action: `Permintaan ubah jadwal disetujui. Jadwal pindah ke ${formatDateID(req.requestedDate)} ${req.requestedStartTime}–${req.requestedEndTime}.`,
      });
      break;
    }
    case 'REJECT_RESCHEDULE': {
      if (!order.rescheduleRequest || order.rescheduleRequest.status !== 'MENUNGGU_ADMIN') {
        throw new Error('Tidak ada pengajuan ubah jadwal yang menunggu keputusan admin.');
      }
      order.rescheduleRequest.status = 'DITOLAK_ADMIN';
      order.rescheduleRequest.decidedAt = nowIso;
      order.activityLog.push({
        timestamp: nowIso,
        actor: 'Admin (Simulasi Demo)',
        action: 'Permintaan ubah jadwal ditolak. Jadwal lama tetap berlaku.',
      });
      break;
    }
    case 'COMPLETE_REFUND': {
      if (order.orderStatus !== ORDER_STATUS.DIBATALKAN || order.refundStatus !== REFUND_STATUS.DIPROSES) {
        throw new Error('Hanya pesanan DIBATALKAN dengan refund DIPROSES yang dapat diselesaikan.');
      }
      order.refundStatus = REFUND_STATUS.SELESAI;
      if (order.refundInfo) {
        order.refundInfo.completedAt = nowIso;
        order.refundInfo.proofImageUrl = createMockReceiptDataUrl(
          'Bukti Transfer Refund',
          `Rp${new Intl.NumberFormat('id-ID').format(order.refundInfo.refundAmount)}`,
          `Ke ${order.refundInfo.bankName} ${order.refundInfo.accountNumber} a.n. ${order.refundInfo.accountHolder}`
        );
      }
      order.activityLog.push({
        timestamp: nowIso,
        actor: 'Admin (Simulasi Demo)',
        action: 'Refund telah ditransfer dan bukti transfer diunggah. Status Refund: SELESAI.',
      });
      break;
    }
    case 'MARK_COMPLETED': {
      order.orderStatus = ORDER_STATUS.SELESAI;
      order.paymentStatus = PAYMENT_STATUS.LUNAS;
      order.paymentStage = 'LUNAS';
      order.dpVerified = true;
      order.activityLog.push({
        timestamp: nowIso,
        actor: 'Admin (Simulasi Demo)',
        action: 'Hari-H layanan selesai dilaksanakan. Pesanan ditandai SELESAI.',
      });
      break;
    }
    case 'MARK_EXPIRED': {
      order.orderStatus = ORDER_STATUS.KEDALUWARSA;
      order.activityLog.push({
        timestamp: nowIso,
        actor: 'Sistem (Simulasi Demo)',
        action: 'Pesanan ditandai KEDALUWARSA karena batas waktu terlewati. Slot dilepas.',
      });
      break;
    }
    default:
      throw new Error(`Aksi demo tidak dikenal: ${action}`);
  }

  saveDB(db);
  return JSON.parse(JSON.stringify(order));
}

export async function demoResetDatabase() {
  await delay(100);
  const fresh = createSeedState();
  saveDB(fresh);
  return fresh;
}

