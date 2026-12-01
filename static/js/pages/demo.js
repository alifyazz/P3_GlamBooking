import {
  demoListAllOrders,
  demoResetDatabase,
  demoSimulateAdminAction,
} from '../services/api.js';
import { initClientLayout, showToast } from '../components/layout.js';
import { formatDateID, getStatusBadges } from '../utils/format.js';

const PRESET_LINKS = [
  { token: 'demo-menunggu-dp', label: 'Menunggu DP (Belum Bayar)', desc: 'Countdown aktif, kode unik 3 digit, form unggah bukti DP.' },
  { token: 'demo-menunggu-verifikasi', label: 'Menunggu Verifikasi DP', desc: 'Bukti diterima dan sedang dicek admin.' },
  { token: 'demo-bukti-ditolak', label: 'Bukti DP Ditolak', desc: 'Alasan penolakan tampil dan tombol unggah ulang aktif.' },
  { token: 'demo-terkonfirmasi', label: 'Terkonfirmasi (DP Lunas)', desc: 'Invoice aktif, pelunasan, ubah jadwal otomatis (≥ H-5), & batalkan.' },
  { token: 'demo-lunas', label: 'Lunas (H-3 Acara)', desc: 'Pelunasan LUNAS, cocok uji ubah jadwal lewat batas (ke admin).' },
  { token: 'demo-selesai', label: 'Pesanan Selesai', desc: 'Semua tahapan linimasa tuntas & invoice tetap dapat diunduh.' },
  { token: 'demo-kedaluwarsa', label: 'Kedaluwarsa', desc: 'Batas bayar DP habis, slot dilepas otomatis.' },
  { token: 'demo-dibatalkan-refund-diproses', label: 'Dibatalkan — Refund Diproses', desc: 'Rincian potongan, rekening refund, status DIPROSES.' },
  { token: 'demo-dibatalkan-refund-selesai', label: 'Dibatalkan — Refund Selesai', desc: 'Menampilkan gambar bukti transfer refund dari admin.' },
];

document.addEventListener('DOMContentLoaded', () => {
  initClientLayout();
  renderPresetLinks();
  loadDemoBoard();

  document.getElementById('demoResetBtn')?.addEventListener('click', async () => {
    await demoResetDatabase();
    showToast('Seluruh data demo di localStorage telah direset ke kondisi awal.');
    loadDemoBoard();
  });
});

function renderPresetLinks() {
  const grid = document.getElementById('demoPresetLinks');
  if (!grid) return;

  grid.innerHTML = PRESET_LINKS.map(
    (item) => `
      <article class="demo-link-card">
        <strong style="color:var(--mauve-dark);">${item.label}</strong>
        <code style="font-size:0.78rem; color:var(--accent-coral-hover);">/pesanan/${item.token}</code>
        <p style="font-size:0.82rem; color:var(--text-muted); flex:1;">${item.desc}</p>
        <a href="/pesanan/${item.token}" class="btn btn-outline-mauve btn-sm">Buka Halaman</a>
      </article>`
  ).join('');
}

async function loadDemoBoard() {
  const board = document.getElementById('demoOrdersBoard');
  if (!board) return;

  const orders = await demoListAllOrders();
  const visibleOrders = orders.filter((o) => !o.token.startsWith('busy-slot-'));

  board.innerHTML = `
    <div style="display:flex; flex-direction:column; gap:1rem;">
      ${visibleOrders
        .map((ord) => {
          const badges = getStatusBadges(ord);
          return `
            <div style="border:1px solid rgba(74,30,43,0.14); border-radius:12px; padding:1rem; background:var(--bg-main);">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:0.75rem; margin-bottom:0.75rem;">
                <div>
                  <strong style="color:var(--mauve-dark); font-size:1.05rem;">${ord.orderCode}</strong> — ${ord.customerName}
                  <div style="font-size:0.82rem; color:var(--text-muted);">
                    ${ord.packageName} • ${formatDateID(ord.eventDate)} (${ord.startTime}–${ord.endTime}) •
                    <a href="/pesanan/${encodeURIComponent(ord.token)}" style="color:var(--mauve-dark); text-decoration:underline;">/pesanan/${ord.token}</a>
                  </div>
                </div>
                <div class="status-badges-row">
                  <span class="status-pill" data-tone="${badges.order.tone}">${badges.order.label}</span>
                  <span class="status-pill" data-tone="${badges.payment.tone}">${badges.payment.label}</span>
                  <span class="status-pill" data-tone="${badges.refund.tone}">${badges.refund.label}</span>
                </div>
              </div>

              <div style="display:flex; flex-wrap:wrap; gap:0.5rem;">
                <button type="button" class="btn btn-solid-mauve btn-sm demo-act-btn" data-token="${ord.token}" data-action="VERIFY_DP">Verifikasi Bukti DP</button>
                <button type="button" class="btn btn-danger-outline btn-sm demo-act-btn" data-token="${ord.token}" data-action="REJECT_DP">Tolak Bukti DP</button>
                <button type="button" class="btn btn-outline-mauve btn-sm demo-act-btn" data-token="${ord.token}" data-action="VERIFY_SETTLEMENT">Verifikasi Pelunasan</button>
                <button type="button" class="btn btn-outline-mauve btn-sm demo-act-btn" data-token="${ord.token}" data-action="REJECT_SETTLEMENT">Tolak Pelunasan</button>
                ${ord.rescheduleRequest?.status === 'MENUNGGU_ADMIN' ? `
                  <button type="button" class="btn btn-whatsapp btn-sm demo-act-btn" data-token="${ord.token}" data-action="APPROVE_RESCHEDULE">Setujui Reschedule</button>
                  <button type="button" class="btn btn-danger-outline btn-sm demo-act-btn" data-token="${ord.token}" data-action="REJECT_RESCHEDULE">Tolak Reschedule</button>
                ` : ''}
                <button type="button" class="btn btn-outline-mauve btn-sm demo-act-btn" data-token="${ord.token}" data-action="COMPLETE_REFUND">Tandai Refund Selesai</button>
                <button type="button" class="btn btn-outline-mauve btn-sm demo-act-btn" data-token="${ord.token}" data-action="MARK_COMPLETED">Tandai Selesai</button>
                <button type="button" class="btn btn-outline-mauve btn-sm demo-act-btn" data-token="${ord.token}" data-action="MARK_EXPIRED">Tandai Kedaluwarsa</button>
              </div>
            </div>`;
        })
        .join('')}
    </div>`;

  board.querySelectorAll('.demo-act-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const { token, action } = btn.dataset;
      let payload = {};
      if (action === 'REJECT_DP' || action === 'REJECT_SETTLEMENT') {
        const reason = window.prompt('Masukkan alasan penolakan bukti (simulasi):', 'Nominal transfer tidak sesuai kode unik / foto buram.');
        if (reason === null) return;
        payload = { reason };
      }
      try {
        await demoSimulateAdminAction(token, action, payload);
        showToast(`Simulasi ${action} berhasil diterapkan pada ${token}.`);
        loadDemoBoard();
      } catch (err) {
        showToast(err.message || 'Aksi simulasi gagal.');
      }
    });
  });
}

