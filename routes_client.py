"""
GlamBooking - Blueprint Rute Sisi Klien
Menyajikan halaman website utama tanpa login: portofolio, paket, ketentuan,
alur booking, konfirmasi, halaman pesanan (/pesanan/:token), lacak pesanan,
serta halaman simulasi /demo khusus mode pengembangan.
"""

import os
from flask import Blueprint, render_template, current_app, abort, request

client_bp = Blueprint('client', __name__)


def _is_dev_mode():
    env_flag = os.environ.get('FLASK_DEBUG', '').strip().lower()
    if env_flag in ('false', '0', 'no'):
        return False
    return bool(current_app.debug) or env_flag in ('true', '1', '')


@client_bp.app_context_processor
def inject_client_env():
    """Suntikkan variabel environment API_BASE_URL dan info navigasi aktif ke seluruh template."""
    return {
        'api_base_url': os.environ.get('GLAMBOOKING_API_BASE_URL', '/api'),
        'is_dev_mode': _is_dev_mode(),
        'current_path': request.path,
    }


@client_bp.route('/portofolio')
def portofolio():
    return render_template('portofolio.html')


@client_bp.route('/paket')
def paket():
    return render_template('paket.html')


@client_bp.route('/ketentuan')
def ketentuan():
    return render_template('ketentuan.html')


@client_bp.route('/booking')
def booking():
    return render_template('booking.html')


@client_bp.route('/konfirmasi/<token>')
def konfirmasi(token):
    return render_template('konfirmasi.html', order_token=token)


@client_bp.route('/pesanan/<token>')
def pesanan(token):
    return render_template('pesanan.html', order_token=token)


@client_bp.route('/lacak')
def lacak():
    return render_template('lacak.html')


@client_bp.route('/demo')
def demo_panel():
    if not _is_dev_mode():
        abort(404)
    return render_template('demo.html')

