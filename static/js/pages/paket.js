import GLAM_CONFIG from '../glambooking.config.js';
import { getServices } from '../services/api.js';
import { initClientLayout } from '../components/layout.js';
import { formatDurationID, formatRupiah } from '../utils/format.js';

document.addEventListener('DOMContentLoaded', () => {
  initClientLayout();
  loadPaketPage();
});

async function loadPaketPage() {
  const loadingEl = document.getElementById('paketLoadingState');
  const errorEl = document.getElementById('paketErrorState');
  const errorMsg = document.getElementById('paketErrorMessage');
  const contentEl = document.getElementById('paketContent');
  const packagesGrid = document.getElementById('packagesGrid');
  const addonsGrid = document.getElementById('addonsGrid');
  const retryBtn = document.getElementById('retryPaketBtn');

  retryBtn?.addEventListener('click', loadPaketPage);

  loadingEl.hidden = false;
  errorEl.hidden = true;
  contentEl.hidden = true;

  try {
    const { packages, addons } = await getServices();
    loadingEl.hidden = true;

    if (!packages.length) {
      errorEl.hidden = false;
      errorMsg.textContent = 'Belum ada paket layanan yang terdaftar saat ini.';
      return;
    }

    packagesGrid.innerHTML = packages
      .map((pkg) => {
        const dpAmount = Math.round((pkg.price * GLAM_CONFIG.dpPercentage) / 100);
        const sisaAmount = pkg.price - dpAmount;
        return `
          <article class="pkg-card-detail ${pkg.featured ? 'is-featured' : ''}">
            ${pkg.badge ? `<div class="pricing-badge">${pkg.badge}</div>` : ''}
            <div>
              <h3 style="font-size: 1.5rem; margin-bottom: 0.35rem;">${pkg.name}</h3>
              <p style="color: var(--text-muted); font-size: 0.9rem;">${pkg.description}</p>
              <div class="pkg-meta-row">
                <span class="pkg-chip">⏱ Durasi ${formatDurationID(pkg.durationMinutes)}</span>
                <span class="pkg-chip">⚡ DP ${GLAM_CONFIG.dpPercentage}%: ${formatRupiah(dpAmount)}</span>
              </div>
              <ul class="pricing-features" style="margin: 1rem 0 1.25rem;">
                ${pkg.features
                  .map(
                    (f) => `
                  <li class="feature-item">
                    <span class="feature-icon" aria-hidden="true">✓</span>
                    <span>${f}</span>
                  </li>`
                  )
                  .join('')}
              </ul>
            </div>

            <div style="border-top: 1px dashed rgba(74, 30, 43, 0.16); padding-top: 1rem;">
              <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:0.75rem; flex-wrap:wrap; gap:0.5rem;">
                <div>
                  <div style="font-size:0.78rem; color:var(--text-muted);">Harga Paket</div>
                  <div style="font-family:var(--font-heading); font-size:1.7rem; font-weight:700; color:var(--mauve-dark);">
                    ${formatRupiah(pkg.price)}
                  </div>
                </div>
                <div style="text-align:right; font-size:0.82rem; color:var(--text-body);">
                  <div>DP awal: <strong>${formatRupiah(dpAmount)}</strong></div>
                  <div>Pelunasan: <strong>${formatRupiah(sisaAmount)}</strong></div>
                </div>
              </div>
              <a href="/booking?paket=${encodeURIComponent(pkg.id)}" class="btn ${pkg.featured ? 'btn-solid-mauve' : 'btn-outline-mauve'} btn-block">
                Booking Paket Ini
              </a>
            </div>
          </article>`;
      })
      .join('');

    addonsGrid.innerHTML = addons.length
      ? addons
          .map(
            (addon) => `
          <article class="addon-card">
            <div>
              <h3 style="font-size: 1.08rem; margin-bottom: 0.3rem;">${addon.name}</h3>
              <p style="font-size: 0.86rem; color: var(--text-muted); margin-bottom: 0.4rem;">${addon.description}</p>
              <span class="pkg-chip">
                ${addon.durationMinutes > 0 ? `+${formatDurationID(addon.durationMinutes)}` : 'Tanpa tambahan waktu'}
              </span>
            </div>
            <div class="addon-price">${formatRupiah(addon.price)}</div>
          </article>`
          )
          .join('')
      : `<div class="state-box" style="grid-column:1/-1;"><p>Tidak ada add-on tambahan.</p></div>`;

    contentEl.hidden = false;
  } catch (err) {
    loadingEl.hidden = true;
    errorEl.hidden = false;
    errorMsg.textContent = err.message || 'Gagal memuat layanan.';
  }
}

