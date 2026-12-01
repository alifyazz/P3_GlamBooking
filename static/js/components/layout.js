/**
 * GlamBooking - Shared Client Layout Script
 * Mengelola navigasi mobile, hidrasi identitas/kontak usaha dari GLAM_CONFIG,
 * dan komponen notifikasi toast global.
 */
import GLAM_CONFIG from '../glambooking.config.js';

export function initClientLayout() {
  initMobileNav();
  hydrateBusinessIdentity();
}

function initMobileNav() {
  const toggleBtn = document.getElementById('menuToggle');
  const navMenu = document.getElementById('navMenu');
  if (!toggleBtn || !navMenu) return;

  toggleBtn.addEventListener('click', () => {
    const isExpanded = navMenu.classList.toggle('active');
    toggleBtn.setAttribute('aria-expanded', String(isExpanded));
  });

  navMenu.querySelectorAll('.nav-link, .btn').forEach((link) => {
    link.addEventListener('click', () => {
      navMenu.classList.remove('active');
      toggleBtn.setAttribute('aria-expanded', 'false');
    });
  });
}

function hydrateBusinessIdentity() {
  document.querySelectorAll('[data-config-text]').forEach((el) => {
    const key = el.getAttribute('data-config-text');
    const val = key.split('.').reduce((acc, part) => (acc ? acc[part] : undefined), GLAM_CONFIG);
    if (val !== undefined) {
      el.textContent = String(val);
    }
  });

  document.querySelectorAll('[data-config-href="instagram"]').forEach((el) => {
    el.setAttribute('href', GLAM_CONFIG.instagramUrl);
  });

  document.querySelectorAll('[data-config-href="whatsapp"]').forEach((el) => {
    const text = encodeURIComponent(`Halo ${GLAM_CONFIG.businessName}, saya ingin bertanya mengenai layanan makeup.`);
    el.setAttribute('href', `https://wa.me/${GLAM_CONFIG.whatsappNumber}?text=${text}`);
  });

  document.querySelectorAll('[data-config-href="email"]').forEach((el) => {
    el.setAttribute('href', `mailto:${GLAM_CONFIG.email}`);
  });
}

let toastTimer = null;

export function showToast(message, tone = 'default') {
  let toast = document.getElementById('siteToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'siteToast';
    toast.className = 'toast-notice';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.dataset.tone = tone;
  toast.classList.add('show');

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 4500);
}

