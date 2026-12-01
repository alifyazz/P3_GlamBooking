/**
 * GlamBooking - Utilitas Format, Validasi, Normalisasi, dan Privasi Data
 */
import { GLAM_CONFIG, ORDER_STATUS, PAYMENT_STATUS, REFUND_STATUS } from '../glambooking.config.js';

const BULAN_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const HARI_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

/**
 * Format angka menjadi Rupiah, mis. Rp1.250.000
 */
export function formatRupiah(amount) {
  const num = Number(amount) || 0;
  return 'Rp' + new Intl.NumberFormat('id-ID').format(Math.round(num));
}

/**
 * Format tanggal YYYY-MM-DD menjadi "5 November 2026"
 */
export function formatDateID(dateStr) {
  if (!dateStr) return '-';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const [y, m, d] = parts;
  return `${d} ${BULAN_ID[m - 1] || ''} ${y}`;
}

export function getMonthNameID(monthIndex1Based) {
  return BULAN_ID[monthIndex1Based - 1] || '';
}

export function getDayHeadersID() {
  return HARI_ID;
}

/**
 * Format ISO timestamp ke "26 Nov 2026, 14:25 WIB"
 */
export function formatDateTimeID(isoStr) {
  if (!isoStr) return '-';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return isoStr;
  const d = dt.getDate();
  const m = BULAN_ID[dt.getMonth()]?.slice(0, 3) || '';
  const y = dt.getFullYear();
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${d} ${m} ${y}, ${hh}:${mm} WIB`;
}

/**
 * Format menit menjadi "1 jam 30 menit" atau "45 menit"
 */
export function formatDurationID(minutes) {
  const mins = Number(minutes) || 0;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h} jam ${m} menit`;
  if (h > 0) return `${h} jam`;
  return `${m} menit`;
}

/**
 * Konversi "HH:MM" -> menit sejak 00:00
 */
export function timeToMinutes(timeStr) {
  if (!timeStr || !timeStr.includes(':')) return 0;
  const [hh, mm] = timeStr.split(':').map(Number);
  return hh * 60 + mm;
}

/**
 * Konversi menit sejak 00:00 -> "HH:MM"
 */
export function minutesToTime(totalMinutes) {
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/**
 * Normalisasi nomor WhatsApp:
 * - Hapus spasi, tanda hubung, titik, tanda kurung, +
 * - 08xx -> 628xx
 * - 8xx -> 628xx
 */
export function normalizeWhatsApp(rawPhone) {
  if (!rawPhone) return '';
  let digits = String(rawPhone).replace(/[^\d]/g, '');
  if (digits.startsWith('0')) {
    digits = '62' + digits.slice(1);
  } else if (digits.startsWith('8')) {
    digits = '62' + digits;
  }
  return digits;
}

/**
 * Validasi nomor WhatsApp yang sudah dinormalisasi (628xxxxxxxx)
 */
export function isValidWhatsApp(rawPhone) {
  const normalized = normalizeWhatsApp(rawPhone);
  return /^628\d{8,12}$/.test(normalized);
}

/**
 * Validasi format email sederhana
 */
export function isValidEmail(email) {
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
}

/**
 * Samarkan email untuk privasi di halaman pesanan tanpa login
 * contoh: anindya@email.com -> an***a@email.com
 */
export function maskEmail(email) {
  if (!email || !email.includes('@')) return '***';
  const [local, domain] = email.split('@');
  if (local.length <= 2) return `${local[0]}***@${domain}`;
  return `${local.slice(0, 2)}***${local.slice(-1)}@${domain}`;
}

/**
 * Samarkan nomor WhatsApp untuk privasi
 * contoh: 6281234567890 -> 62812****7890
 */
export function maskPhone(phone) {
  const norm = normalizeWhatsApp(phone);
  if (norm.length < 8) return '***';
  return `${norm.slice(0, 5)}****${norm.slice(-4)}`;
}

/**
 * Hitung selisih hari (integer) dari sekarang/tanggal referensi ke eventDateStr (YYYY-MM-DD)
 */
export function daysUntilDate(eventDateStr, refDate = new Date()) {
  const [y, m, d] = eventDateStr.split('-').map(Number);
  const eventMidnight = new Date(y, m - 1, d, 0, 0, 0, 0);
  const refMidnight = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 0, 0, 0, 0);
  return Math.round((eventMidnight - refMidnight) / (1000 * 60 * 60 * 24));
}

