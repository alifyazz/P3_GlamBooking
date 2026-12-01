import GLAM_CONFIG, {
  ORDER_STATUS,
  PAYMENT_STATUS,
  PROOF_REVIEW_STATUS,
  REFUND_STATUS,
} from '../glambooking.config.js';
import {
  cancelOrder,
  getAvailability,
  getOrderByToken,
  requestReschedule,
  uploadPaymentProof,
} from '../services/api.js';
import { initClientLayout, showToast } from '../components/layout.js';
import {
  calculateCancellationBreakdown,
  copyToClipboard,
  daysUntilDate,
  formatDateID,
  formatDateTimeID,
  formatDurationID,
  formatRupiah,
  getCountdownParts,
  getMonthNameID,
  getNextStepGuidance,
  getStatusBadges,
  maskEmail,
  maskPhone,
} from '../utils/format.js';

let currentOrder = null;
let countdownTimer = null;

document.addEventListener('DOMContentLoaded', () => {
  initClientLayout();
  initModals();
  loadOrder();
});

function initModals() {
  [
    ['invoiceModal', 'closeInvoiceModal'],
    ['rescheduleModal', 'closeRescheduleModal'],
    ['cancelModal', 'closeCancelModal'],
  ].forEach(([modalId, closeId]) => {
    const modal = document.getElementById(modalId);
    const closeBtn = document.getElementById(closeId);
    closeBtn?.addEventListener('click', () => modal?.classList.remove('active'));
    modal?.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('active');
    });
  });
}

async function loadOrder() {
  const root = document.getElementById('pesananRoot');
  const loadingEl = document.getElementById('orderLoadingState');
  const errorEl = document.getElementById('orderErrorState');
  const errorMsg = document.getElementById('orderErrorMsg');
  const contentEl = document.getElementById('orderContent');

  const token = root?.dataset.orderToken;
  if (!token) return;

  loadingEl.hidden = false;
  errorEl.hidden = true;
  contentEl.hidden = true;

  try {
    currentOrder = await getOrderByToken(token);
    loadingEl.hidden = true;
    contentEl.hidden = false;
    renderOrderPage(currentOrder);
  } catch (err) {
    loadingEl.hidden = true;
    errorEl.hidden = false;
    errorMsg.textContent = err.message || 'Pesanan tidak ditemukan.';
  }
}

function renderOrderPage(order) {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }

  const contentEl = document.getElementById('orderContent');
  const badges = getStatusBadges(order);
  const guidance = getNextStepGuidance(order);

  const canDownloadInvoice =
    order.orderStatus === ORDER_STATUS.TERKONFIRMASI || order.orderStatus === ORDER_STATUS.SELESAI;
  const canReschedule = order.orderStatus === ORDER_STATUS.TERKONFIRMASI;
  const canCancel =
    order.orderStatus === ORDER_STATUS.MENUNGGU_DP || order.orderStatus === ORDER_STATUS.TERKONFIRMASI;

  contentEl.innerHTML = `
    <!-- 1. Kartu Header Ringkas + 3 Status -->
    <div class="order-header-card">
      <div>
        <div style="font-size:0.78rem; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.6px;">Kode Pesanan</div>
        <div class="order-code-display">${order.orderCode}</div>
        <div style="font-size:0.86rem; color:var(--text-muted); margin-top:0.25rem;">
          Pemesan: <strong>${order.customerName}</strong> • Email: ${maskEmail(order.customerEmail)} • WA: ${maskPhone(order.customerPhone)}
        </div>
      </div>
      <div class="status-badges-row" aria-label="Status Pesanan, Pembayaran, dan Refund">
        <span class="status-pill" data-tone="${badges.order.tone}">${badges.order.icon} Pesanan: ${badges.order.label}</span>
        <span class="status-pill" data-tone="${badges.payment.tone}">${badges.payment.icon} Bayar: ${badges.payment.label}</span>
        <span class="status-pill" data-tone="${badges.refund.tone}">${badges.refund.icon} ${badges.refund.label}</span>
      </div>
    </div>

    <!-- 2. Kartu Langkah Berikutnya (Prinsip Kejelasan) -->
    <section class="clarity-strip" aria-label="Panduan Posisi dan Langkah Berikutnya">
      <div>
        <div class="clarity-item-label">Posisi Proses Saat Ini</div>
        <div class="clarity-item-value">${guidance.position}</div>
      </div>
      <div>
        <div class="clarity-item-label">Langkah Berikutnya (Anda)</div>
        <div class="clarity-item-value">${guidance.clientAction}</div>
      </div>
      <div>
        <div class="clarity-item-label">Tindakan MUA &amp; Estimasi</div>
        <div class="clarity-item-value">${guidance.muaAction}<br><small style="color:var(--accent-coral-hover);">Estimasi: ${guidance.estimate}</small></div>
      </div>
    </section>

    <!-- 3. Linimasa Status -->
    ${renderTimeline(order)}

    <!-- 4. Grid Utama: Kolom Kiri (Pembayaran / Pelunasan / Refund) & Kolom Kanan (Detail & Aksi) -->
    <div class="order-grid">
      <div>
        ${renderPaymentSection(order)}
        ${renderSettlementSection(order)}
        ${renderRefundSection(order)}
        ${renderRescheduleNotice(order)}
      </div>

      <div>
        <!-- Rincian Jadwal & Layanan -->
        <section class="order-card">
          <h2 class="order-card-title">Rincian Jadwal &amp; Biaya</h2>
          <div class="detail-kv-list" style="margin-bottom: 1.15rem;">
            <span class="detail-kv-label">Paket Utama</span>
            <span class="detail-kv-value">${order.packageName}</span>
            <span class="detail-kv-label">Add-on</span>
            <span class="detail-kv-value">${order.addons?.length ? order.addons.map((a) => a.name).join(', ') : 'Tidak ada'}</span>
            <span class="detail-kv-label">Tanggal Acara</span>
            <span class="detail-kv-value">${formatDateID(order.eventDate)}</span>
            <span class="detail-kv-label">Jam Layanan</span>
            <span class="detail-kv-value">${order.startTime}–${order.endTime} WIB (${formatDurationID(order.totalDurationMinutes)})</span>
            <span class="detail-kv-label">Lokasi</span>
            <span class="detail-kv-value">${order.eventLocation}</span>
            ${order.notes ? `<span class="detail-kv-label">Catatan</span><span class="detail-kv-value">${order.notes}</span>` : ''}
          </div>

          <table class="cost-table" style="margin-bottom: 1.25rem;">
            <tr><td>Harga Paket</td><td>${formatRupiah(order.packagePrice)}</td></tr>
            <tr><td>Add-on</td><td>${formatRupiah(order.addonsPrice)}</td></tr>
            <tr class="is-total"><td>Total Biaya</td><td>${formatRupiah(order.totalPrice)}</td></tr>
            <tr><td>DP ${GLAM_CONFIG.dpPercentage}% (+ kode unik ${order.uniqueCode})</td><td>${formatRupiah(order.dpAmount)}</td></tr>
            <tr><td>Sisa Pelunasan</td><td>${formatRupiah(order.remainingAmount)}</td></tr>
          </table>

          <!-- Tombol Aksi Klien -->
          <div style="display:flex; flex-direction:column; gap:0.65rem;">
            <button type="button" class="btn btn-solid-mauve btn-block" id="btnDownloadInvoice" ${canDownloadInvoice ? '' : 'disabled'}>
              📄 Unduh / Cetak Invoice
            </button>
            ${!canDownloadInvoice ? `<small style="color:var(--text-muted); font-size:0.78rem;">Tombol invoice aktif otomatis setelah DP diverifikasi (status Terkonfirmasi).</small>` : ''}

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.65rem; margin-top:0.25rem;">
              <button type="button" class="btn btn-outline-mauve btn-sm" id="btnOpenReschedule" ${canReschedule ? '' : 'disabled'}>
                🗓 Ubah Jadwal
              </button>
              <button type="button" class="btn btn-danger-outline btn-sm" id="btnOpenCancel" ${canCancel ? '' : 'disabled'}>
                ✕ Batalkan
              </button>
            </div>
            ${!canReschedule && order.orderStatus === ORDER_STATUS.MENUNGGU_DP ? `<small style="color:var(--text-muted); font-size:0.78rem;">Ubah jadwal tersedia setelah pesanan Terkonfirmasi.</small>` : ''}
          </div>
        </section>

        <!-- Riwayat Aktivitas -->
        <section class="order-card">
          <h2 class="order-card-title">Riwayat Aktivitas</h2>
          <ul class="activity-list">
            ${(order.activityLog || [])
              .slice()
              .reverse()
              .map(
                (log) => `
              <li class="activity-item">
                <div class="activity-meta">${formatDateTimeID(log.timestamp)} • <strong>${log.actor}</strong></div>
                <div>${log.action}</div>
              </li>`
              )
              .join('')}
          </ul>
        </section>
      </div>
    </div>
  `;

  bindOrderPageEvents(order);
  startCountdownIfNeeded(order);
}

