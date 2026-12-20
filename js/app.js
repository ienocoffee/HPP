function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}

function updateBrandUI() {
  const s = AppState.settings;
  const loginName = document.getElementById('login-shop-name');
  const sideName = document.getElementById('sidebar-shop-name');
  const sideLogo = document.getElementById('sidebar-logo');
  const sideFallback = document.getElementById('sidebar-logo-fallback');

  if (loginName) loginName.textContent = s.shopName || 'IENO COFFEE';
  if (sideName) sideName.textContent = s.shopName || 'IENO COFFEE';

  if (s.logoBase64 && sideLogo && sideFallback) {
    sideLogo.src = s.logoBase64;
    sideLogo.classList.remove('hidden');
    sideFallback.classList.add('hidden');
  } else if (sideLogo && sideFallback) {
    sideLogo.classList.add('hidden');
    sideFallback.classList.remove('hidden');
  }
}

function switchPage(page) {
  currentPage = page;
  renderCurrentPage();
}

/* ==================== RESTOK SESUAI ISI BERSIH KEMASAN ==================== */
function restockIngredientByPack(id) {
  const ing = AppState.ingredients.find(i => i.id === id);
  if (!ing) return;
  const packQty = Number(ing.buyQty || 0);
  if (packQty <= 0) {
    showToast('Isi bersih kemasan belum diatur pada bahan ini.');
    return;
  }
  ing.stock = Number((Number(ing.stock || 0) + packQty).toFixed(2));
  saveState(true);
  renderCurrentPage();
  showToast(`Restok +${packQty} ${ing.unit} untuk ${ing.name} (Total stok: ${ing.stock} ${ing.unit})`);
}

/* ==================== CRUD BAHAN BAKU ==================== */
function startEditIngredient(id) {
  editingIngredientId = id;
  renderCurrentPage();
}

function cancelEditIngredient() {
  editingIngredientId = null;
  renderCurrentPage();
}

function deleteIngredient(id) {
  if (!confirm('Hapus bahan baku ini?')) return;
  AppState.ingredients = AppState.ingredients.filter(i => i.id !== id);
  saveState(true);
  renderCurrentPage();
  showToast('Bahan baku dihapus.');
}

function addIngredientCategory() {
  const val = (document.getElementById('new-ing-cat').value || '').trim();
  if (!val) return;
  if (!AppState.ingredientCategories.includes(val)) {
    AppState.ingredientCategories.push(val);
    saveState(true);
    renderCurrentPage();
    showToast('Kategori bahan ditambahkan.');
  }
}

function addUnitOption() {
  const val = (document.getElementById('new-unit').value || '').trim();
  if (!val) return;
  if (!AppState.units.includes(val)) {
    AppState.units.push(val);
    saveState(true);
    renderCurrentPage();
    showToast('Satuan baru ditambahkan.');
  }
}

/* ==================== CRUD MENU & RESEP ==================== */
function addRecipeRow() {
  const ingId = document.getElementById('recipe-ing-select').value;
  const qty = Number(document.getElementById('recipe-ing-qty').value);
  if (!ingId || qty <= 0) return showToast('Pilih bahan dan isi takaran resep.');
  const existing = tempRecipe.find(r => r.ingredientId === ingId);
  if (existing) existing.qty += qty;
  else tempRecipe.push({ ingredientId: ingId, qty });
  renderCurrentPage();
}

function removeRecipeRow(idx) {
  tempRecipe.splice(idx, 1);
  renderCurrentPage();
}

function startEditProduct(id) {
  const prod = AppState.products.find(p => p.id === id);
  if (!prod) return;
  editingProductId = id;
  tempRecipe = structuredClone(prod.recipe || []);
  renderCurrentPage();
}

function cancelEditProduct() {
  editingProductId = null;
  tempRecipe = [];
  renderCurrentPage();
}

function deleteProduct(id) {
  if (!confirm('Hapus menu produk ini?')) return;
  AppState.products = AppState.products.filter(p => p.id !== id);
  saveState(true);
  renderCurrentPage();
  showToast('Menu produk dihapus.');
}

function addProductCategory() {
  const val = (document.getElementById('new-prod-cat').value || '').trim();
  if (!val) return;
  if (!AppState.productCategories.includes(val)) {
    AppState.productCategories.push(val);
    saveState(true);
    renderCurrentPage();
    showToast('Kategori menu ditambahkan.');
  }
}

/* ==================== PROMO & KARYAWAN ==================== */
function togglePromo(id) {
  const p = AppState.promos.find(x => x.id === id);
  if (p) {
    p.active = !p.active;
    saveState(true);
    renderCurrentPage();
  }
}

function deletePromo(id) {
  AppState.promos = AppState.promos.filter(x => x.id !== id);
  saveState(true);
  renderCurrentPage();
  showToast('Promo dihapus.');
}

function deleteEmployee(id) {
  if (!confirm('Hapus data karyawan ini?')) return;
  AppState.employees = AppState.employees.filter(x => x.id !== id);
  saveState(true);
  renderCurrentPage();
  showToast('Data karyawan dihapus.');
}