/**
 * Hitung rincian pembatalan & refund berdasarkan GLAM_CONFIG dan jumlah yang sudah dibayar.
 */
export function calculateCancellationBreakdown(order, refDate = new Date()) {
  const paidAmount = getPaidAmount(order);
  const daysLeft = daysUntilDate(order.eventDate, refDate);
  const isBeforeDeadline = daysLeft >= GLAM_CONFIG.cancellationDeadlineDays;

  if (paidAmount <= 0) {
    return {
      paidAmount: 0,
      daysLeft,
      isBeforeDeadline,
      refundPercent: 0,
      deductionPercent: 0,
      deductionAmount: 0,
      refundAmount: 0,
      hasRefund: false,
    };
  }

  const refundPercent = isBeforeDeadline
    ? GLAM_CONFIG.refundPercentBeforeDeadline
    : GLAM_CONFIG.refundPercentAfterDeadline;
  const deductionPercent = 100 - refundPercent;
  const refundAmount = Math.round((paidAmount * refundPercent) / 100);
  const deductionAmount = paidAmount - refundAmount;

  return {
    paidAmount,
    daysLeft,
    isBeforeDeadline,
    refundPercent,
    deductionPercent,
    deductionAmount,
    refundAmount,
    hasRefund: refundAmount > 0,
  };
}

/**
 * Jumlah dana yang benar-benar sudah terverifikasi masuk dari klien
 */
export function getPaidAmount(order) {
  if (!order) return 0;
  if (order.paymentStatus === PAYMENT_STATUS.LUNAS) {
    return Number(order.totalPrice) || 0;
  }
  if (
    order.paymentStatus === PAYMENT_STATUS.DP_LUNAS ||
    (order.paymentStatus === PAYMENT_STATUS.MENUNGGU_VERIFIKASI && order.paymentStage === 'PELUNASAN') ||
    order.dpVerified === true
  ) {
    return Number(order.dpAmount) || 0;
  }
  return 0;
}

/**
 * Salin teks ke clipboard dengan fallback textarea
 */
export async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  return ok;
}

/**
 * Format hitung mundur ke batas waktu ISO string
 */
