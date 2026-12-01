import GLAM_CONFIG from '../glambooking.config.js';
import { getOrderByToken } from '../services/api.js';
import { initClientLayout, showToast } from '../components/layout.js';
import {
  copyToClipboard,
  formatDateID,
  formatDateTimeID,
  formatDurationID,
  formatRupiah,
  getStatusBadges,
  maskEmail,
  maskPhone,
} from '../utils/format.js';

document.addEventListener('DOMContentLoaded', () => {
  initClientLayout();
  loadConfirmation();
});

async function loadConfirmation() {
  const root = document.getElementById('konfirmasiRoot');
  const loadingEl = document.getElementById('konfLoading');
  const errorEl = document.getElementById('konfError');
  const errorMsg = document.getElementById('konfErrorMsg');
  const contentEl = document.getElementById('konfContent');

  const token = root?.dataset.orderToken;
  if (!token) return;

  try {
    const order = await getOrderByToken(token);
    loadingEl.hidden = true;
    contentEl.hidden = false;

    const badges = getStatusBadges(order);
    const orderUrl = `${window.location.origin}/pesanan/${encodeURIComponent(order.token)}`;
    const waText = encodeURIComponent(
      `Halo saya menyimpan catatan pesanan GlamBooking.\nKode Pesanan: ${order.orderCode}\nJadwal: ${formatDateID(order.eventDate)} (${order.startTime}–${order.endTime} WIB)\nTautan Pesanan: ${orderUrl}\n\n*Simpan chat ini agar mudah membuka halaman pesanan, unggah bukti DP, unduh invoice, atau ubah jadwal.`
    );
    const waLink = `https://wa.me/${order.customerPhone}?text=${waText}`;

    contentEl.innerHTML = `
      <div class="clarity-strip">
        <div>
          <div class="clarity-item-label">Posisi Anda</div>
          <div class="clarity-item-value">Booking dibuat (${order.orderCode}) &amp; slot ditahan sementara</div>
        </div>
        <div>
          <div class="clarity-item-label">Langkah Berikutnya</div>
          <div class="clarity-item-value">Buka halaman pesanan untuk transfer DP ${formatRupiah(order.dpAmount)} &amp; unggah bukti bayar</div>
        </div>
        <div>
          <div class="clarity-item-label">Peran MUA &amp; Batas Waktu</div>
          <div class="clarity-item-value">MUA memverifikasi bukti dalam ${GLAM_CONFIG.estimatedVerificationText}. Batas bayar: ${formatDateTimeID(order.dpDeadlineAt)}</div>
        </div>
      </div>

      <div class="alert-banner info">
        📧 <strong>Pemberitahuan Email (Simulasi):</strong> Tautan halaman pesanan Anda juga telah dikirimkan ke email <strong>${maskEmail(order.customerEmail)}</strong>. Simpan tautan di bawah sebagai cadangan.
      </div>

      <div class="order-header-card">
        <div>
          <div style="font-size: 0.8rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.6px;">Kode Pesanan Anda</div>
          <div class="order-code-display">${order.orderCode}</div>
          <div style="font-size: 0.86rem; color: var(--text-muted); margin-top: 0.25rem;">
            WhatsApp: ${maskPhone(order.customerPhone)} • Email: ${maskEmail(order.customerEmail)}
          </div>
        </div>
        <div class="status-badges-row">
          <span class="status-pill" data-tone="${badges.order.tone}">${badges.order.icon} Pesanan: ${badges.order.label}</span>
          <span class="status-pill" data-tone="${badges.payment.tone}">${badges.payment.icon} Bayar: ${badges.payment.label}</span>
        </div>
      </div>

      <div class="order-card">
        <h2 class="order-card-title">Ringkasan Pesanan</h2>
        <div class="detail-kv-list" style="margin-bottom: 1.25rem;">
          <span class="detail-kv-label">Paket Layanan</span>
          <span class="detail-kv-value">${order.packageName}</span>
          <span class="detail-kv-label">Add-on</span>
          <span class="detail-kv-value">${order.addons?.length ? order.addons.map((a) => a.name).join(', ') : 'Tidak ada'}</span>
          <span class="detail-kv-label">Jadwal Acara</span>
          <span class="detail-kv-value">${formatDateID(order.eventDate)} • ${order.startTime}–${order.endTime} WIB (${formatDurationID(order.totalDurationMinutes)})</span>
          <span class="detail-kv-label">Lokasi</span>
          <span class="detail-kv-value">${order.eventLocation}</span>
          <span class="detail-kv-label">Total Biaya</span>
          <span class="detail-kv-value">${formatRupiah(order.totalPrice)}</span>
          <span class="detail-kv-label">DP (+ kode unik)</span>
          <span class="detail-kv-value"><strong>${formatRupiah(order.dpAmount)}</strong> (Batas: ${formatDateTimeID(order.dpDeadlineAt)})</span>
          <span class="detail-kv-label">Sisa Pelunasan</span>
          <span class="detail-kv-value">${formatRupiah(order.remainingAmount)}</span>
        </div>

        <div class="bank-transfer-box" style="margin-bottom: 1.25rem;">
          <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.3rem;">Tautan Halaman Pesanan Anda:</div>
          <code style="word-break: break-all; font-size: 0.86rem; color: var(--mauve-dark);">${orderUrl}</code>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:0.75rem;">
          <a href="${waLink}" target="_blank" rel="noopener" class="btn btn-whatsapp">
            Kirim tautan ke WhatsApp saya
          </a>
          <button type="button" class="btn btn-outline-mauve" id="copyOrderUrlBtn">
            Salin tautan
          </button>
          <a href="/pesanan/${encodeURIComponent(order.token)}" class="btn btn-solid-mauve">
            Lihat pesanan saya
          </a>
        </div>
      </div>`;

    document.getElementById('copyOrderUrlBtn')?.addEventListener('click', async () => {
      try {
        await copyToClipboard(orderUrl);
        showToast('Tautan pesanan berhasil disalin!');
      } catch {
        showToast('Gagal menyalin otomatis. Silakan salin dari kotak tautan.');
      }
    });
  } catch (err) {
    loadingEl.hidden = true;
    errorEl.hidden = false;
    errorMsg.textContent = err.message || 'Tautan konfirmasi tidak ditemukan.';
  }
}