function renderTimeline(order) {
  if (order.orderStatus === ORDER_STATUS.DIBATALKAN) {
    return `
      <div class="alert-banner danger" role="status">
        <strong>Pesanan Dibatalkan.</strong> Slot jadwal sudah dilepas kembali. Status refund: <strong>${order.refundStatus}</strong>.
      </div>`;
  }
  if (order.orderStatus === ORDER_STATUS.KEDALUWARSA) {
    return `
      <div class="alert-banner warning" role="status">
        <strong>Pesanan Kedaluwarsa.</strong> Batas waktu pembayaran DP terlewati tanpa unggahan bukti bayar, sehingga slot jadwal dilepas otomatis.
      </div>`;
  }

  let currentIdx = 1; // 0: Booking dibuat, 1: Menunggu DP, 2: Menunggu verifikasi, 3: Terkonfirmasi, 4: Pelunasan, 5: Selesai
  if (order.orderStatus === ORDER_STATUS.SELESAI) {
    currentIdx = 5;
  } else if (order.orderStatus === ORDER_STATUS.TERKONFIRMASI) {
    currentIdx = order.paymentStatus === PAYMENT_STATUS.LUNAS ? 4 : 3;
  } else if (order.paymentStatus === PAYMENT_STATUS.MENUNGGU_VERIFIKASI) {
    currentIdx = 2;
  } else {
    currentIdx = 1;
  }

  const steps = [
    'Booking dibuat',
    'Menunggu DP',
    'Menunggu verifikasi',
    'Terkonfirmasi',
    'Pelunasan',
    'Selesai',
  ];

  return `
    <div class="order-timeline" aria-label="Linimasa Status Pesanan">
      ${steps
        .map((label, idx) => {
          const cls = idx < currentIdx ? 'is-done' : idx === currentIdx ? 'is-current' : '';
          const icon = idx < currentIdx ? '✓' : String(idx + 1);
          return `
            <div class="timeline-step ${cls}">
              <div class="timeline-dot" aria-hidden="true">${icon}</div>
              <div class="timeline-label">${label}</div>
            </div>`;
        })
        .join('')}
    </div>`;
}

function formatUniqueNominalHtml(amount) {
  const full = formatRupiah(amount);
  const digits = String(Math.round(amount));
  if (digits.length <= 3) return full;
  const prefix = formatRupiah(Number(digits.slice(0, -3)) * 1000).replace(/000$/, '');
  const lastThree = digits.slice(-3);
  return `${prefix}<span class="unique-digits-pill">${lastThree}</span>`;
}