export function getCountdownParts(deadlineIso, now = new Date()) {
  const target = new Date(deadlineIso).getTime();
  const diff = target - now.getTime();
  if (Number.isNaN(target) || diff <= 0) {
    return { expired: true, text: 'Waktu habis (00:00:00)' };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const hms = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return {
    expired: false,
    text: days > 0 ? `${days} hari ${hms}` : hms,
  };
}

/**
 * Label bahasa Indonesia dan warna badge untuk 3 status resmi
 */
export function getStatusBadges(order) {
  const orderMap = {
    [ORDER_STATUS.MENUNGGU_DP]: { label: 'Menunggu DP', tone: 'warning', icon: '⏳' },
    [ORDER_STATUS.TERKONFIRMASI]: { label: 'Terkonfirmasi', tone: 'success', icon: '✓' },
    [ORDER_STATUS.SELESAI]: { label: 'Selesai', tone: 'primary', icon: '★' },
    [ORDER_STATUS.DIBATALKAN]: { label: 'Dibatalkan', tone: 'danger', icon: '✕' },
    [ORDER_STATUS.KEDALUWARSA]: { label: 'Kedaluwarsa', tone: 'muted', icon: '⌛' },
  };

  const paymentMap = {
    [PAYMENT_STATUS.BELUM_BAYAR]: { label: 'Belum Bayar', tone: 'warning', icon: '💳' },
    [PAYMENT_STATUS.MENUNGGU_VERIFIKASI]: { label: 'Menunggu Verifikasi', tone: 'info', icon: '🔍' },
    [PAYMENT_STATUS.DP_LUNAS]: { label: 'DP Lunas', tone: 'success', icon: '✓' },
    [PAYMENT_STATUS.LUNAS]: { label: 'Lunas', tone: 'success', icon: '✓' },
  };

  const refundMap = {
    [REFUND_STATUS.TIDAK_ADA]: { label: 'Tidak Ada Refund', tone: 'muted', icon: '—' },
    [REFUND_STATUS.DIPROSES]: { label: 'Refund Diproses', tone: 'warning', icon: '↻' },
    [REFUND_STATUS.SELESAI]: { label: 'Refund Selesai', tone: 'success', icon: '✓' },
  };

  return {
    order: orderMap[order.orderStatus] || { label: order.orderStatus, tone: 'muted', icon: '•' },
    payment: paymentMap[order.paymentStatus] || { label: order.paymentStatus, tone: 'muted', icon: '•' },
    refund: refundMap[order.refundStatus] || { label: order.refundStatus, tone: 'muted', icon: '•' },
  };
}

/**
 * Kartu kejelasan status & langkah berikutnya untuk klien (Prinsip Desain Dosen Pembimbing):
 * Selalu menjawab: (a) Posisi sekarang, (b) Langkah berikutnya klien, (c) Apa yang dilakukan MUA & estimasi waktu.
 */
export function getNextStepGuidance(order) {
  if (order.orderStatus === ORDER_STATUS.KEDALUWARSA) {
    return {
      tone: 'muted',
      position: 'Pesanan kedaluwarsa karena batas waktu pembayaran DP terlewati.',
      clientAction: 'Slot waktu telah dilepas kembali. Buat pemesanan baru jika Anda masih membutuhkan layanan MUA.',
      muaAction: 'Tidak ada tindakan dari MUA. Sistem otomatis melepaskan jadwal agar klien lain dapat memesan.',
      estimate: 'Selesai otomatis',
    };
  }

  if (order.orderStatus === ORDER_STATUS.DIBATALKAN) {
    if (order.refundStatus === REFUND_STATUS.DIPROSES) {
      return {
        tone: 'warning',
        position: 'Pesanan dibatalkan. Pengembalian dana (refund) sedang diproses.',
        clientAction: 'Tidak ada tindakan yang perlu dilakukan. Pantau halaman ini untuk melihat bukti transfer refund.',
        muaAction: 'Admin MUA sedang memproses transfer refund ke rekening yang Anda daftarkan dan akan mengunggah buktinya.',
        estimate: GLAM_CONFIG.estimatedRefundProcessText,
      };
    }
    if (order.refundStatus === REFUND_STATUS.SELESAI) {
      return {
        tone: 'success',
        position: 'Pesanan dibatalkan dan dana refund telah dikirim.',
        clientAction: 'Periksa mutasi rekening Anda dan simpan bukti transfer refund di bawah bila diperlukan.',
        muaAction: 'Admin MUA telah mentransfer dana refund dan mengunggah bukti transfer resmi.',
        estimate: 'Refund selesai',
      };
    }
    return {
      tone: 'danger',
      position: 'Pesanan dibatalkan tanpa pengembalian dana.',
      clientAction: 'Anda dapat membuat pemesanan baru kapan saja jika jadwal kembali tersedia.',
      muaAction: 'Slot waktu telah dilepas dari kalender MUA.',
      estimate: 'Selesai',
    };
  }

  if (order.orderStatus === ORDER_STATUS.SELESAI) {
    return {
      tone: 'success',
      position: 'Layanan makeup telah selesai dilaksanakan dan pembayaran lunas.',
      clientAction: 'Anda dapat mengunduh salinan invoice resmi sebagai arsip.',
      muaAction: 'Terima kasih telah mempercayakan momen spesial Anda bersama kami.',
      estimate: 'Pesanan tuntas',
    };
  }

  if (order.orderStatus === ORDER_STATUS.MENUNGGU_DP) {
    if (order.dpProofStatus === 'DITOLAK') {
      return {
        tone: 'danger',
        position: 'Bukti pembayaran DP ditolak oleh admin MUA.',
        clientAction: 'Periksa alasan penolakan di panel pembayaran, lalu unggah ulang bukti transfer yang valid sebelum batas waktu berakhir. Bila terjadi kesalahan nominal transfer, hubungi admin untuk refund manual.',
        muaAction: 'Setelah Anda mengunggah ulang bukti baru, admin MUA akan memeriksa ulang mutasi rekening.',
        estimate: GLAM_CONFIG.estimatedVerificationText,
      };
    }
    if (order.paymentStatus === PAYMENT_STATUS.MENUNGGU_VERIFIKASI) {
      return {
        tone: 'info',
        position: 'Bukti transfer DP sudah diterima dan sedang dicek admin.',
        clientAction: 'Tunggu verifikasi admin. Simpan tautan halaman ini agar mudah memantau perubahan status.',
        muaAction: 'Admin MUA sedang mencocokkan bukti transfer dengan mutasi rekening tujuan dan mengunci kalender.',
        estimate: GLAM_CONFIG.estimatedVerificationText,
      };
    }
    return {
      tone: 'warning',
      position: 'Slot jadwal ditahan sementara. Menunggu transfer dan unggah bukti DP.',
      clientAction: 'Transfer DP tepat sesuai nominal unik ke rekening tujuan, lalu unggah foto/PDF bukti bayar sebelum hitung mundur berakhir.',
      muaAction: 'Setelah bukti diunggah, admin MUA akan memverifikasi transfer dan mengonfirmasi jadwal Anda.',
      estimate: GLAM_CONFIG.estimatedVerificationText,
    };
  }

  if (order.orderStatus === ORDER_STATUS.TERKONFIRMASI) {
    if (order.rescheduleRequest && order.rescheduleRequest.status === 'MENUNGGU_ADMIN') {
      return {
        tone: 'info',
        position: 'Jadwal utama terkonfirmasi. Permintaan ubah jadwal melewati batas dan sedang ditinjau admin.',
        clientAction: 'Jadwal lama Anda tetap berlaku sampai ada keputusan. Tunggu konfirmasi admin pada halaman ini.',
        muaAction: 'Admin MUA sedang meninjau ketersediaan jadwal baru yang Anda ajukan.',
        estimate: GLAM_CONFIG.estimatedRescheduleReviewText,
      };
    }

    if (order.settlementProofStatus === 'DITOLAK') {
      return {
        tone: 'danger',
        position: 'Jadwal terkonfirmasi, namun bukti pelunasan ditolak admin.',
        clientAction: 'Periksa alasan penolakan pada bagian Pelunasan dan unggah ulang bukti transfer sisa pembayaran yang valid.',
        muaAction: 'Admin MUA akan memverifikasi ulang bukti pelunasan setelah Anda mengunggah ulang.',
        estimate: GLAM_CONFIG.estimatedVerificationText,
      };
    }

    if (order.paymentStatus === PAYMENT_STATUS.MENUNGGU_VERIFIKASI && order.paymentStage === 'PELUNASAN') {
      return {
        tone: 'info',
        position: 'Jadwal terkonfirmasi. Bukti pelunasan sedang diverifikasi admin.',
        clientAction: 'Tunggu verifikasi pelunasan. Anda tetap dapat mengunduh invoice DP atau meninjau detail jadwal.',
        muaAction: 'Admin MUA sedang memeriksa mutasi pelunasan untuk mengubah status pembayaran menjadi LUNAS.',
        estimate: GLAM_CONFIG.estimatedVerificationText,
      };
    }

    if (order.paymentStatus === PAYMENT_STATUS.LUNAS) {
      return {
        tone: 'success',
        position: 'Jadwal terkonfirmasi dan seluruh pembayaran sudah LUNAS.',
        clientAction: 'Unduh invoice lunas Anda dan bersiap untuk hari-H sesuai jam mulai yang disepakati.',
        muaAction: 'Tim MUA akan hadir sesuai jadwal dan lokasi acara, lalu menandai pesanan SELESAI setelah layanan tuntas.',
        estimate: `Sesuai tanggal acara (${formatDateID(order.eventDate)})`,
      };
    }

    return {
      tone: 'success',
      position: 'DP Lunas & Jadwal Resmi Terkonfirmasi.',
      clientAction: 'Anda sudah dapat mengunduh invoice resmi. Lakukan transfer sisa pelunasan dan unggah buktinya sebelum/saat hari-H.',
      muaAction: 'Jadwal telah masuk kalender MUA. Admin siap memverifikasi pelunasan atau memproses ubah jadwal jika diperlukan.',
      estimate: GLAM_CONFIG.estimatedVerificationText,
    };
  }

  return {
    tone: 'info',
    position: 'Status pesanan aktif.',
    clientAction: 'Pantau rincian pesanan pada halaman ini.',
    muaAction: 'Tim MUA memantau pesanan Anda.',
    estimate: '-',
  };
}

