/**
 * GlamBooking - Halaman Utama (Landing Page) Script
 * Mengambil data portofolio, paket, dan ketersediaan kalender dari services/api.js
 * serta identitas/aturan dari glambooking.config.js.
 */
import GLAM_CONFIG from './glambooking.config.js';
import { getAvailability, getPortfolio, getServices } from './services/api.js';
import { initClientLayout } from './components/layout.js';
import { formatDateID, formatDurationID, formatRupiah, getMonthNameID } from './utils/format.js';

document.addEventListener('DOMContentLoaded', () => {
  initClientLayout();
  initHomePortfolio();
  initHomePricing();
  initHomeCalendar();
});

async function initHomePortfolio() {
  const grid = document.getElementById('homePortfolioGrid');
  const chips = document.querySelectorAll('.filter-chip');
  if (!grid) return;

  let currentCategory = 'Semua';

  async function loadPortfolio(category) {
    grid.innerHTML = `
      <div class="state-box" style="grid-column: 1 / -1;">
        <div class="state-spinner" aria-hidden="true"></div>
        <p>Memuat portofolio kategori ${category}...</p>
      </div>`;
    try {
      const items = await getPortfolio(category);
      if (!items.length) {
        grid.innerHTML = `
          <div class="state-box" style="grid-column: 1 / -1;">
            <p>Belum ada foto pada kategori ini.</p>
          </div>`;
        return;
      }

      const shown = items.slice(0, 5);
      grid.innerHTML = shown
        .map((item, idx) => {
          const layoutClass = idx === 0 && category === 'Semua' ? 'tall' : idx === 2 && category === 'Semua' ? 'wide' : '';
          return `
            <article class="masonry-item ${layoutClass}">
              <img src="${item.imageUrl}" alt="${item.title}" loading="lazy"
                   onerror="this.onerror=null; this.style.display='none';">
              <div class="masonry-overlay">
                <span class="masonry-category">${item.category}</span>
                <h3 class="masonry-title">${item.title}</h3>
                <p class="masonry-caption">${item.description}</p>
              </div>
            </article>`;
        })
        .join('');
    } catch (err) {
      grid.innerHTML = `
        <div class="state-box is-error" style="grid-column: 1 / -1;">
          <p>Gagal memuat portofolio. Silakan muat ulang halaman.</p>
        </div>`;
    }
  }

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      chips.forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      currentCategory = chip.getAttribute('data-filter') || 'Semua';
      loadPortfolio(currentCategory);
    });
  });

  loadPortfolio(currentCategory);
}

async function initHomePricing() {
  const grid = document.getElementById('homePricingGrid');
  if (!grid) return;

  try {
    const { packages } = await getServices();
    if (!packages.length) {
      grid.innerHTML = `<div class="state-box" style="grid-column: 1 / -1;"><p>Daftar paket belum tersedia.</p></div>`;
      return;
    }

    const featuredThree = packages.slice(0, 3);
    grid.innerHTML = featuredThree
      .map((pkg) => {
        const dpValue = Math.round((pkg.price * GLAM_CONFIG.dpPercentage) / 100);
        const isFeatured = pkg.featured;
        return `
          <article class="pricing-card ${isFeatured ? 'featured' : ''}">
            ${pkg.badge ? `<div class="pricing-badge">${pkg.badge}</div>` : ''}
            <div>
              <div class="card-header-area">
                <h3 class="package-name">${pkg.name}</h3>
                <p class="package-tagline">${pkg.tagline}</p>
                <div class="pkg-meta-row" style="justify-content:center;">
                  <span class="pkg-chip">⏱ ${formatDurationID(pkg.durationMinutes)}</span>
                </div>
              </div>

              <ul class="pricing-features">
                ${pkg.features
                  .map(
                    (f) => `
                  <li class="feature-item">
                    <span class="feature-icon" aria-hidden="true">${isFeatured ? '★' : '✓'}</span>
                    <span>${f}</span>
                  </li>`
                  )
                  .join('')}
              </ul>
            </div>

            <div>
              <div class="price-box">
                <div class="price-placeholder">${formatRupiah(pkg.price)}</div>
                <div class="price-dp-info">
                  <span>DP ${GLAM_CONFIG.dpPercentage}%: <strong>${formatRupiah(dpValue)}</strong></span>
                </div>
              </div>
              <a href="/booking?paket=${encodeURIComponent(pkg.id)}"
                 class="btn ${isFeatured ? 'btn-solid-mauve' : 'btn-outline-mauve'} btn-block">
                Pilih Paket Ini
              </a>
            </div>
          </article>`;
      })
      .join('');
  } catch (err) {
    grid.innerHTML = `
      <div class="state-box is-error" style="grid-column: 1 / -1;">
        <p>Gagal memuat daftar paket harga. Silakan coba lagi.</p>
      </div>`;
  }
}