function renderPaymentSection(order) {
  if (order.orderStatus === ORDER_STATUS.KEDALUWARSA) {
    return `
      <section class="order-card">
        <h2 class="order-card-title">Pembayaran DP</h2>
        <div class="alert-banner warning">
          Waktu pembayaran DP telah habis pada ${formatDateTimeID(order.dpDeadlineAt)}. Silakan buat booking baru apabila ingin menjadwalkan ulang.
        </div>
        <a href="/booking" class="btn btn-solid-mauve btn-sm">Buat Booking Baru</a>
      </section>`;
  }

  if (order.orderStatus === ORDER_STATUS.DIBATALKAN) {
    return `
      <section class="order-card">
        <h2 class="order-card-title">Status Pembayaran Sebelum Batal</h2>
        <p style="font-size:0.9rem;">Status pembayaran tercatat: <strong>${order.paymentStatus}</strong>.</p>
      </section>`;
  }

  // Jika sudah terkonfirmasi / DP sudah lunas, tampilkan ringkasan DP terverifikasi
  if (order.dpVerified || order.orderStatus === ORDER_STATUS.TERKONFIRMASI || order.orderStatus === ORDER_STATUS.SELESAI) {
    return `
      <section class="order-card">
        <h2 class="order-card-title">
          <span>Pembayaran DP (${GLAM_CONFIG.dpPercentage}%)</span>
          <span class="status-pill" data-tone="success">✓ Terverifikasi</span>
        </h2>
        <p style="font-size:0.9rem; margin-bottom:0.75rem;">
          Pembayaran DP sebesar <strong>${formatRupiah(order.dpAmount)}</strong> telah diverifikasi oleh admin MUA.
        </p>
        ${order.dpProof?.previewUrl ? `
          <div class="upload-preview-box">
            <img src="${order.dpProof.previewUrl}" alt="Bukti transfer DP terverifikasi">
            <div style="font-size:0.8rem; color:var(--text-muted); margin-top:0.5rem;">
              ${order.dpProof.originBank} a.n. ${order.dpProof.senderName} • Diunggah ${formatDateTimeID(order.dpProof.uploadedAt)}
            </div>
          </div>` : ''}
      </section>`;
  }

  // Status MENUNGGU_DP -> Menunggu Verifikasi
  if (order.paymentStatus === PAYMENT_STATUS.MENUNGGU_VERIFIKASI && order.paymentStage === 'DP') {
    return `
      <section class="order-card">
        <h2 class="order-card-title">
          <span>Pembayaran DP</span>
          <span class="status-pill" data-tone="info">🔍 Bukti diterima, sedang dicek</span>
        </h2>
        <div class="alert-banner info">
          <strong>Bukti diterima, sedang dicek oleh admin MUA.</strong> Estimasi verifikasi: ${GLAM_CONFIG.estimatedVerificationText}. Slot Anda tetap ditahan selama proses pengecekan.
        </div>
        ${order.dpProof ? renderProofSummary(order.dpProof) : ''}
      </section>`;
  }

  // Status MENUNGGU_DP -> BELUM_BAYAR atau bukti DITOLAK
  const isRejected = order.dpProofStatus === PROOF_REVIEW_STATUS.DITOLAK;
  return `
    <section class="order-card">
      <div class="order-card-title">
        <h2>Pembayaran DP (${GLAM_CONFIG.dpPercentage}%)</h2>
        <div class="countdown-box" id="dpCountdownBox">⏱ Memuat hitung mundur...</div>
      </div>

      ${isRejected ? `
        <div class="alert-banner danger" role="alert">
          <strong>Bukti Pembayaran Ditolak Admin:</strong><br>
          ${order.dpRejectionReason || 'Bukti transfer tidak valid.'}
          <div style="margin-top:0.5rem; font-size:0.84rem;">
            Silakan unggah ulang bukti transfer yang benar selama slot masih ditahan. Bila Anda terlanjur salah transfer nominal, hubungi admin untuk proses refund manual.
          </div>
        </div>` : ''}

      <div class="bank-transfer-box">
        <div style="font-size:0.8rem; color:var(--text-muted); margin-bottom:0.25rem;">Rekening Tujuan Transfer</div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
          <div>
            <strong style="font-size:1.08rem; color:var(--mauve-dark);">${GLAM_CONFIG.bankAccount.bankName} — ${GLAM_CONFIG.bankAccount.accountNumber}</strong>
            <div style="font-size:0.86rem;">a.n. ${GLAM_CONFIG.bankAccount.accountHolder}</div>
          </div>
          <button type="button" class="btn btn-outline-mauve btn-sm copy-bank-btn">Salin No. Rekening</button>
        </div>
      </div>

      <div class="unique-nominal-box">
        <div style="font-size:0.8rem; color:#7A5200; font-weight:600;">Nominal DP dengan 3 Digit Kode Unik</div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem; margin:0.35rem 0;">
          <div class="unique-nominal-amount">${formatUniqueNominalHtml(order.dpAmount)}</div>
          <button type="button" class="btn btn-outline-mauve btn-sm" id="copyUniqueNominalBtn" data-amount="${order.dpAmount}">Salin Nominal</button>
        </div>
        <p style="font-size:0.84rem; color:#7A5200;">
          <strong>Penting:</strong> Transfer tepat sesuai nominal hingga 3 digit terakhir (<code>${order.uniqueCode}</code>) agar mutasi Anda mudah diverifikasi tanpa tertukar dengan klien lain.
        </p>
      </div>

      ${renderProofUploadForm('DP', isRejected ? 'Unggah Ulang Bukti Transfer DP' : 'Unggah Bukti Transfer DP')}
    </section>`;
}