/* ==================== UNDUH LAPORAN CSV ==================== */
function downloadTransactionsCSV() {
  const rows = (AppState.transactions || []).filter(t => (t.date || t.timestamp || '').startsWith(selectedTxMonth));
  const header = ['ID Transaksi', 'Tanggal', 'Sumber', 'Pelanggan', 'Kasir', 'Item', 'Metode Bayar', 'Total'];
  const csvLines = [header.join(',')];
  rows.forEach(t => {
    const itemsText = (t.items || []).map(i => `${i.name} (${i.qty}x)`).join(' | ');
    csvLines.push([
      `"${t.id || ''}"`,
      `"${t.date || t.timestamp || ''}"`,
      `"${t.source || 'POS'}"`,
      `"${t.customerName || '-'}"`,
      `"${t.cashierName || '-'}"`,
      `"${itemsText}"`,
      `"${t.paymentMethod || 'Tunai'}"`,
      Number(t.total || 0)
    ].join(','));
  });
  triggerCSVDownload(csvLines.join('\n'), `Laporan-Transaksi-${selectedTxMonth}.csv`);
}

function downloadAttendanceCSV() {
  const rows = (AppState.attendance || []).filter(a => (a.date || '').startsWith(selectedAttMonth));
  const header = ['Tanggal', 'Nama Karyawan', 'Jam Masuk', 'Status'];
  const csvLines = [header.join(',')];
  rows.forEach(a => {
    csvLines.push([`"${a.date}"`, `"${a.employeeName}"`, `"${a.clockIn || '-'}"`, `"${a.status || 'Hadir'}"`].join(','));
  });
  triggerCSVDownload(csvLines.join('\n'), `Laporan-Absensi-${selectedAttMonth}.csv`);
}

