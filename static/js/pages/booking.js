import GLAM_CONFIG from '../glambooking.config.js';
import { createBooking, getAvailability, getServices } from '../services/api.js';
import { initClientLayout, showToast } from '../components/layout.js';
import {
  formatDateID,
  formatDurationID,
  formatRupiah,
  getMonthNameID,
  isValidEmail,
  isValidWhatsApp,
  normalizeWhatsApp,
} from '../utils/format.js';

document.addEventListener('DOMContentLoaded', () => {
  initClientLayout();
  initBookingWizard();
});

async function initBookingWizard() {
  const loadingEl = document.getElementById('bookingLoadingState');
  const errorEl = document.getElementById('bookingErrorState');
  const errorMsgEl = document.getElementById('bookingLoadErrorMsg');
  const retryBtn = document.getElementById('retryBookingInit');
  const workspaceEl = document.getElementById('bookingWorkspace');

  const params = new URLSearchParams(window.location.search);
  const prePackageId = params.get('paket');
  const preDate = params.get('tanggal');

  const now = new Date();
  const state = {
    step: 1,
    packages: [],
    addons: [],
    packageId: null,
    addonIds: [],
    calYear: now.getFullYear(),
    calMonth: now.getMonth() + 1,
    eventDate: preDate || null,
    startTime: null,
    endTime: null,
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    eventLocation: '',
    notes: '',
    agreedTerms: false,
    submitting: false,
  };

  if (preDate && /^\d{4}-\d{2}-\d{2}$/.test(preDate)) {
    const [y, m] = preDate.split('-').map(Number);
    state.calYear = y;
    state.calMonth = m;
  }

  retryBtn?.addEventListener('click', loadInitial);

  async function loadInitial() {
    loadingEl.hidden = false;
    errorEl.hidden = true;
    workspaceEl.hidden = true;

    try {
      const { packages, addons } = await getServices();
      state.packages = packages;
      state.addons = addons;
      if (prePackageId && packages.some((p) => p.id === prePackageId)) {
        state.packageId = prePackageId;
      } else if (packages.length) {
        state.packageId = packages.find((p) => p.featured)?.id || packages[0].id;
      }

      loadingEl.hidden = true;
      workspaceEl.hidden = false;

      renderStep1();
      renderTermsBox();
      bindFormInputs();
      bindCalendarNav();
      bindStepperAndNav();
      updateUI();
    } catch (err) {
      loadingEl.hidden = true;
      errorEl.hidden = false;
      errorMsgEl.textContent = err.message || 'Gagal memuat layanan booking.';
    }
  }

  function getSelectedPackage() {
    return state.packages.find((p) => p.id === state.packageId) || null;
  }

  function getSelectedAddons() {
    return state.addons.filter((a) => state.addonIds.includes(a.id));
  }

  function computeTotals() {
    const pkg = getSelectedPackage();
    const addons = getSelectedAddons();
    const pkgPrice = pkg ? pkg.price : 0;
    const addonsPrice = addons.reduce((s, a) => s + a.price, 0);
    const totalPrice = pkgPrice + addonsPrice;
    const totalDuration = (pkg ? pkg.durationMinutes : 0) + addons.reduce((s, a) => s + a.durationMinutes, 0);
    const dpBase = Math.round((totalPrice * GLAM_CONFIG.dpPercentage) / 100);
    const remaining = Math.max(0, totalPrice - dpBase);
    return { pkg, addons, pkgPrice, addonsPrice, totalPrice, totalDuration, dpBase, remaining };
  }

  function renderStep1() {
    const pkgGrid = document.getElementById('wizardPackageGrid');
    const addonList = document.getElementById('wizardAddonList');

    pkgGrid.innerHTML = state.packages
      .map((pkg) => {
        const selected = pkg.id === state.packageId;
        const dp = Math.round((pkg.price * GLAM_CONFIG.dpPercentage) / 100);
        return `
          <button type="button" class="selectable-card ${selected ? 'is-selected' : ''}" data-pkg-id="${pkg.id}">
            <div style="display:flex; justify-content:space-between; width:100%; gap:0.5rem;">
              <strong style="color:var(--mauve-dark); font-size:1rem;">${pkg.name}</strong>
              <span style="font-weight:700; color:var(--mauve-dark);">${formatRupiah(pkg.price)}</span>
            </div>
            <span style="font-size:0.82rem; color:var(--text-muted);">${pkg.tagline}</span>
            <span style="font-size:0.78rem; color:var(--accent-coral-hover); font-weight:600;">
              ⏱ ${formatDurationID(pkg.durationMinutes)} • DP ${GLAM_CONFIG.dpPercentage}% (${formatRupiah(dp)})
            </span>
          </button>`;
      })
      .join('');

    pkgGrid.querySelectorAll('[data-pkg-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.packageId !== btn.dataset.pkgId) {
          state.packageId = btn.dataset.pkgId;
          state.startTime = null;
          state.endTime = null;
          renderStep1();
          updateSummaryAside();
        }
      });
    });

    addonList.innerHTML = state.addons
      .map((addon) => {
        const checked = state.addonIds.includes(addon.id);
        return `
          <label class="addon-check-row">
            <div style="display:flex; gap:0.75rem; align-items:flex-start;">
              <input type="checkbox" value="${addon.id}" ${checked ? 'checked' : ''} class="addon-checkbox">
              <div>
                <strong>${addon.name}</strong>
                <div style="font-size:0.82rem; color:var(--text-muted);">${addon.description}</div>
                <div style="font-size:0.78rem; color:var(--mauve-light); margin-top:0.15rem;">
                  ${addon.durationMinutes > 0 ? `+${formatDurationID(addon.durationMinutes)}` : 'Tanpa tambahan waktu'}
                </div>
              </div>
            </div>
            <strong style="color:var(--mauve-dark); white-space:nowrap;">+${formatRupiah(addon.price)}</strong>
          </label>`;
      })
      .join('');

    addonList.querySelectorAll('.addon-checkbox').forEach((cb) => {
      cb.addEventListener('change', () => {
        if (cb.checked) {
          if (!state.addonIds.includes(cb.value)) state.addonIds.push(cb.value);
        } else {
          state.addonIds = state.addonIds.filter((id) => id !== cb.value);
        }
        state.startTime = null;
        state.endTime = null;
        updateSummaryAside();
      });
    });
  }

  async function renderCalendar() {
    const titleEl = document.getElementById('wizardCalTitle');
    const subEl = document.getElementById('wizardCalSub');
    const gridEl = document.getElementById('wizardCalGrid');
    const { totalDuration } = computeTotals();

    titleEl.textContent = `${getMonthNameID(state.calMonth)} ${state.calYear}`;
    subEl.textContent = `Memeriksa tanggal untuk total durasi ${formatDurationID(totalDuration)}...`;
    gridEl.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:1.25rem;">Memuat kalender...</div>`;

    try {
      const avail = await getAvailability(state.calYear, state.calMonth, { durationMinutes: totalDuration });
      subEl.textContent = `Pilih tanggal hijau yang tersedia`;
      const firstWeekday = new Date(state.calYear, state.calMonth - 1, 1).getDay();
      const daysInMonth = new Date(state.calYear, state.calMonth, 0).getDate();

      gridEl.innerHTML = '';
      for (let i = 0; i < firstWeekday; i++) {
        const blank = document.createElement('div');
        blank.setAttribute('aria-hidden', 'true');
        gridEl.appendChild(blank);
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${state.calYear}-${String(state.calMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const info = avail.days[dateStr];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'calendar-date-cell';

        const num = document.createElement('span');
        num.className = 'day-number';
        num.textContent = String(d);
        btn.appendChild(num);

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
          btn.setAttribute('aria-label', `${formatDateID(dateStr)}, terisi atau diblokir`);
          btn.title = info.reason || 'Tanggal penuh/diblokir';
        } else {
          btn.classList.add('is-available');
          btn.setAttribute('aria-label', `${formatDateID(dateStr)}, ${info.label}`);
          if (state.eventDate === dateStr) {
            btn.classList.add('is-selected');
          }
          btn.addEventListener('click', () => {
            clearStepError();
            if (state.eventDate !== dateStr) {
              state.eventDate = dateStr;
              state.startTime = null;
              state.endTime = null;
            }
            gridEl.querySelectorAll('.calendar-date-cell').forEach((el) => el.classList.remove('is-selected'));
            btn.classList.add('is-selected');
            updateSummaryAside();
          });
        }
        gridEl.appendChild(btn);
      }
    } catch (err) {
      gridEl.innerHTML = `<div class="state-box is-error" style="grid-column:1/-1;">Gagal memuat kalender. Coba lagi.</div>`;
    }
  }

  function bindCalendarNav() {
    document.getElementById('wizardCalPrev')?.addEventListener('click', () => {
      if (state.calYear === now.getFullYear() && state.calMonth <= now.getMonth() + 1) return;
      state.calMonth -= 1;
      if (state.calMonth < 1) {
        state.calMonth = 12;
        state.calYear -= 1;
      }
      renderCalendar();
    });
    document.getElementById('wizardCalNext')?.addEventListener('click', () => {
      state.calMonth += 1;
      if (state.calMonth > 12) {
        state.calMonth = 1;
        state.calYear += 1;
      }
      renderCalendar();
    });
  }

  async function renderTimeSlots() {
    const container = document.getElementById('timeSlotsContainer');
    const hintEl = document.getElementById('slotRuleHint');
    const { totalDuration } = computeTotals();

    const startStr = `${String(GLAM_CONFIG.workHours.startHour).padStart(2, '0')}:00`;
    const endStr = `${String(GLAM_CONFIG.workHours.endHour).padStart(2, '0')}:00`;
    hintEl.textContent = `Tanggal terpilih: ${formatDateID(state.eventDate)} • Total durasi layanan: ${formatDurationID(totalDuration)} • Jam kerja ${startStr}–${endStr} WIB (termasuk jeda antarklien ${GLAM_CONFIG.bufferMinutesBetweenClients} menit).`;

    container.innerHTML = `<div class="state-box"><div class="state-spinner" aria-hidden="true"></div><p>Memeriksa slot jam kosong...</p></div>`;

    try {
      const [y, m] = state.eventDate.split('-').map(Number);
      const avail = await getAvailability(y, m, {
        date: state.eventDate,
        durationMinutes: totalDuration,
      });
      const { blockedReason, slots } = avail.timeSlots || { blockedReason: null, slots: [] };

      if (blockedReason || !slots.length) {
        container.innerHTML = `
          <div class="state-box is-error">
            <h3>Tidak Ada Jam Tersedia</h3>
            <p style="margin: 0.5rem 0 1rem;">${blockedReason || 'Seluruh jam pada tanggal ini bertabrakan dengan jadwal lain (+ jeda) atau tidak mencukupi durasi layanan.'}</p>
            <button type="button" class="btn btn-outline-mauve btn-sm" id="backToDateBtn">Pilih Tanggal Lain</button>
          </div>`;
        document.getElementById('backToDateBtn')?.addEventListener('click', () => goToStep(2));
        return;
      }

      container.innerHTML = `
        <div class="time-slots-grid">
          ${slots
            .map(
              (s) => `
            <button type="button" class="time-slot-btn ${state.startTime === s.startTime ? 'is-selected' : ''}"
                    data-start="${s.startTime}" data-end="${s.endTime}">
              <div>${s.startTime} – ${s.endTime}</div>
              <small style="font-weight:400; opacity:0.85;">Tersedia</small>
            </button>`
            )
            .join('')}
        </div>`;

      container.querySelectorAll('.time-slot-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          clearStepError();
          state.startTime = btn.dataset.start;
          state.endTime = btn.dataset.end;
          container.querySelectorAll('.time-slot-btn').forEach((el) => el.classList.remove('is-selected'));
          btn.classList.add('is-selected');
          updateSummaryAside();
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="state-box is-error">Gagal memuat slot jam.</div>`;
    }
  }

  function bindFormInputs() {
    const nameEl = document.getElementById('inputCustomerName');
    const emailEl = document.getElementById('inputCustomerEmail');
    const phoneEl = document.getElementById('inputCustomerPhone');
    const locEl = document.getElementById('inputEventLocation');
    const notesEl = document.getElementById('inputNotes');
    const phoneHint = document.getElementById('phoneNormalizedHint');
    const agreeCb = document.getElementById('checkboxAgreeTerms');

    nameEl?.addEventListener('input', () => {
      state.customerName = nameEl.value;
      clearFieldError('errCustomerName', nameEl);
    });
    emailEl?.addEventListener('input', () => {
      state.customerEmail = emailEl.value;
      clearFieldError('errCustomerEmail', emailEl);
    });
    phoneEl?.addEventListener('input', () => {
      state.customerPhone = phoneEl.value;
      clearFieldError('errCustomerPhone', phoneEl);
      const norm = normalizeWhatsApp(phoneEl.value);
      phoneHint.textContent = norm ? `Akan dinormalisasi menjadi: ${norm}` : 'Format 08xx otomatis dinormalisasi menjadi 628xx.';
    });
    phoneEl?.addEventListener('blur', () => {
      const norm = normalizeWhatsApp(phoneEl.value);
      if (norm) {
        phoneEl.value = norm;
        state.customerPhone = norm;
      }
    });
    locEl?.addEventListener('input', () => {
      state.eventLocation = locEl.value;
      clearFieldError('errEventLocation', locEl);
    });
    notesEl?.addEventListener('input', () => {
      state.notes = notesEl.value;
    });
    agreeCb?.addEventListener('change', () => {
      state.agreedTerms = agreeCb.checked;
      document.getElementById('errAgreeTerms').textContent = '';
    });
  }

  function renderTermsBox() {
    const box = document.getElementById('termsSummaryBox');
    if (!box) return;
    box.innerHTML = `
      <ul class="policy-list">
        <li><strong>Uang Muka (DP):</strong> ${GLAM_CONFIG.dpPercentage}% dari total biaya, wajib dibayar dalam <strong>${GLAM_CONFIG.dpDeadlineHours} jam</strong> setelah booking dibuat (ditambah 3 digit kode unik).</li>
        <li><strong>Pembatalan &amp; Refund:</strong> Batal &ge; H-${GLAM_CONFIG.cancellationDeadlineDays} sebelum acara mendapat pengembalian <strong>${GLAM_CONFIG.refundPercentBeforeDeadline}%</strong> dari dana terverifikasi; batal &lt; H-${GLAM_CONFIG.cancellationDeadlineDays} mendapat <strong>${GLAM_CONFIG.refundPercentAfterDeadline}%</strong>. Jika belum membayar DP, tidak ada proses refund.</li>
        <li><strong>Ubah Jadwal (Reschedule):</strong> Maksimal H-${GLAM_CONFIG.rescheduleDeadlineDays} sebelum acara untuk persetujuan otomatis pada slot kosong; lewat batas akan diteruskan ke admin MUA.</li>
      </ul>`;
  }

  function renderStep6Review() {
    const box = document.getElementById('finalReviewBox');
    const totals = computeTotals();
    const normPhone = normalizeWhatsApp(state.customerPhone);
    const deadlinePreview = new Date(Date.now() + GLAM_CONFIG.dpDeadlineHours * 3600 * 1000);

    box.innerHTML = `
      <div class="bank-transfer-box" style="margin-bottom: 1.25rem;">
        <h3 style="font-size: 1.05rem; margin-bottom: 0.75rem;">Detail Jadwal &amp; Klien</h3>
        <div class="detail-kv-list">
          <span class="detail-kv-label">Paket Utama</span>
          <span class="detail-kv-value">${totals.pkg?.name || '-'} (${formatDurationID(totals.pkg?.durationMinutes || 0)})</span>
          <span class="detail-kv-label">Add-on</span>
          <span class="detail-kv-value">${totals.addons.length ? totals.addons.map((a) => a.name).join(', ') : 'Tidak ada'}</span>
          <span class="detail-kv-label">Tanggal &amp; Jam</span>
          <span class="detail-kv-value">${formatDateID(state.eventDate)} • ${state.startTime}–${state.endTime} WIB (${formatDurationID(totals.totalDuration)})</span>
          <span class="detail-kv-label">Nama Klien</span>
          <span class="detail-kv-value">${state.customerName}</span>
          <span class="detail-kv-label">Email</span>
          <span class="detail-kv-value">${state.customerEmail}</span>
          <span class="detail-kv-label">WhatsApp</span>
          <span class="detail-kv-value">${normPhone}</span>
          <span class="detail-kv-label">Lokasi Acara</span>
          <span class="detail-kv-value">${state.eventLocation}</span>
          ${state.notes ? `<span class="detail-kv-label">Catatan</span><span class="detail-kv-value">${state.notes}</span>` : ''}
        </div>
      </div>

      <h3 style="font-size: 1.05rem; margin-bottom: 0.65rem;">Rincian Biaya Otomatis</h3>
      <table class="cost-table" style="margin-bottom: 1rem;">
        <tr><td>Harga Paket (${totals.pkg?.name || '-'})</td><td>${formatRupiah(totals.pkgPrice)}</td></tr>
        ${totals.addons.map((a) => `<tr><td>Add-on: ${a.name}</td><td>${formatRupiah(a.price)}</td></tr>`).join('')}
        <tr class="is-total"><td>Total Biaya Layanan</td><td>${formatRupiah(totals.totalPrice)}</td></tr>
        <tr><td>Estimasi DP (${GLAM_CONFIG.dpPercentage}%) + 3 digit kode unik</td><td>${formatRupiah(totals.dpBase)} + kode unik</td></tr>
        <tr><td>Sisa Pelunasan</td><td>${formatRupiah(totals.remaining)}</td></tr>
        <tr><td>Batas Waktu Bayar DP</td><td>${GLAM_CONFIG.dpDeadlineHours} jam (sekitar ${deadlinePreview.toLocaleString('id-ID')})</td></tr>
      </table>

      <div class="alert-banner info">
        Kode pesanan acak (<code>GB-XXXXXX</code>) dan 3 digit kode unik transfer akan dibuat otomatis begitu Anda menekan tombol <strong>Kirim Booking Sekarang</strong>.
      </div>`;
  }

  function updateSummaryAside() {
    const el = document.getElementById('liveSummaryContent');
    const totals = computeTotals();
    el.innerHTML = `
      <table class="cost-table">
        <tr><td>Paket</td><td>${totals.pkg ? totals.pkg.name : '-'}</td></tr>
        <tr><td>Total Durasi</td><td>${formatDurationID(totals.totalDuration)}</td></tr>
        <tr><td>Tanggal</td><td>${state.eventDate ? formatDateID(state.eventDate) : 'Belum dipilih'}</td></tr>
        <tr><td>Jam</td><td>${state.startTime ? `${state.startTime}–${state.endTime} WIB` : 'Belum dipilih'}</td></tr>
        <tr><td>Harga Paket</td><td>${formatRupiah(totals.pkgPrice)}</td></tr>
        <tr><td>Total Add-on (${totals.addons.length})</td><td>${formatRupiah(totals.addonsPrice)}</td></tr>
        <tr class="is-total"><td>Total</td><td>${formatRupiah(totals.totalPrice)}</td></tr>
        <tr><td>DP (${GLAM_CONFIG.dpPercentage}%)</td><td>${formatRupiah(totals.dpBase)}</td></tr>
        <tr><td>Sisa Pelunasan</td><td>${formatRupiah(totals.remaining)}</td></tr>
      </table>
      <p style="font-size:0.78rem; color:var(--text-muted); margin-top:0.85rem;">
        Batas bayar DP: <strong>${GLAM_CONFIG.dpDeadlineHours} jam</strong> setelah booking dibuat.
      </p>`;
  }

  function clearFieldError(errId, inputEl) {
    const errEl = document.getElementById(errId);
    if (errEl) errEl.textContent = '';
    if (inputEl) inputEl.classList.remove('has-error');
  }

  function setFieldError(errId, inputEl, msg) {
    const errEl = document.getElementById(errId);
    if (errEl) errEl.textContent = msg;
    if (inputEl) inputEl.classList.add('has-error');
  }

  function showStepError(msg) {
    const box = document.getElementById('stepErrorAlert');
    box.textContent = msg;
    box.hidden = false;
  }

  function clearStepError() {
    const box = document.getElementById('stepErrorAlert');
    box.hidden = true;
    box.textContent = '';
  }

  function validateStep(stepNum) {
    clearStepError();
    if (stepNum === 1) {
      if (!state.packageId) {
        showStepError('Silakan pilih salah satu paket layanan terlebih dahulu.');
        return false;
      }
      return true;
    }
    if (stepNum === 2) {
      if (!state.eventDate) {
        showStepError('Silakan pilih tanggal acara yang tersedia (ditandai hijau) di kalender.');
        return false;
      }
      return true;
    }
    if (stepNum === 3) {
      if (!state.startTime) {
        showStepError('Silakan pilih salah satu jam mulai yang tersedia.');
        return false;
      }
      return true;
    }
    if (stepNum === 4) {
      const nameEl = document.getElementById('inputCustomerName');
      const emailEl = document.getElementById('inputCustomerEmail');
      const phoneEl = document.getElementById('inputCustomerPhone');
      const locEl = document.getElementById('inputEventLocation');
      let ok = true;

      if (state.customerName.trim().length < 2) {
        setFieldError('errCustomerName', nameEl, 'Nama lengkap minimal 2 karakter.');
        ok = false;
      }
      if (!isValidEmail(state.customerEmail)) {
        setFieldError('errCustomerEmail', emailEl, 'Masukkan format alamat email yang valid.');
        ok = false;
      }
      if (!isValidWhatsApp(state.customerPhone)) {
        setFieldError('errCustomerPhone', phoneEl, 'Masukkan nomor WhatsApp Indonesia yang valid (contoh: 081234567890).');
        ok = false;
      } else {
        const norm = normalizeWhatsApp(state.customerPhone);
        state.customerPhone = norm;
        phoneEl.value = norm;
      }
      if (state.eventLocation.trim().length < 5) {
        setFieldError('errEventLocation', locEl, 'Masukkan alamat atau lokasi acara secara jelas.');
        ok = false;
      }
      if (!ok) {
        showStepError('Mohon periksa kembali isian data diri yang ditandai merah.');
      }
      return ok;
    }
    if (stepNum === 5) {
      if (!state.agreedTerms) {
        document.getElementById('errAgreeTerms').textContent = 'Anda wajib menyetujui ketentuan sebelum melanjutkan.';
        showStepError('Centang kotak persetujuan ketentuan terlebih dahulu.');
        return false;
      }
      return true;
    }
    return true;
  }

  function goToStep(targetStep) {
    state.step = targetStep;
    clearStepError();
    updateUI();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateUI() {
    document.querySelectorAll('[data-step-pane]').forEach((pane) => {
      pane.hidden = Number(pane.dataset.stepPane) !== state.step;
    });

    document.querySelectorAll('#bookingStepper .stepper-item').forEach((btn) => {
      const s = Number(btn.dataset.step);
      btn.classList.toggle('is-active', s === state.step);
      btn.classList.toggle('is-done', s < state.step);
    });

    const prevBtn = document.getElementById('btnWizardPrev');
    const nextBtn = document.getElementById('btnWizardNext');
    const submitBtn = document.getElementById('btnWizardSubmit');
    prevBtn.hidden = state.step === 1;
    nextBtn.hidden = state.step === 6;
    submitBtn.hidden = state.step !== 6;

    const clarityMap = {
      1: ['Langkah 1 dari 6: Memilih paket & add-on', 'Pilih tanggal acara pada kalender bulanan'],
      2: ['Langkah 2 dari 6: Memilih tanggal acara', 'Pilih jam mulai yang bebas bentrok'],
      3: ['Langkah 3 dari 6: Memilih jam layanan', 'Isi nama, email, WhatsApp, dan lokasi acara'],
      4: ['Langkah 4 dari 6: Mengisi data diri', 'Baca dan setujui ketentuan layanan'],
      5: ['Langkah 5 dari 6: Persetujuan ketentuan', 'Periksa ringkasan biaya otomatis & kirim booking'],
      6: ['Langkah 6 dari 6: Konfirmasi akhir sebelum kirim', 'Kirim booking lalu transfer DP sesuai kode unik'],
    };
    document.getElementById('clarityPosition').textContent = clarityMap[state.step][0];
    document.getElementById('clarityNext').textContent = clarityMap[state.step][1];

    if (state.step === 2) renderCalendar();
    if (state.step === 3) renderTimeSlots();
    if (state.step === 6) renderStep6Review();
    updateSummaryAside();
  }

  function bindStepperAndNav() {
    document.getElementById('btnWizardPrev')?.addEventListener('click', () => {
      if (state.step > 1) goToStep(state.step - 1);
    });

    document.getElementById('btnWizardNext')?.addEventListener('click', () => {
      if (validateStep(state.step) && state.step < 6) {
        goToStep(state.step + 1);
      }
    });

    document.querySelectorAll('#bookingStepper .stepper-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = Number(btn.dataset.step);
        if (target < state.step) {
          goToStep(target);
        }
      });
    });

    document.getElementById('btnWizardSubmit')?.addEventListener('click', async () => {
      if (state.submitting) return;
      for (let s = 1; s <= 5; s++) {
        if (!validateStep(s)) {
          goToStep(s);
          return;
        }
      }

      const btn = document.getElementById('btnWizardSubmit');
      state.submitting = true;
      btn.disabled = true;
      btn.textContent = 'Memeriksa slot & membuat pesanan...';

      try {
        const created = await createBooking({
          packageId: state.packageId,
          addonIds: state.addonIds,
          eventDate: state.eventDate,
          startTime: state.startTime,
          customerName: state.customerName,
          customerEmail: state.customerEmail,
          customerPhone: state.customerPhone,
          eventLocation: state.eventLocation,
          notes: state.notes,
        });
        showToast(`Booking ${created.orderCode} berhasil dibuat!`);
        window.location.href = `/konfirmasi/${encodeURIComponent(created.token)}`;
      } catch (err) {
        state.submitting = false;
        btn.disabled = false;
        btn.textContent = 'Kirim Booking Sekarang';
        showStepError(err.message || 'Gagal mengirim booking.');
        if (String(err.message).toLowerCase().includes('slot')) {
          goToStep(3);
          showStepError(err.message);
        }
      }
    });
  }

  loadInitial();
}