function renderSettlementSection(order) {
  if (order.orderStatus !== ORDER_STATUS.TERKONFIRMASI && order.orderStatus !== ORDER_STATUS.SELESAI) {
    return '';
  }

  if (order.paymentStatus === PAYMENT_STATUS.LUNAS || order.orderStatus === ORDER_STATUS.SELESAI) {
    return `
      <section class="order-card">
        <h2 class="order-card-title">
          <span>Pelunasan Sisa Pembayaran</span>
          <span class="status-pill" data-tone="success">✓ LUNAS</span>
        </h2>
        <p style="font-size:0.9rem; margin-bottom:0.75rem;">
          Seluruh sisa pelunasan sebesar <strong>${formatRupiah(order.remainingAmount)}</strong> telah diverifikasi lunas.
        </p>
        ${order.settlementProof ? renderProofSummary(order.settlementProof) : ''}
      </section>`;
  }

  if (order.paymentStatus === PAYMENT_STATUS.MENUNGGU_VERIFIKASI && order.paymentStage === 'PELUNASAN') {
    return `
      <section class="order-card">
        <h2 class="order-card-title">
          <span>Pelunasan Sisa Pembayaran</span>
          <span class="status-pill" data-tone="info">🔍 Bukti diterima, sedang dicek</span>
        </h2>
        <div class="alert-banner info">
          Bukti pelunasan sebesar <strong>${formatRupiah(order.remainingAmount)}</strong> sedang diperiksa admin MUA (${GLAM_CONFIG.estimatedVerificationText}).
        </div>
        ${order.settlementProof ? renderProofSummary(order.settlementProof) : ''}
      </section>`;
  }

  const isRejected = order.settlementProofStatus === PROOF_REVIEW_STATUS.DITOLAK;
  return `
    <section class="order-card">
      <h2 class="order-card-title">
        <span>Pelunasan Sisa Tagihan</span>
        <span class="status-pill" data-tone="warning">Sisa: ${formatRupiah(order.remainingAmount)}</span>
      </h2>

      ${isRejected ? `
        <div class="alert-banner danger" role="alert">
          <strong>Bukti Pelunasan Ditolak Admin:</strong><br>
          ${order.settlementRejectionReason || 'Bukti pelunasan tidak valid.'}
        </div>` : ''}

      <div class="bank-transfer-box">
        <div style="font-size:0.8rem; color:var(--text-muted); margin-bottom:0.25rem;">Transfer Sisa Pelunasan (${formatRupiah(order.remainingAmount)}) ke:</div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
          <div>
            <strong>${GLAM_CONFIG.bankAccount.bankName} — ${GLAM_CONFIG.bankAccount.accountNumber}</strong>
            <div style="font-size:0.86rem;">a.n. ${GLAM_CONFIG.bankAccount.accountHolder}</div>
          </div>
          <button type="button" class="btn btn-outline-mauve btn-sm copy-bank-btn">Salin No. Rekening</button>
        </div>
      </div>

      ${renderProofUploadForm('PELUNASAN', isRejected ? 'Unggah Ulang Bukti Pelunasan' : 'Unggah Bukti Pelunasan')}
    </section>`;
}

function renderProofSummary(proof) {
  return `
    <div class="upload-preview-box">
      ${proof.previewUrl && !String(proof.fileType).includes('pdf')
        ? `<img src="${proof.previewUrl}" alt="Pratinjau bukti transfer">`
        : `<div style="padding:0.75rem; font-weight:600; color:var(--mauve-dark);">📄 Dokumen PDF: ${proof.fileName}</div>`}
      <div style="font-size:0.82rem; color:var(--text-muted); margin-top:0.5rem;">
        Bank Asal: <strong>${proof.originBank}</strong> • Atas Nama: <strong>${proof.senderName}</strong><br>
        Diunggah: ${formatDateTimeID(proof.uploadedAt)}
      </div>
    </div>`;
}

function renderProofUploadForm(stage, titleText) {
  const prefix = stage === 'PELUNASAN' ? 'settlement' : 'dp';
  return `
    <form class="proof-upload-form" data-stage="${stage}" novalidate>
      <h3 style="font-size:1.05rem; margin-bottom:0.75rem;">${titleText}</h3>

      <div class="form-group">
        <label class="form-label" for="${prefix}SenderName">Nama Pemilik Rekening Pengirim <span style="color:#B31D38;">*</span></label>
        <input type="text" id="${prefix}SenderName" class="form-control proof-sender" placeholder="Contoh: Nadia Kusuma" required>
        <span class="field-error err-sender"></span>
      </div>

      <div class="form-group">
        <label class="form-label" for="${prefix}OriginBank">Bank / E-Wallet Asal <span style="color:#B31D38;">*</span></label>
        <input type="text" id="${prefix}OriginBank" class="form-control proof-bank" placeholder="Contoh: BCA / Mandiri / BRI / GoPay" required>
        <span class="field-error err-bank"></span>
      </div>

      <div class="form-group">
        <label class="form-label" for="${prefix}ProofFile">File Bukti Transfer (JPG, PNG, atau PDF maks ${GLAM_CONFIG.maxProofSizeMB} MB) <span style="color:#B31D38;">*</span></label>
        <input type="file" id="${prefix}ProofFile" class="form-control proof-file" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" required>
        <span class="field-error err-file"></span>
        <div class="upload-preview-box proof-preview" hidden></div>
      </div>

      <button type="submit" class="btn btn-solid-mauve btn-block">Kirim Bukti Pembayaran</button>
    </form>`;
}

function renderRefundSection(order) {
  if (order.refundStatus === REFUND_STATUS.TIDAK_ADA && !order.refundInfo) return '';
  const info = order.refundInfo || {};
  const isDone = order.refundStatus === REFUND_STATUS.SELESAI;

  return `
    <section class="order-card">
      <h2 class="order-card-title">
        <span>Informasi Refund</span>
        <span class="status-pill" data-tone="${isDone ? 'success' : 'warning'}">
          ${isDone ? '✓ Refund Selesai' : '↻ Refund Diproses'}
        </span>
      </h2>

      <div class="detail-kv-list" style="margin-bottom: 1rem;">
        <span class="detail-kv-label">Dana Dibayar</span>
        <span class="detail-kv-value">${formatRupiah(info.paidAmount || 0)}</span>
        <span class="detail-kv-label">Potongan (${info.deductionPercent || 0}%)</span>
        <span class="detail-kv-value">-${formatRupiah(info.deductionAmount || 0)}</span>
        <span class="detail-kv-label">Jumlah Refund (${info.refundPercent || 0}%)</span>
        <span class="detail-kv-value"><strong style="color:var(--mauve-dark);">${formatRupiah(info.refundAmount || 0)}</strong></span>
        <span class="detail-kv-label">Rekening Tujuan</span>
        <span class="detail-kv-value">${info.bankName || '-'} — ${info.accountNumber || '-'} a.n. ${info.accountHolder || '-'}</span>
      </div>

      ${isDone && info.proofImageUrl ? `
        <div class="upload-preview-box">
          <div style="font-size:0.82rem; font-weight:600; color:#1D5E22; margin-bottom:0.5rem;">Bukti Transfer Refund dari Admin MUA</div>
          <img src="${info.proofImageUrl}" alt="Bukti transfer refund selesai">
          <div style="font-size:0.78rem; color:var(--text-muted); margin-top:0.4rem;">Selesai pada ${formatDateTimeID(info.completedAt)}</div>
        </div>` : `
        <div class="alert-banner warning">
          Admin MUA sedang memproses pengembalian dana (${GLAM_CONFIG.estimatedRefundProcessText}). Bukti transfer akan muncul di sini setelah selesai.
        </div>`}
    </section>`;
}