function triggerCSVDownload(content, filename) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ==================== BIND FORM EVENTS ==================== */
function bindPageEvents() {
  const formIng = document.getElementById('form-ingredient');
  if (formIng) {
    formIng.onsubmit = (e) => {
      e.preventDefault();
      const name = document.getElementById('ing-name').value.trim();
      const category = document.getElementById('ing-cat').value;
      const unit = document.getElementById('ing-unit').value;
      const buyPrice = Number(document.getElementById('ing-buy-price').value);
      const buyQty = Number(document.getElementById('ing-buy-qty').value);
      const stock = Number(document.getElementById('ing-stock').value);
      const minStock = Number(document.getElementById('ing-min-stock').value);
      const unitCost = buyQty > 0 ? Number((buyPrice / buyQty).toFixed(2)) : 0;

      if (editingIngredientId) {
        const idx = AppState.ingredients.findIndex(i => i.id === editingIngredientId);
        if (idx !== -1) {
          AppState.ingredients[idx] = { ...AppState.ingredients[idx], name, category, unit, buyPrice, buyQty, unitCost, stock, minStock };
        }
        editingIngredientId = null;
        showToast('Bahan baku diperbarui.');
      } else {
        AppState.ingredients.push({
          id: 'ing-' + Date.now(),
          name, category, unit, buyPrice, buyQty, unitCost, stock, minStock
        });
        showToast('Bahan baku baru disimpan.');
      }
      saveState(true);
      renderCurrentPage();
    };
  }

  const formProd = document.getElementById('form-product');
  if (formProd) {
    formProd.onsubmit = async (e) => {
      e.preventDefault();
      const name = document.getElementById('prod-name').value.trim();
      const category = document.getElementById('prod-cat').value;
      const price = Number(document.getElementById('prod-price').value);
      const availableOnline = document.getElementById('prod-online').value === 'true';
      const fileInput = document.getElementById('prod-photo');
      let photoBase64 = '';
      if (fileInput && fileInput.files[0]) {
        photoBase64 = await compressImageFile(fileInput.files[0], 360);
      }

      if (editingProductId) {
        const idx = AppState.products.findIndex(p => p.id === editingProductId);
        if (idx !== -1) {
          AppState.products[idx] = {
            ...AppState.products[idx],
            name, category, price, availableOnline,
            photoBase64: photoBase64 || AppState.products[idx].photoBase64,
            recipe: structuredClone(tempRecipe)
          };
        }
        editingProductId = null;
        showToast('Menu produk diperbarui.');
      } else {
        AppState.products.push({
          id: 'prod-' + Date.now(),
          name, category, price, availableOnline,
          photoBase64,
          recipe: structuredClone(tempRecipe)
        });
        showToast('Menu produk baru disimpan.');
      }
      tempRecipe = [];
      saveState(true);
      renderCurrentPage();
    };
  }

  const filterTx = document.getElementById('filter-tx-month');
  if (filterTx) {
    filterTx.onchange = (e) => {
      selectedTxMonth = e.target.value;
      renderCurrentPage();
    };
  }

  const filterAtt = document.getElementById('filter-att-month');
  if (filterAtt) {
    filterAtt.onchange = (e) => {
      selectedAttMonth = e.target.value;
      renderCurrentPage();
    };
  }

  const formPromo = document.getElementById('form-promo');
  if (formPromo) {
    formPromo.onsubmit = (e) => {
      e.preventDefault();
      const name = document.getElementById('prm-name').value.trim();
      const type = document.getElementById('prm-type').value;
      const channel = document.getElementById('prm-channel').value;
      const prodId = document.getElementById('prm-product').value;
      const discountType = document.getElementById('prm-disc-type').value;
      const discountValue = Number(document.getElementById('prm-disc-val').value);

      AppState.promos.push({
        id: 'prm-' + Date.now(),
        name,
        type,
        channel,
        productIds: type === 'single' ? [prodId] : [],
        discountType,
        discountValue,
        active: true
      });
      saveState(true);
      renderCurrentPage();
      showToast('Promo baru disimpan.');
    };
  }

  const formEmp = document.getElementById('form-employee');
  if (formEmp) {
    formEmp.onsubmit = (e) => {
      e.preventDefault();
      AppState.employees.push({
        id: 'emp-' + Date.now(),
        name: document.getElementById('emp-name').value.trim(),
        role: document.getElementById('emp-role').value.trim(),
        payType: document.getElementById('emp-pay-type').value,
        baseSalary: Number(document.getElementById('emp-salary').value),
        salesTarget: Number(document.getElementById('emp-target').value || 0),
        cashierPin: document.getElementById('emp-pin').value.trim(),
        benefits: document.getElementById('emp-benefits').value.trim()
      });
      saveState(true);
      renderCurrentPage();
      showToast('Data karyawan disimpan.');
    };
  }

  const formSet = document.getElementById('form-settings');
  if (formSet) {
    formSet.onsubmit = async (e) => {
      e.preventDefault();
      const logoFile = document.getElementById('set-logo').files[0];
      const qrisFile = document.getElementById('set-qris').files[0];

      if (logoFile) AppState.settings.logoBase64 = await compressImageFile(logoFile, 240);
      if (qrisFile) AppState.settings.qrisBase64 = await compressImageFile(qrisFile, 420);

      AppState.settings.shopName = document.getElementById('set-shop-name').value.trim();
      AppState.settings.waNumber = document.getElementById('set-wa').value.trim();
      AppState.settings.address = document.getElementById('set-address').value.trim();
      AppState.settings.socialMedia = document.getElementById('set-social').value.trim();
      AppState.settings.adminUser = document.getElementById('set-admin-user').value.trim();
      AppState.settings.adminPass = document.getElementById('set-admin-pass').value.trim();
      AppState.settings.appsScriptUrl = document.getElementById('set-script-url').value.trim();
      AppState.settings.autoSync = document.getElementById('set-auto-sync').value === 'true';
      AppState.settings.syncIntervalSec = Number(document.getElementById('set-sync-sec').value || 15);

      updateBrandUI();
      saveState(false);
      startAutoSyncLoop();
      if (AppState.settings.appsScriptUrl) {
        await pushToCloud(true);
      } else {
        showToast('Pengaturan lokal disimpan.');
      }
      renderCurrentPage();
    };
  }
}

/* ==================== INIT & LOGIN ==================== */
document.addEventListener('DOMContentLoaded', () => {
  updateBrandUI();

  const loginForm = document.getElementById('login-form');
  const loginScreen = document.getElementById('login-screen');
  const appContainer = document.getElementById('app-container');

  if (sessionStorage.getItem('ieno_hpp_logged_in') === '1') {
    loginScreen.classList.add('hidden');
    appContainer.classList.remove('hidden');
    renderCurrentPage();
    if (AppState.settings.appsScriptUrl) pullFromCloud(false);
  }

  if (loginForm) {
    loginForm.onsubmit = (e) => {
      e.preventDefault();
      const u = document.getElementById('login-user').value.trim();
      const p = document.getElementById('login-pass').value.trim();
      if (u === (AppState.settings.adminUser || 'admin') && p === (AppState.settings.adminPass || '123456')) {
        sessionStorage.setItem('ieno_hpp_logged_in', '1');
        loginScreen.classList.add('hidden');
        appContainer.classList.remove('hidden');
        renderCurrentPage();
        if (AppState.settings.appsScriptUrl) pullFromCloud(false);
      } else {
        document.getElementById('login-error').classList.remove('hidden');
      }
    };
  }

  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.onclick = () => switchPage(btn.dataset.page);
  });

  const btnSync = document.getElementById('btn-sync-now');
  if (btnSync) btnSync.onclick = () => pullFromCloud(true);

  const btnLogout = document.getElementById('btn-logout');
  if (btnLogout) {
    btnLogout.onclick = () => {
      sessionStorage.removeItem('ieno_hpp_logged_in');
      appContainer.classList.add('hidden');
      loginScreen.classList.remove('hidden');
    };
  }
});
