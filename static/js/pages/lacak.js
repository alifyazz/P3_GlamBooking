import GLAM_CONFIG from '../glambooking.config.js';
import { trackOrder } from '../services/api.js';
import { initClientLayout } from '../components/layout.js';

const TRACK_GUARD_KEY = 'glambooking_track_guard_v1';

document.addEventListener('DOMContentLoaded', () => {
  initClientLayout();
  initTrackPage();
});

function readGuard() {
  try {
    const raw = localStorage.getItem(TRACK_GUARD_KEY);
    return raw ? JSON.parse(raw) : { attempts: 0, lockedUntil: 0 };
  } catch {
    return { attempts: 0, lockedUntil: 0 };
  }
}

function saveGuard(data) {
  try {
    localStorage.setItem(TRACK_GUARD_KEY, JSON.stringify(data));
  } catch {
    // Abaikan jika storage diblokir
  }
}

function initTrackPage() {
  const form = document.getElementById('trackOrderForm');
  const codeInput = document.getElementById('trackOrderCode');
  const contactInput = document.getElementById('trackContact');
  const submitBtn = document.getElementById('trackSubmitBtn');
  const errBanner = document.getElementById('trackErrorBanner');
  const lockBanner = document.getElementById('trackLockBanner');

  let lockInterval = null;

  function refreshLockUI() {
    const guard = readGuard();
    const remainingMs = guard.lockedUntil - Date.now();
    if (remainingMs > 0) {
      const secs = Math.ceil(remainingMs / 1000);
      lockBanner.hidden = false;
      lockBanner.innerHTML = `<strong>Terlalu banyak percobaan gagal (${GLAM_CONFIG.maxTrackAttempts}x).</strong> Silakan tunggu <strong>${secs} detik</strong> sebelum mencoba kembali (simulasi UI; pembatasan laju sebenarnya diterapkan di backend).`;
      submitBtn.disabled = true;
      return true;
    }

    if (guard.lockedUntil && remainingMs <= 0) {
      saveGuard({ attempts: 0, lockedUntil: 0 });
    }
    lockBanner.hidden = true;
    submitBtn.disabled = false;
    if (lockInterval) {
      clearInterval(lockInterval);
      lockInterval = null;
    }
    return false;
  }

  function startLockTicker() {
    if (lockInterval) clearInterval(lockInterval);
    lockInterval = setInterval(refreshLockUI, 1000);
  }

  if (refreshLockUI()) {
    startLockTicker();
  }

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    errBanner.hidden = true;

    if (refreshLockUI()) {
      startLockTicker();
      return;
    }

    const code = codeInput.value.trim();
    const contact = contactInput.value.trim();

    if (!code || !contact) {
      errBanner.hidden = false;
      errBanner.textContent = 'Isi kode pesanan dan email atau nomor WhatsApp Anda.';
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Mencocokkan data...';

    try {
      const result = await trackOrder(code, contact);
      saveGuard({ attempts: 0, lockedUntil: 0 });
      window.location.href = `/pesanan/${encodeURIComponent(result.token)}`;
    } catch {
      const guard = readGuard();
      const nextAttempts = (guard.attempts || 0) + 1;
      if (nextAttempts >= GLAM_CONFIG.maxTrackAttempts) {
        const lockedUntil = Date.now() + GLAM_CONFIG.trackLockoutSeconds * 1000;
        saveGuard({ attempts: nextAttempts, lockedUntil });
        errBanner.hidden = false;
        errBanner.textContent = 'Data tidak cocok.';
        refreshLockUI();
        startLockTicker();
      } else {
        saveGuard({ attempts: nextAttempts, lockedUntil: 0 });
        errBanner.hidden = false;
        errBanner.textContent = `Data tidak cocok. (Percobaan gagal ${nextAttempts} dari ${GLAM_CONFIG.maxTrackAttempts})`;
        submitBtn.disabled = false;
      }
      submitBtn.textContent = 'Buka Halaman Pesanan';
    }
  });
}