function renderRescheduleNotice(order) {
  if (!order.rescheduleRequest) return '';
  const req = order.rescheduleRequest;
  if (req.status === 'MENUNGGU_ADMIN') {
    return `
      <section class="order-card">
        <h2 class="order-card-title">
          <span>Pengajuan Ubah Jadwal</span>
          <span class="status-pill" data-tone="info">Menunggu Admin</span>
        </h2>
        <div class="alert-banner info">
          Anda mengajukan pindah jadwal ke <strong>${formatDateID(req.requestedDate)} (${req.requestedStartTime}–${req.requestedEndTime} WIB)</strong>. Karena melewati batas H-${GLAM_CONFIG.rescheduleDeadlineDays}, pengajuan diteruskan ke admin. <strong>Jadwal lama Anda (${formatDateID(order.eventDate)} ${order.startTime}–${order.endTime} WIB) tetap berlaku sampai ada keputusan.</strong>
        </div>
      </section>`;
  }
  if (req.status === 'DITOLAK_ADMIN') {
    return `
      <section class="order-card">
        <h2 class="order-card-title">Pengajuan Ubah Jadwal Ditolak</h2>
        <div class="alert-banner danger">
          Pengajuan pindah ke ${formatDateID(req.requestedDate)} (${req.requestedStartTime}–${req.requestedEndTime} WIB) tidak dapat disetujui admin. Jadwal lama tetap berlaku.
        </div>
      </section>`;
  }
  return '';
}

function bindOrderPageEvents(order) {
  document.querySelectorAll('.copy-bank-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await copyToClipboard(GLAM_CONFIG.bankAccount.accountNumber);
      showToast('Nomor rekening tujuan disalin!');
    });
  });

  document.getElementById('copyUniqueNominalBtn')?.addEventListener('click', async (e) => {
    await copyToClipboard(e.currentTarget.dataset.amount);
    showToast('Nominal DP tepat disalin!');
  });

  // Upload bukti bayar (DP & Pelunasan)
  document.querySelectorAll('.proof-upload-form').forEach((form) => {
    const fileInput = form.querySelector('.proof-file');
    const previewBox = form.querySelector('.proof-preview');
    const errFile = form.querySelector('.err-file');
    const errSender = form.querySelector('.err-sender');
    const errBank = form.querySelector('.err-bank');
    let selectedFileMeta = null;

    fileInput?.addEventListener('change', () => {
      errFile.textContent = '';
      previewBox.hidden = true;
      selectedFileMeta = null;
      const file = fileInput.files?.[0];
      if (!file) return;

      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const validType = GLAM_CONFIG.allowedProofExtensions.includes(ext);
      const maxBytes = GLAM_CONFIG.maxProofSizeMB * 1024 * 1024;

      if (!validType) {
        errFile.textContent = `Format file tidak didukung. Gunakan: ${GLAM_CONFIG.allowedProofExtensions.join(', ').toUpperCase()}.`;
        fileInput.value = '';
        return;
      }
      if (file.size > maxBytes) {
        errFile.textContent = `Ukuran file melebihi batas maksimal ${GLAM_CONFIG.maxProofSizeMB} MB.`;
        fileInput.value = '';
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        selectedFileMeta = {
          fileName: file.name,
          fileType: file.type || ext,
          fileSize: file.size,
          previewUrl: String(reader.result || ''),
        };
        previewBox.hidden = false;
        if (file.type.startsWith('image/')) {
          previewBox.innerHTML = `<img src="${selectedFileMeta.previewUrl}" alt="Pratinjau bukti"><div style="font-size:0.78rem; color:var(--text-muted); margin-top:0.35rem;">${file.name} (${Math.round(file.size / 1024)} KB)</div>`;
        } else {
          previewBox.innerHTML = `<div style="font-weight:600; color:var(--mauve-dark);">📄 PDF Siap Diunggah: ${file.name} (${Math.round(file.size / 1024)} KB)</div>`;
        }
      };
      reader.readAsDataURL(file);
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errSender.textContent = '';
      errBank.textContent = '';
      errFile.textContent = '';

      const senderName = form.querySelector('.proof-sender').value.trim();
      const originBank = form.querySelector('.proof-bank').value.trim();
      let ok = true;

      if (senderName.length < 2) {
        errSender.textContent = 'Isi nama pemilik rekening pengirim.';
        ok = false;
      }
      if (originBank.length < 2) {
        errBank.textContent = 'Isi nama bank atau e-wallet asal.';
        ok = false;
      }
      if (!selectedFileMeta) {
        errFile.textContent = 'Pilih file bukti transfer (JPG/PNG/PDF maks 5 MB).';
        ok = false;
      }
      if (!ok) return;

      const submitBtn = form.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Mengunggah bukti...';

      try {
        currentOrder = await uploadPaymentProof(order.token, {
          stage: form.dataset.stage,
          senderName,
          originBank,
          ...selectedFileMeta,
        });
        showToast('Bukti pembayaran diterima dan sedang menunggu verifikasi admin.');
        renderOrderPage(currentOrder);
      } catch (err) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Kirim Bukti Pembayaran';
        showToast(err.message || 'Gagal mengunggah bukti.');
        loadOrder();
      }
    });
  });

  document.getElementById('btnDownloadInvoice')?.addEventListener('click', () => openInvoiceModal(order));
  document.getElementById('btnOpenReschedule')?.addEventListener('click', () => openRescheduleModal(order));
  document.getElementById('btnOpenCancel')?.addEventListener('click', () => openCancelModal(order));
}

