/**
 * GlamBooking - Konfigurasi Terpusat Sisi Klien
 * ============================================================================
 * PENTING: Semua nilai di file ini adalah CONTOH untuk keperluan pengembangan.
 * // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
 * Jangan menaruh angka kebijakan/harga/kontak langsung di komponen lain.
 */

export const ORDER_STATUS = Object.freeze({
  MENUNGGU_DP: 'MENUNGGU_DP',
  TERKONFIRMASI: 'TERKONFIRMASI',
  SELESAI: 'SELESAI',
  DIBATALKAN: 'DIBATALKAN',
  KEDALUWARSA: 'KEDALUWARSA',
});

export const PAYMENT_STATUS = Object.freeze({
  BELUM_BAYAR: 'BELUM_BAYAR',
  MENUNGGU_VERIFIKASI: 'MENUNGGU_VERIFIKASI',
  DP_LUNAS: 'DP_LUNAS',
  LUNAS: 'LUNAS',
});

export const REFUND_STATUS = Object.freeze({
  TIDAK_ADA: 'TIDAK_ADA',
  DIPROSES: 'DIPROSES',
  SELESAI: 'SELESAI',
});

export const PROOF_REVIEW_STATUS = Object.freeze({
  BELUM_UNGGAH: 'BELUM_UNGGAH',
  MENUNGGU: 'MENUNGGU',
  DISETUJUI: 'DISETUJUI',
  DITOLAK: 'DITOLAK',
});

export const GLAM_CONFIG = Object.freeze({
  // Identitas & Kontak Usaha
  businessName: 'GlamBooking Studio (Anggi MUA)', // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  tagline: 'Professional Bridal, Wisuda & Event Makeup Artist', // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  ownerName: 'Anggita Tri Putri Rambe', // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  whatsappNumber: '6282293908655', // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  whatsappDisplay: '+62 812-3456-7890', // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  email: 'halo@glambooking.contoh.id', // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  instagramHandle: '@glambooking.contoh', // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  instagramUrl: 'https://instagram.com/glambooking.contoh', // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  serviceArea: 'Kota Palu', // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  studioAddress: 'Jl. sis Aljufri No. 12, Kota Palu', // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA

  // Rekening Tujuan Pembayaran (CONTOH)
  bankAccount: Object.freeze({
    bankName: 'BCA', // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
    accountNumber: '1234567890', // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
    accountHolder: 'Anggi MUA (Contoh)', // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  }),

  // Aturan Pembayaran & Penjadwalan
  dpPercentage: 50, // Persentase DP (%) - GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  workHours: Object.freeze({
    startHour: 6, // Jam buka 06:00 - GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
    endHour: 20, // Jam tutup 20:00 - GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
    slotStepMinutes: 30, // Interval pilihan jam mulai (menit) - GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  }),
  bufferMinutesBetweenClients: 60, // Jeda antarklien dalam menit - GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  dpDeadlineHours: 24, // Batas waktu bayar DP dalam jam setelah booking dibuat - GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA

  // Aturan Pembatalan & Pengembalian Dana (Refund)
  cancellationDeadlineDays: 7, // Batas pembatalan (H-7 hari sebelum acara) - GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  refundPercentBeforeDeadline: 75, // Persentase pengembalian jika batal >= batas hari (%) - GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  refundPercentAfterDeadline: 25, // Persentase pengembalian jika batal < batas hari (%) - GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA

  // Aturan Ubah Jadwal (Reschedule)
  rescheduleDeadlineDays: 5, // Batas ubah jadwal otomatis (H-5 hari sebelum acara) - GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA

  // Aturan Unggah Bukti Pembayaran & Keamanan Lacak
  maxProofSizeMB: 5, // Ukuran maksimal file bukti bayar (MB) - GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  allowedProofExtensions: Object.freeze(['jpg', 'jpeg', 'png', 'pdf']),
  maxTrackAttempts: 5, // Batas percobaan gagal lacak pesanan - GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  trackLockoutSeconds: 60, // Durasi penahanan sementara setelah gagal (detik) - GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA

  // Estimasi SLA Admin / MUA untuk Transparansi ke Klien
  estimatedVerificationText: 'Maksimal 2–4 jam kerja setelah bukti diunggah', // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  estimatedRefundProcessText: 'Maksimal 3–5 hari kerja ke rekening tujuan', // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
  estimatedRescheduleReviewText: 'Maksimal 1x24 jam oleh admin MUA', // GANTI SETELAH WAWANCARA DENGAN PEMILIK USAHA
});

export default GLAM_CONFIG;

