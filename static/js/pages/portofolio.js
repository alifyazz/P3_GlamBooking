import { getPortfolio } from '../services/api.js';
import { initClientLayout } from '../components/layout.js';

document.addEventListener('DOMContentLoaded', () => {
  initClientLayout();
  initPortfolioPage();
});

function initPortfolioPage() {
  const container = document.getElementById('portfolioContainer');
  const chips = document.querySelectorAll('.filter-chip[data-category]');
  const modal = document.getElementById('portfolioDetailModal');
  const modalBody = document.getElementById('pfModalBody');
  const closeBtn = document.getElementById('closePfModal');

  let activeCategory = 'Semua';

  async function renderList(category) {
    container.innerHTML = `
      <div class="state-box" style="grid-column: 1 / -1;">
        <div class="state-spinner" aria-hidden="true"></div>
        <p>Memuat karya kategori ${category}...</p>
      </div>`;

    try {
      const items = await getPortfolio(category);
      if (!items.length) {
        container.innerHTML = `
          <div class="state-box" style="grid-column: 1 / -1;">
            <h3>Belum ada karya di kategori ${category}</h3>
            <p style="margin: 0.5rem 0 1rem; color: var(--text-muted);">Silakan pilih kategori lain untuk melihat hasil riasan.</p>
            <button type="button" class="btn btn-outline-mauve btn-sm" id="resetPortfolioFilter">Tampilkan Semua</button>
          </div>`;
        document.getElementById('resetPortfolioFilter')?.addEventListener('click', () => {
          chips.forEach((c) => c.classList.toggle('active', c.dataset.category === 'Semua'));
          renderList('Semua');
        });
        return;
      }

      container.innerHTML = items
        .map(
          (item) => `
        <article class="portfolio-card">
          <div class="portfolio-card-media">
            <img src="${item.imageUrl}" alt="${item.title}" loading="lazy"
                 onerror="this.onerror=null; this.style.display='none';">
          </div>
          <div class="portfolio-card-body">
            <div class="portfolio-card-meta">
              <span class="portfolio-cat-tag">${item.category}</span>
              <span class="portfolio-dur-tag">Estimasi ${item.durationTag}</span>
            </div>
            <h2 class="portfolio-card-title">${item.title}</h2>
            <p class="portfolio-card-desc">${item.description}</p>
            <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
              <button type="button" class="btn btn-outline-mauve btn-sm btn-view-detail" data-id="${item.id}">Lihat Detail</button>
              <a href="/booking" class="btn btn-solid-mauve btn-sm">Booking Look Ini</a>
            </div>
          </div>
        </article>`
        )
        .join('');

      container.querySelectorAll('.btn-view-detail').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = items.find((i) => i.id === btn.dataset.id);
          if (item) openModal(item);
        });
      });
    } catch (err) {
      container.innerHTML = `
        <div class="state-box is-error" style="grid-column: 1 / -1;">
          <h3>Gagal Memuat Portofolio</h3>
          <p style="margin: 0.5rem 0 1rem;">${err.message || 'Terjadi gangguan saat memuat data.'}</p>
          <button type="button" class="btn btn-solid-mauve btn-sm" id="retryPortfolio">Coba Lagi</button>
        </div>`;
      document.getElementById('retryPortfolio')?.addEventListener('click', () => renderList(activeCategory));
    }
  }

  function openModal(item) {
    modalBody.innerHTML = `
      <span class="portfolio-cat-tag">${item.category}</span>
      <h2 id="pfModalTitle" style="margin: 0.5rem 0 0.75rem;">${item.title}</h2>
      <img src="${item.imageUrl}" alt="${item.title}" style="width:100%; max-height:360px; object-fit:cover; border-radius:12px; margin-bottom:1rem;">
      <p style="margin-bottom:0.75rem;">${item.description}</p>
      <p style="font-size:0.875rem; color:var(--text-muted); margin-bottom:1.25rem;">Perkiraan durasi pengerjaan: <strong>${item.durationTag}</strong></p>
      <div style="display:flex; gap:0.75rem; flex-wrap:wrap;">
        <a href="/booking" class="btn btn-solid-mauve">Booking sekarang</a>
        <a href="/paket" class="btn btn-outline-mauve">Lihat Paket &amp; Harga</a>
      </div>`;
    modal.classList.add('active');
  }

  closeBtn?.addEventListener('click', () => modal.classList.remove('active'));
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('active');
  });

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      chips.forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      activeCategory = chip.dataset.category || 'Semua';
      renderList(activeCategory);
    });
  });

  renderList(activeCategory);
}