function startCountdownIfNeeded(order) {
  const box = document.getElementById('dpCountdownBox');
  if (!box || order.orderStatus !== ORDER_STATUS.MENUNGGU_DP || !order.dpDeadlineAt) return;

  const tick = () => {
    const parts = getCountdownParts(order.dpDeadlineAt);
    if (parts.expired) {
      box.textContent = '⌛ Batas waktu bayar habis';
      clearInterval(countdownTimer);
      countdownTimer = null;
      if (order.paymentStatus === PAYMENT_STATUS.BELUM_BAYAR) {
        loadOrder();
      }
    } else {
      box.textContent = `⏱ Sisa waktu bayar: ${parts.text}`;
    }
  };
  tick();
  countdownTimer = setInterval(tick, 1000);
}

// ============================================================================
// MODAL INVOICE & PRINT VIEW
// ============================================================================
function openInvoiceModal(order) {
  const modal = document.getElementById('invoiceModal');
  const body = document.getElementById('invoiceModalBody');
  const printArea = document.getElementById('printInvoiceArea');

  const html = `
    <div style="border: 1px solid rgba(74,30,43,0.18); border-radius: 12px; padding: 1.5rem; background:#FFF;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:1rem; border-bottom:2px solid #4A1E2B; padding-bottom:1rem; margin-bottom:1rem;">
        <div>
          <h2 id="invoiceModalTitle" style="font-size:1.5rem; color:#4A1E2B;">INVOICE RESMI GLAMBOOKING</h2>
          <div style="font-size:0.86rem; color:#57454A;">${GLAM_CONFIG.businessName} • ${GLAM_CONFIG.whatsappDisplay}</div>
          <div style="font-size:0.82rem; color:#8E7A80;">${GLAM_CONFIG.studioAddress}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:0.78rem; color:#8E7A80;">Kode Pesanan</div>
          <strong style="font-size:1.25rem; color:#4A1E2B;">${order.orderCode}</strong>
          <div style="font-size:0.8rem; color:#1D5E22; font-weight:700;">Status Bayar: ${order.paymentStatus}</div>
        </div>
      </div>

      <div class="detail-kv-list" style="margin-bottom:1rem;">
        <span class="detail-kv-label">Nama Klien</span>
        <span class="detail-kv-value">${order.customerName}</span>
        <span class="detail-kv-label">Kontak</span>
        <span class="detail-kv-value">${maskEmail(order.customerEmail)} / ${maskPhone(order.customerPhone)}</span>
        <span class="detail-kv-label">Jadwal Acara</span>
        <span class="detail-kv-value">${formatDateID(order.eventDate)} (${order.startTime}–${order.endTime} WIB)</span>
        <span class="detail-kv-label">Lokasi</span>
        <span class="detail-kv-value">${order.eventLocation}</span>
      </div>

      <table class="cost-table" style="margin-bottom:1rem;">
        <tr><td>${order.packageName} (${formatDurationID(order.totalDurationMinutes)})</td><td>${formatRupiah(order.packagePrice)}</td></tr>
        ${(order.addons || []).map((a) => `<tr><td>Add-on: ${a.name}</td><td>${formatRupiah(a.price)}</td></tr>`).join('')}
        <tr class="is-total"><td>Total Tagihan</td><td>${formatRupiah(order.totalPrice)}</td></tr>
        <tr><td>DP Terverifikasi (+ kode unik ${order.uniqueCode})</td><td>${formatRupiah(order.dpAmount)}</td></tr>
        <tr><td>Sisa Pelunasan</td><td>${order.paymentStatus === PAYMENT_STATUS.LUNAS ? 'Rp0 (LUNAS)' : formatRupiah(order.remainingAmount)}</td></tr>
      </table>

      <p style="font-size:0.78rem; color:#8E7A80;">Dicetak dari halaman pesanan GlamBooking pada ${new Date().toLocaleString('id-ID')}.</p>
    </div>`;

  body.innerHTML = `
    ${html}
    <div style="display:flex; justify-content:flex-end; gap:0.75rem; margin-top:1.25rem;">
      <button type="button" class="btn btn-solid-mauve" id="triggerPrintInvoiceBtn">🖨 Cetak / Simpan PDF</button>
    </div>`;
  printArea.innerHTML = html;

  document.getElementById('triggerPrintInvoiceBtn')?.addEventListener('click', () => window.print());
  modal.classList.add('active');
}

