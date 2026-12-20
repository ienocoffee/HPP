let currentPage = 'dashboard';

const PAGE_META = {
  'dashboard': {
    title: 'Dashboard Ringkasan',
    subtitle: 'Pantau performa penjualan, pendapatan, dan stok bahan baku'
  },
  'hpp-stok': {
    title: 'HPP & Stok Bahan',
    subtitle: 'Kelola harga beli bahan baku, perhitungan HPP otomatis, dan sisa stok'
  },
  'menu-produk': {
    title: 'Menu & Resep',
    subtitle: 'Atur menu jual, resep takaran bahan, dan foto produk untuk Pesan Cepat'
  },
  'transaksi': {
    title: 'Riwayat Transaksi & Laporan Bulanan',
    subtitle: 'Pantau pemasukan kasir/online, HPP terpakai, laba kotor, dan ekspor CSV bulanan'
  },
  'promo': {
    title: 'Promo & Diskon',
    subtitle: 'Buat promo satuan, bundling, atau semua menu untuk Kasir POS & Pesan Cepat'
  },
  'karyawan': {
    title: 'Karyawan & Absensi Bulanan',
    subtitle: 'Kelola data kasir, PIN login POS, dan rekap kehadiran bulanan'
  },
  'pengaturan': {
    title: 'Pengaturan & Sync',
    subtitle: 'Atur profil kedai, QRIS, akun admin, dan koneksi Google Sheets'
  }
};

function showToast(msg) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 3200);
}

function updateShopBrandUI() {
  const s = AppState.settings || {};
  const shopName = s.shopName || 'IENO COFFEE';

  const loginTitle = document.getElementById('login-shop-name');
  const sideTitle = document.getElementById('sidebar-shop-name');
  const sideLogo = document.getElementById('sidebar-logo');
  const sideFallback = document.getElementById('sidebar-logo-fallback');

  if (loginTitle) loginTitle.textContent = shopName;
  if (sideTitle) sideTitle.textContent = shopName;

  if (s.logoBase64 && sideLogo) {
    sideLogo.src = s.logoBase64;
    sideLogo.classList.remove('hidden');
    if (sideFallback) sideFallback.classList.add('hidden');
  }
}

// ================= LOGIN & LOGOUT =================
document.getElementById('login-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const userInput = document.getElementById('login-user').value.trim();
  const passInput = document.getElementById('login-pass').value.trim();

  const s = AppState.settings || {};
  const validUser = s.adminUser || 'admin';
  const validPass = s.adminPass || '123456';

  if (userInput === validUser && passInput === validPass) {
    sessionStorage.setItem('hpp_admin_logged_in', '1');
    document.getElementById('login-error')?.classList.add('hidden');
    openMainApp();
  } else {
    const errEl = document.getElementById('login-error');
    if (errEl) {
      errEl.textContent = 'Username atau password salah!';
      errEl.classList.remove('hidden');
    }
  }
});

document.getElementById('btn-logout')?.addEventListener('click', () => {
  sessionStorage.removeItem('hpp_admin_logged_in');
  location.reload();
});

function openMainApp() {
  document.getElementById('login-screen')?.classList.add('hidden');
  document.getElementById('app-container')?.classList.remove('hidden');
  updateShopBrandUI();
  navigateTo(currentPage);
}

// ================= NAVIGASI SIDEBAR =================
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    const page = btn.dataset.page;
    if (page) navigateTo(page);
  });
});

function navigateTo(page) {
  currentPage = page;
  document.querySelectorAll('.nav-item').forEach(b => {
    b.classList.toggle('active', b.dataset.page === page);
  });

  const meta = PAGE_META[page] || PAGE_META['dashboard'];
  const titleEl = document.getElementById('page-title');
  const subEl = document.getElementById('page-subtitle');
  if (titleEl) titleEl.textContent = meta.title;
  if (subEl) subEl.textContent = meta.subtitle;

  renderCurrentPage();
}

function renderCurrentPage() {
  if (typeof renderPage === 'function') {
    renderPage(currentPage);
  }
}

// ================= TOMBOL SYNC CLOUD =================
document.getElementById('btn-sync-now')?.addEventListener('click', async () => {
  if (typeof pullFromCloud === 'function') {
    await pullFromCloud(true);
  } else if (typeof syncFromCloud === 'function') {
    await syncFromCloud(true);
  }
  updateShopBrandUI();
  renderCurrentPage();
});

// ================= INISIALISASI AWAL =================
updateShopBrandUI();
if (sessionStorage.getItem('hpp_admin_logged_in') === '1') {
  openMainApp();
}