function initHomeCalendar() {
  const container = document.getElementById('calendarDates');
  const titleEl = document.getElementById('homeCalendarTitle');
  const prevBtn = document.getElementById('homeCalPrev');
  const nextBtn = document.getElementById('homeCalNext');
  const displayEl = document.getElementById('selectedDateDisplay');
  const bookBtn = document.getElementById('btnBookSelectedDate');
  if (!container) return;

  const now = new Date();
  let viewYear = now.getFullYear();
  let viewMonth = now.getMonth() + 1;
  let selectedDate = null;

  async function renderMonth() {
    if (titleEl) titleEl.textContent = `${getMonthNameID(viewMonth)} ${viewYear}`;
    container.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:1.25rem;">Memuat kalender...</div>`;

    try {
      const res = await getAvailability(viewYear, viewMonth);
      const firstWeekday = new Date(viewYear, viewMonth - 1, 1).getDay();
      const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();

      container.innerHTML = '';
      for (let i = 0; i < firstWeekday; i++) {
        const blank = document.createElement('div');
        blank.setAttribute('aria-hidden', 'true');
        container.appendChild(blank);
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${viewYear}-${String(viewMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const info = res.days[dateStr];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'calendar-date-cell';

        const numSpan = document.createElement('span');
        numSpan.className = 'day-number';
        numSpan.textContent = String(d);
        btn.appendChild(numSpan);

        if (info.status === 'past') {
          btn.classList.add('is-past');
          btn.disabled = true;
          btn.setAttribute('aria-label', `${formatDateID(dateStr)}, sudah berlalu`);
        } else if (info.status === 'closed') {
          btn.classList.add('is-closed');
          btn.disabled = true;
          btn.setAttribute('aria-label', `${formatDateID(dateStr)}, studio tutup`);
        } else if (info.status === 'booked') {
          btn.classList.add('is-blocked');
          btn.disabled = true;
          btn.setAttribute('aria-label', `${formatDateID(dateStr)}, penuh atau diblokir`);
        } else {
          btn.classList.add('is-available');
          btn.setAttribute('aria-label', `${formatDateID(dateStr)}, tersedia`);
          if (!selectedDate) {
            selectedDate = dateStr;
          }
          if (selectedDate === dateStr) {
            btn.classList.add('is-selected');
          }
          btn.addEventListener('click', () => {
            selectedDate = dateStr;
            container.querySelectorAll('.calendar-date-cell').forEach((el) => el.classList.remove('is-selected'));
            btn.classList.add('is-selected');
            updateSelectionDisplay();
          });
        }

        container.appendChild(btn);
      }
      updateSelectionDisplay();
    } catch (err) {
      container.innerHTML = `<div class="state-box is-error" style="grid-column:1/-1;">Gagal memuat kalender.</div>`;
    }
  }

  function updateSelectionDisplay() {
    if (displayEl) {
      displayEl.textContent = selectedDate ? formatDateID(selectedDate) : 'Pilih tanggal tersedia';
    }
    if (bookBtn) {
      bookBtn.href = selectedDate ? `/booking?tanggal=${encodeURIComponent(selectedDate)}` : '/booking';
    }
  }

  prevBtn?.addEventListener('click', () => {
    if (viewYear === now.getFullYear() && viewMonth <= now.getMonth() + 1) return;
    viewMonth -= 1;
    if (viewMonth < 1) {
      viewMonth = 12;
      viewYear -= 1;
    }
    renderMonth();
  });

  nextBtn?.addEventListener('click', () => {
    viewMonth += 1;
    if (viewMonth > 12) {
      viewMonth = 1;
      viewYear += 1;
    }
    renderMonth();
  });

  renderMonth();
}