// ============================================================================
// MODAL UBAH JADWAL (RESCHEDULE)
// ============================================================================
function openRescheduleModal(order) {
  const modal = document.getElementById('rescheduleModal');
  const descEl = document.getElementById('rescheduleRuleDesc');
  const bodyEl = document.getElementById('rescheduleModalBody');

  const daysLeft = daysUntilDate(order.eventDate);
  const withinLimit = daysLeft >= GLAM_CONFIG.rescheduleDeadlineDays;

  descEl.innerHTML = withinLimit
    ? `Jadwal saat ini (<strong>${formatDateID(order.eventDate)}</strong>) masih H-${daysLeft} (memenuhi batas H-${GLAM_CONFIG.rescheduleDeadlineDays}). Pilihan slot kosong baru akan <strong>disetujui otomatis</strong>.`
    : `Jadwal saat ini tinggal H-${daysLeft} (melewati batas H-${GLAM_CONFIG.rescheduleDeadlineDays}). Pengajuan akan <strong>diteruskan ke admin</strong> dan jadwal lama tetap berlaku sampai ada keputusan.`;

  const [initY, initM] = order.eventDate.split('-').map(Number);
  const now = new Date();
  let viewY = initY;
  let viewM = initM;
  let chosenDate = null;
  let chosenSlot = null;

  bodyEl.innerHTML = `
    <div class="calendar-header" style="margin-bottom:0.75rem;">
      <div>
        <h3 class="calendar-month-title" id="resCalTitle">-</h3>
        <span class="calendar-year-subtitle">Durasi layanan Anda: ${formatDurationID(order.totalDurationMinutes)} (data diri tidak perlu diisi ulang)</span>
      </div>
      <div style="display:flex; gap:0.5rem;">
        <button type="button" class="calendar-nav-btn" id="resCalPrev">&lt;</button>
        <button type="button" class="calendar-nav-btn" id="resCalNext">&gt;</button>
      </div>
    </div>
    <div class="calendar-weekdays" aria-hidden="true"><span>Min</span><span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span></div>
    <div class="calendar-dates-grid" id="resCalGrid" style="margin-bottom:1.25rem;"></div>

    <div id="resSlotsWrap" style="margin-bottom:1.25rem;"></div>

    <div class="form-group">
      <label class="form-label" for="resReasonInput">Alasan Ubah Jadwal (Opsional)</label>
      <input type="text" id="resReasonInput" class="form-control" placeholder="Contoh: Pergeseran jam akad keluarga">
    </div>

    <div id="resSummaryBox" class="bank-transfer-box" hidden></div>

    <div style="display:flex; justify-content:flex-end; gap:0.75rem;">
      <button type="button" class="btn btn-solid-mauve" id="submitRescheduleBtn" disabled>Ajukan Jadwal Baru</button>
    </div>`;

  async function loadMonth() {
    document.getElementById('resCalTitle').textContent = `${getMonthNameID(viewM)} ${viewY}`;
    const grid = document.getElementById('resCalGrid');
    grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:1rem;">Memuat slot kosong...</div>`;

    const avail = await getAvailability(viewY, viewM, {
      durationMinutes: order.totalDurationMinutes,
      excludeOrderId: order.id,
    });
    const firstWeekday = new Date(viewY, viewM - 1, 1).getDay();
    const daysInMonth = new Date(viewY, viewM, 0).getDate();
    grid.innerHTML = '';

    for (let i = 0; i < firstWeekday; i++) {
      grid.appendChild(document.createElement('div'));
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${viewY}-${String(viewM).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const info = avail.days[dateStr];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'calendar-date-cell';
      btn.innerHTML = `<span class="day-number">${d}</span>`;

      if (info.status === 'past') {
        btn.classList.add('is-past');
        btn.disabled = true;
      } else if (info.status === 'closed') {
        btn.classList.add('is-closed');
        btn.disabled = true;
      } else if (info.status === 'booked') {
        btn.classList.add('is-blocked');
        btn.disabled = true;
      } else {
        btn.classList.add('is-available');
        if (chosenDate === dateStr) btn.classList.add('is-selected');
        btn.addEventListener('click', () => {
          chosenDate = dateStr;
          chosenSlot = null;
          grid.querySelectorAll('.calendar-date-cell').forEach((el) => el.classList.remove('is-selected'));
          btn.classList.add('is-selected');
          loadSlotsForDate(dateStr);
          updateRescheduleSummary();
        });
      }
      grid.appendChild(btn);
    }
  }

  async function loadSlotsForDate(dateStr) {
    const wrap = document.getElementById('resSlotsWrap');
    wrap.innerHTML = `<p style="font-size:0.88rem;">Memuat jam kosong pada ${formatDateID(dateStr)}...</p>`;
    const [y, m] = dateStr.split('-').map(Number);
    const avail = await getAvailability(y, m, {
      date: dateStr,
      durationMinutes: order.totalDurationMinutes,
      excludeOrderId: order.id,
    });
    const slots = avail.timeSlots?.slots || [];
    if (!slots.length) {
      wrap.innerHTML = `<div class="alert-banner warning">Tidak ada slot jam kosong di tanggal ini.</div>`;
      return;
    }
    wrap.innerHTML = `
      <div style="font-weight:600; font-size:0.9rem; margin-bottom:0.5rem;">Pilih Jam Baru (${formatDateID(dateStr)}):</div>
      <div class="time-slots-grid">
        ${slots
          .map(
            (s) => `
          <button type="button" class="time-slot-btn" data-start="${s.startTime}" data-end="${s.endTime}">
            ${s.startTime} – ${s.endTime}
          </button>`
          )
          .join('')}
      </div>`;
    wrap.querySelectorAll('.time-slot-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosenSlot = { startTime: btn.dataset.start, endTime: btn.dataset.end };
        wrap.querySelectorAll('.time-slot-btn').forEach((el) => el.classList.remove('is-selected'));
        btn.classList.add('is-selected');
        updateRescheduleSummary();
      });
    });
  }

  function updateRescheduleSummary() {
    const box = document.getElementById('resSummaryBox');
    const submitBtn = document.getElementById('submitRescheduleBtn');
    if (!chosenDate || !chosenSlot) {
      box.hidden = true;
      submitBtn.disabled = true;
      return;
    }
    box.hidden = false;
    submitBtn.disabled = false;
    box.innerHTML = `
      <strong>Ringkasan Perubahan Jadwal:</strong><br>
      Jadwal Lama: ${formatDateID(order.eventDate)} (${order.startTime}–${order.endTime} WIB)<br>
      Jadwal Baru: <strong>${formatDateID(chosenDate)} (${chosenSlot.startTime}–${chosenSlot.endTime} WIB)</strong><br>
      <small style="color:var(--mauve-dark);">
        Hasil proses: ${withinLimit ? 'Disetujui otomatis (status tetap TERKONFIRMASI)' : 'Diteruskan ke admin, jadwal lama tetap berlaku sampai ada keputusan'}
      </small>`;
  }

  document.getElementById('resCalPrev')?.addEventListener('click', () => {
    if (viewY === now.getFullYear() && viewM <= now.getMonth() + 1) return;
    viewM -= 1;
    if (viewM < 1) {
      viewM = 12;
      viewY -= 1;
    }
    loadMonth();
  });
  document.getElementById('resCalNext')?.addEventListener('click', () => {
    viewM += 1;
    if (viewM > 12) {
      viewM = 1;
      viewY += 1;
    }
    loadMonth();
  });

  document.getElementById('submitRescheduleBtn')?.addEventListener('click', async () => {
    const btn = document.getElementById('submitRescheduleBtn');
    btn.disabled = true;
    btn.textContent = 'Memproses jadwal baru...';
    try {
      const res = await requestReschedule(order.token, {
        newDate: chosenDate,
        newStartTime: chosenSlot.startTime,
        reason: document.getElementById('resReasonInput')?.value || '',
      });
      modal.classList.remove('active');
      showToast(res.message);
      currentOrder = res.order;
      renderOrderPage(currentOrder);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Ajukan Jadwal Baru';
      showToast(err.message || 'Gagal memproses ubah jadwal.');
    }
  });

  loadMonth();
  modal.classList.add('active');
}

