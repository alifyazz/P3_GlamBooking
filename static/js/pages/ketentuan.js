import GLAM_CONFIG from '../glambooking.config.js';
import { initClientLayout } from '../components/layout.js';

document.addEventListener('DOMContentLoaded', () => {
  initClientLayout();
  renderKetentuan();
});

function renderKetentuan() {
  const container = document.getElementById('policyContainer');
  if (!container) return;

  const startStr = `${String(GLAM_CONFIG.workHours.startHour).padStart(2, '0')}:00`;
  const endStr = `${String(GLAM_CONFIG.workHours.endHour).padStart(2, '0')}:00`;

  container.innerHTML = `
    <article class="policy-card">
      <h2>1. Pembayaran DP &amp; Pelunasan</h2>
      <ul class="policy-list">
        <li>Klien wajib membayar uang muka (DP) sebesar <strong>${GLAM_CONFIG.dpPercentage}%</strong> dari total biaya paket dan add-on.</li>
        <li>Sistem menambahkan <strong>3 digit kode unik</strong> pada nominal DP agar transfer mudah diverifikasi.</li>
        <li>Batas waktu transfer dan unggah bukti DP adalah <strong>${GLAM_CONFIG.dpDeadlineHours} jam</strong> setelah booking dibuat.</li>
        <li>Jika melewati batas waktu tanpa unggah bukti, pesanan otomatis menjadi <strong>KEDALUWARSA</strong> dan slot jadwal dilepas kembali.</li>
        <li>Transfer dilakukan manual ke rekening <strong>${GLAM_CONFIG.bankAccount.bankName} ${GLAM_CONFIG.bankAccount.accountNumber}</strong> a.n. <strong>${GLAM_CONFIG.bankAccount.accountHolder}</strong>.</li>
      </ul>
      <div class="policy-highlight">
        Estimasi verifikasi bukti oleh admin MUA: <strong>${GLAM_CONFIG.estimatedVerificationText}</strong>.
      </div>
    </article>

    <article class="policy-card">
      <h2>2. Jam Kerja &amp; Jeda Jadwal</h2>
      <ul class="policy-list">
        <li>Jam layanan aktif setiap hari pukul <strong>${startStr} – ${endStr} WIB</strong>.</li>
        <li>Terdapat jeda persiapan dan perjalanan antar-klien selama <strong>${GLAM_CONFIG.bufferMinutesBetweenClients} menit</strong>.</li>
        <li>Sistem hanya menampilkan jam mulai yang muat untuk durasi paket + add-on dan bebas bentrok dengan jadwal lain.</li>
        <li>Area layanan utama mencakup <strong>${GLAM_CONFIG.serviceArea}</strong>.</li>
      </ul>
      <div class="policy-highlight">
        Unggahan bukti mendukung format <strong>${GLAM_CONFIG.allowedProofExtensions.join(', ').toUpperCase()}</strong> dengan ukuran maksimal <strong>${GLAM_CONFIG.maxProofSizeMB} MB</strong>.
      </div>
    </article>

    <article class="policy-card">
      <h2>3. Pembatalan &amp; Pengembalian Dana (Refund)</h2>
      <ul class="policy-list">
        <li>Pembatalan sebelum membayar DP (status <strong>MENUNGGU_DP / BELUM_BAYAR</strong>) langsung melepas slot tanpa proses refund.</li>
        <li>Pembatalan pesanan yang sudah dibayar dilakukan di halaman pesanan dengan rincian potongan otomatis.</li>
        <li>Jika dibatalkan <strong>&ge; ${GLAM_CONFIG.cancellationDeadlineDays} hari (H-${GLAM_CONFIG.cancellationDeadlineDays})</strong> sebelum tanggal acara, dana dikembalikan sebesar <strong>${GLAM_CONFIG.refundPercentBeforeDeadline}%</strong> (potongan ${100 - GLAM_CONFIG.refundPercentBeforeDeadline}%).</li>
        <li>Jika dibatalkan <strong>&lt; ${GLAM_CONFIG.cancellationDeadlineDays} hari</strong> sebelum tanggal acara, dana dikembalikan sebesar <strong>${GLAM_CONFIG.refundPercentAfterDeadline}%</strong> (potongan ${100 - GLAM_CONFIG.refundPercentAfterDeadline}%).</li>
        <li>Apabila ada dana yang dikembalikan, klien mengisi data rekening tujuan refund (bank, nomor, atas nama).</li>
      </ul>
      <div class="policy-highlight">
        Estimasi transfer refund oleh admin: <strong>${GLAM_CONFIG.estimatedRefundProcessText}</strong>.
      </div>
    </article>

    <article class="policy-card">
      <h2>4. Ubah Jadwal (Reschedule)</h2>
      <ul class="policy-list">
        <li>Ubah jadwal berlaku untuk pesanan yang sudah berstatus <strong>TERKONFIRMASI</strong> tanpa perlu mengisi ulang data diri.</li>
        <li>Jika diajukan <strong>&ge; ${GLAM_CONFIG.rescheduleDeadlineDays} hari (H-${GLAM_CONFIG.rescheduleDeadlineDays})</strong> sebelum acara pada slot yang kosong, perubahan <strong>disetujui otomatis</strong> dan status tetap TERKONFIRMASI.</li>
        <li>Jika diajukan <strong>&lt; ${GLAM_CONFIG.rescheduleDeadlineDays} hari</strong> sebelum acara, permintaan <strong>diteruskan ke admin MUA</strong> dan jadwal lama tetap berlaku sampai ada keputusan.</li>
      </ul>
      <div class="policy-highlight">
        Estimasi keputusan admin untuk pengajuan lewat batas: <strong>${GLAM_CONFIG.estimatedRescheduleReviewText}</strong>.
      </div>
    </article>
  `;
}