// ============================================================================
// MODAL PEMBATALAN LANGKAH DEMI LANGKAH
// ============================================================================
function openCancelModal(order) {
  const modal = document.getElementById('cancelModal');
  const bodyEl = document.getElementById('cancelModalBody');
  const calc = calculateCancellationBreakdown(order);

  bodyEl.innerHTML = `
    <!-- Langkah (a): Rincian Hitungan -->
    <div class="bank-transfer-box">
      <h3 style="font-size:1.05rem; margin-bottom:0.65rem;">a. Rincian Perhitungan Pembatalan</h3>
      ${calc.paidAmount > 0 ? `
        <table class="cost-table">
          <tr><td>Dana Sudah Dibayar (Terverifikasi)</td><td>${formatRupiah(calc.paidAmount)}</td></tr>
          <tr>
            <td>Selisih Hari ke Acara</td>
            <td>H-${calc.daysLeft} (${calc.isBeforeDeadline ? `memenuhi batas ≥ H-${GLAM_CONFIG.cancellationDeadlineDays}` : `kurang dari batas H-${GLAM_CONFIG.cancellationDeadlineDays}`})</td>
          </tr>
          <tr><td>Potongan Pembatalan (${calc.deductionPercent}%)</td><td>-${formatRupiah(calc.deductionAmount)}</td></tr>
          <tr class="is-total"><td>Jumlah Dikembalikan (${calc.refundPercent}%)</td><td>${formatRupiah(calc.refundAmount)}</td></tr>
        </table>` : `
        <p style="font-size:0.9rem;">
          Anda belum memiliki pembayaran DP terverifikasi (status: <strong>${order.paymentStatus}</strong>). Jika dibatalkan, slot jadwal langsung dilepas dan <strong>tidak ada dana yang perlu di-refund</strong>.
        </p>`}
    </div>

    <!-- Langkah (b): Kotak Persetujuan -->
    <label class="addon-check-row" style="margin-bottom:1rem;">
      <input type="checkbox" id="cancelAgreeCheckbox">
      <div>
        <strong>b. Saya menyetujui rincian pembatalan di atas dan memahami jadwal saya akan dilepas.</strong>
      </div>
    </label>
    <span class="field-error" id="errCancelAgree"></span>

    <!-- Langkah (c): Form Rekening Refund (HANYA jika ada dana yang dikembalikan) -->
    ${calc.hasRefund ? `
      <div id="refundBankSection" style="border-top:1px solid var(--divider-color); padding-top:1rem; margin-top:0.5rem;">
        <h3 style="font-size:1.05rem; margin-bottom:0.75rem;">c. Rekening Tujuan Refund</h3>
        <div class="form-group">
          <label class="form-label" for="refundBankName">Nama Bank / E-Wallet <span style="color:#B31D38;">*</span></label>
          <input type="text" id="refundBankName" class="form-control" placeholder="Contoh: BCA / Mandiri / BRI" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="refundAccNumber">Nomor Rekening <span style="color:#B31D38;">*</span></label>
          <input type="text" id="refundAccNumber" class="form-control" placeholder="Contoh: 1234567890" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="refundAccHolder">Atas Nama Pemilik Rekening <span style="color:#B31D38;">*</span></label>
          <input type="text" id="refundAccHolder" class="form-control" placeholder="Sesuai buku tabungan" required>
        </div>
        <span class="field-error" id="errRefundBank"></span>
      </div>` : ''}

    <div style="display:flex; justify-content:flex-end; gap:0.75rem; margin-top:1.25rem; flex-wrap:wrap;">
      <button type="button" class="btn btn-outline-mauve btn-sm" id="abortCancelBtn">Batal, Tetap Simpan Pesanan</button>
      <button type="button" class="btn btn-danger-outline btn-sm" id="confirmCancelBtn">Konfirmasi Batalkan Pesanan</button>
    </div>`;

  document.getElementById('abortCancelBtn')?.addEventListener('click', () => modal.classList.remove('active'));

  document.getElementById('confirmCancelBtn')?.addEventListener('click', async () => {
    const agreed = document.getElementById('cancelAgreeCheckbox')?.checked;
    const errAgree = document.getElementById('errCancelAgree');
    const errBank = document.getElementById('errRefundBank');
    errAgree.textContent = '';
    if (errBank) errBank.textContent = '';

    if (!agreed) {
      errAgree.textContent = 'Centang kotak persetujuan sebelum membatalkan.';
      return;
    }

    let bankAccount = null;
    if (calc.hasRefund) {
      bankAccount = {
        bankName: document.getElementById('refundBankName')?.value || '',
        accountNumber: document.getElementById('refundAccNumber')?.value || '',
        accountHolder: document.getElementById('refundAccHolder')?.value || '',
      };
      if (!bankAccount.bankName.trim() || !bankAccount.accountNumber.trim() || !bankAccount.accountHolder.trim()) {
        errBank.textContent = 'Lengkapi nama bank, nomor rekening, dan atas nama pemilik rekening.';
        return;
      }
    }

    const btn = document.getElementById('confirmCancelBtn');
    btn.disabled = true;
    btn.textContent = 'Memproses pembatalan...';

    try {
      currentOrder = await cancelOrder(order.token, { agreed: true, bankAccount });
      modal.classList.remove('active');
      showToast(calc.hasRefund ? 'Pesanan dibatalkan. Refund sedang DIPROSES.' : 'Pesanan berhasil dibatalkan.');
      renderOrderPage(currentOrder);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Konfirmasi Batalkan Pesanan';
      showToast(err.message || 'Gagal membatalkan pesanan.');
    }
  });

  modal.classList.add('active');
}

