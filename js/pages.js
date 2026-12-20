let recipeDraft = [];
let selectedTxMonth = new Date().toISOString().slice(0, 7);
let selectedAttMonth = new Date().toISOString().slice(0, 7);

function matchMonthFilter(rawDateStr, yyyyMm) {
  if (!yyyyMm) return true;
  const str = String(rawDateStr || '');
  if (str.startsWith(yyyyMm)) return true;

  const [yStr, mStr] = yyyyMm.split('-');
  const targetY = Number(yStr);
  const targetM = Number(mStr);

  const matchIndo = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (matchIndo) {
    return Number(matchIndo[2]) === targetM && Number(matchIndo[3]) === targetY;
  }
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return (parsed.getMonth() + 1) === targetM && parsed.getFullYear() === targetY;
  }
  return false;
}

function renderPage(page) {
  const container = document.getElementById('page-view');
  if (!container) return;

  if (page === 'dashboard') renderDashboardPage(container);
  else if (page === 'hpp-stok') renderIngredientsPage(container);
  else if (page === 'menu-produk') renderProductsPage(container);
  else if (page === 'transaksi') renderTransactionsPage(container);
  else if (page === 'promo') renderPromosPage(container);
  else if (page === 'karyawan') renderEmployeesPage(container);
  else if (page === 'pengaturan') renderSettingsPage(container);
}

// ================= 1. DASHBOARD RINGKASAN =================
function renderDashboardPage(container) {
  const txs = AppState.transactions || [];
  const ings = AppState.ingredients || [];
  const prods = AppState.products || [];

  const totalOmzet = txs.reduce((s, t) => s + Number(t.total || 0), 0);
  const totalHpp = txs.reduce((s, t) => s + Number(t.totalHpp || 0), 0);
  const labaKotor = totalOmzet - totalHpp;
  const lowStocks = ings.filter(i => Number(i.stock) <= Number(i.minStock));

  container.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Total Omzet Penjualan</div>
        <div class="kpi-value">${formatRp(totalOmzet)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Total Modal HPP Terpakai</div>
        <div class="kpi-value">${formatRp(totalHpp)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Estimasi Laba Kotor</div>
        <div class="kpi-value">${formatRp(labaKotor)}</div>
      </div>
      <div class="kpi-card ${lowStocks.length > 0 ? 'warn' : ''}">
        <div class="kpi-label">Menu Aktif / Bahan Menipis</div>
        <div class="kpi-value">${prods.length} Menu / ${lowStocks.length} Menipis</div>
      </div>
    </div>

    <div class="two-col">
      <div class="card">
        <div class="card-header">
          <h3>Peringatan Stok Bahan Menipis</h3>
        </div>
        ${lowStocks.length === 0
          ? '<p class="muted small">Semua stok bahan baku berada di atas batas minimum.</p>'
          : `<div class="table-wrap">
              <table>
                <thead><tr><th>Bahan</th><th>Sisa</th><th>Batas Min</th></tr></thead>
                <tbody>
                  ${lowStocks.map(i => `
                    <tr>
                      <td><strong>${i.name}</strong></td>
                      <td><span class="badge badge-warn">${i.stock} ${i.unit}</span></td>
                      <td>${i.minStock} ${i.unit}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>`
        }
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Transaksi Terbaru</h3>
          <button class="btn btn-outline btn-sm" onclick="navigateTo('transaksi')">Lihat Semua</button>
        </div>
        ${txs.length === 0
          ? '<p class="muted small">Belum ada transaksi tercatat.</p>'
          : `<div class="table-wrap">
              <table>
                <thead><tr><th>No. Struk</th><th>Sumber</th><th>Total</th></tr></thead>
                <tbody>
                  ${txs.slice(0, 6).map(t => `
                    <tr>
                      <td><strong>${t.id}</strong><div class="small muted">${t.date}</div></td>
                      <td>${t.channel || 'Kasir POS'}</td>
                      <td><strong>${formatRp(t.total)}</strong></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>`
        }
      </div>
    </div>
  `;
}

// ================= 2. HPP & STOK BAHAN =================
function renderIngredientsPage(container) {
  const ings = AppState.ingredients || [];
  const cats = AppState.ingredientCategories || ['Biji Kopi', 'Susu & Dairy', 'Sirup & Bubuk', 'Kemasan (Cup/Lid)', 'Topping'];
  const units = AppState.units || ['gram', 'ml', 'pcs', 'kg', 'liter'];

  container.innerHTML = `
    <div class="two-col">
      <div class="card">
        <div class="card-header">
          <h3>Input Bahan Baku & Hitung HPP</h3>
        </div>
        <form id="form-add-ing">
          <div class="form-group">
            <label>Nama Bahan Baku</label>
            <input type="text" id="ing-name" placeholder="Contoh: Espresso House Blend" required />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Kategori</label>
              <input type="text" id="ing-cat" list="ing-cat-list" placeholder="Pilih / ketik baru" required />
              <datalist id="ing-cat-list">
                ${cats.map(c => `<option value="${c}"></option>`).join('')}
              </datalist>
            </div>
            <div class="form-group">
              <label>Satuan</label>
              <select id="ing-unit">
                ${units.map(u => `<option value="${u}">${u}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Harga Beli Kemasan (Rp)</label>
              <input type="number" id="ing-buy-price" min="0" placeholder="220000" required />
            </div>
            <div class="form-group">
              <label>Isi Bersih Kemasan</label>
              <input type="number" id="ing-buy-qty" min="1" placeholder="1000" required />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Stok Awal</label>
              <input type="number" id="ing-stock" min="0" placeholder="2500" required />
            </div>
            <div class="form-group">
              <label>Batas Stok Minimum</label>
              <input type="number" id="ing-min" min="0" value="500" required />
            </div>
          </div>
          <button type="submit" class="btn btn-primary btn-block">Simpan Bahan Baku</button>
        </form>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Master Stok & HPP Bahan</h3>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nama Bahan</th>
                <th>HPP / Satuan</th>
                <th>Sisa Stok</th>
                <th>Restok</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${ings.length === 0
                ? '<tr><td colspan="5" class="muted">Belum ada bahan baku.</td></tr>'
                : ings.map(i => {
                  const isLow = Number(i.stock) <= Number(i.minStock);
                  return `
                    <tr>
                      <td>
                        <strong>${i.name}</strong>
                        <div class="small muted">${i.category} (${formatRp(i.buyPrice)} / ${i.buyQty} ${i.unit})</div>
                      </td>
                      <td><strong>${formatRp(i.unitCost)}</strong> / ${i.unit}</td>
                      <td><span class="badge ${isLow ? 'badge-warn' : 'badge-ok'}">${i.stock} ${i.unit}</span></td>
                      <td>
                        <button class="btn btn-light btn-sm" onclick="quickAdjustIng('${i.id}', -10)">-10</button>
                        <button class="btn btn-light btn-sm" onclick="quickAdjustIng('${i.id}', 100)">+100</button>
                      </td>
                      <td><button class="btn btn-danger btn-sm" onclick="removeIngredient('${i.id}')">Hapus</button></td>
                    </tr>
                  `;
                }).join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  document.getElementById('form-add-ing')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const cat = document.getElementById('ing-cat').value.trim();
    const buyPrice = Number(document.getElementById('ing-buy-price').value);
    const buyQty = Number(document.getElementById('ing-buy-qty').value);
    const unitCost = buyQty > 0 ? buyPrice / buyQty : 0;

    if (cat && !AppState.ingredientCategories.includes(cat)) {
      AppState.ingredientCategories.push(cat);
    }

    AppState.ingredients.push({
      id: 'ing-' + Date.now(),
      name: document.getElementById('ing-name').value.trim(),
      category: cat,
      unit: document.getElementById('ing-unit').value,
      buyPrice,
      buyQty,
      unitCost,
      stock: Number(document.getElementById('ing-stock').value),
      minStock: Number(document.getElementById('ing-min').value)
    });

    saveState();
    renderCurrentPage();
    showToast('Bahan baku berhasil disimpan.');
  });
}

function quickAdjustIng(id, delta) {
  const item = (AppState.ingredients || []).find(x => x.id === id);
  if (!item) return;
  item.stock = Math.max(0, Number(item.stock || 0) + delta);
  saveState();
  renderCurrentPage();
}

function removeIngredient(id) {
  AppState.ingredients = (AppState.ingredients || []).filter(x => x.id !== id);
  saveState();
  renderCurrentPage();
}

// ================= 3. MENU & RESEP =================
function renderProductsPage(container) {
  const ings = AppState.ingredients || [];
  const prods = AppState.products || [];
  const prodCats = AppState.productCategories || ['Signature Coffee', 'Milk Based', 'Non-Coffee', 'Mocktail', 'Snack'];

  const totalDraftHpp = recipeDraft.reduce((s, r) => {
    const ing = ings.find(i => i.id === r.ingredientId);
    return s + ((ing ? ing.unitCost : 0) * Number(r.qty || 0));
  }, 0);

  container.innerHTML = `
    <div class="two-col">
      <div class="card">
        <div class="card-header">
          <h3>Buat Menu Produk & Resep HPP</h3>
        </div>
        <form id="form-add-prod">
          <div class="form-group">
            <label>Nama Menu</label>
            <input type="text" id="prod-name" placeholder="Es Kopi Susu Aren 16oz" required />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Kategori Menu</label>
              <input type="text" id="prod-cat" list="prod-cat-list" placeholder="Pilih / ketik kategori" required />
              <datalist id="prod-cat-list">
                ${prodCats.map(c => `<option value="${c}"></option>`).join('')}
              </datalist>
            </div>
            <div class="form-group">
              <label>Harga Jual (Rp)</label>
              <input type="number" id="prod-price" min="0" placeholder="20000" required />
            </div>
          </div>
          <div class="form-group">
            <label>Foto Menu (Tampil di Pesan Cepat)</label>
            <input type="file" id="prod-photo" accept="image/*" />
          </div>

          <div style="background:var(--sage-tint);padding:12px;border-radius:10px;border:1px solid var(--border-light);margin-bottom:12px;">
            <strong class="small">Komposisi Resep (Potong Stok Otomatis)</strong>
            <div style="display:flex;gap:6px;margin-top:8px;">
              <select id="draft-ing-id" style="flex:2;">
                ${ings.map(i => `<option value="${i.id}">${i.name} (${formatRp(i.unitCost)}/${i.unit})</option>`).join('')}
              </select>
              <input type="number" id="draft-ing-qty" placeholder="Takaran" min="0.1" step="0.1" style="flex:1;" />
              <button type="button" class="btn btn-outline btn-sm" onclick="addDraftRecipeLine()">+ Bahan</button>
            </div>
            <div style="margin-top:8px;">
              ${recipeDraft.map((r, idx) => {
                const ing = ings.find(i => i.id === r.ingredientId);
                const cost = (ing ? ing.unitCost : 0) * r.qty;
                return `
                  <div class="small" style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px dashed var(--border-light);">
                    <span>${ing ? ing.name : r.ingredientId} (${r.qty} ${ing ? ing.unit : ''})</span>
                    <span>${formatRp(cost)} <button type="button" class="btn btn-danger btn-sm" style="padding:1px 6px;" onclick="recipeDraft.splice(${idx},1);renderCurrentPage()">x</button></span>
                  </div>
                `;
              }).join('')}
            </div>
            <div style="margin-top:8px;font-weight:700;color:var(--forest-green);">Total Modal HPP: ${formatRp(totalDraftHpp)}</div>
          </div>

          <label class="small" style="display:flex;align-items:center;gap:6px;margin-bottom:14px;">
            <input type="checkbox" id="prod-online" checked /> Tampilkan di Aplikasi Pesan Cepat Pelanggan
          </label>

          <button type="submit" class="btn btn-primary btn-block">Simpan Produk Menu</button>
        </form>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Daftar Menu & Margin Laba</h3>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Foto</th><th>Nama Menu</th><th>HPP</th><th>Harga Jual</th><th>Margin</th><th>Aksi</th></tr></thead>
            <tbody>
              ${prods.length === 0
                ? '<tr><td colspan="6" class="muted">Belum ada menu produk.</td></tr>'
                : prods.map(p => {
                  const hpp = p.hpp !== undefined ? Number(p.hpp) : calculateProductHPP(p);
                  return `
                    <tr>
                      <td>${p.photoBase64 ? `<img src="${p.photoBase64}" class="prod-thumb" />` : '<span class="small muted">-</span>'}</td>
                      <td><strong>${p.name}</strong><div class="small muted">${p.category}</div></td>
                      <td>${formatRp(hpp)}</td>
                      <td><strong>${formatRp(p.price)}</strong></td>
                      <td><span class="badge badge-ok">${formatRp(Number(p.price) - hpp)}</span></td>
                      <td><button class="btn btn-danger btn-sm" onclick="removeProduct('${p.id}')">Hapus</button></td>
                    </tr>
                  `;
                }).join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  document.getElementById('form-add-prod')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const cat = document.getElementById('prod-cat').value.trim();
    const file = document.getElementById('prod-photo')?.files?.[0];
    const photoBase64 = file ? await compressImageFile(file, 360) : '';
    const hpp = Math.round(recipeDraft.reduce((s, r) => {
      const ing = ings.find(i => i.id === r.ingredientId);
      return s + ((ing ? ing.unitCost : 0) * r.qty);
    }, 0));

    if (cat && !AppState.productCategories.includes(cat)) {
      AppState.productCategories.push(cat);
    }

    AppState.products.push({
      id: 'prod-' + Date.now(),
      name: document.getElementById('prod-name').value.trim(),
      category: cat,
      price: Number(document.getElementById('prod-price').value),
      hpp,
      recipe: recipeDraft.map(r => ({ ingredientId: r.ingredientId, qty: r.qty })),
      availableOnline: document.getElementById('prod-online')?.checked !== false,
      photoBase64
    });

    recipeDraft = [];
    saveState();
    renderCurrentPage();
    showToast('Menu produk berhasil ditambahkan.');
  });
}

function addDraftRecipeLine() {
  const ingId = document.getElementById('draft-ing-id')?.value;
  const qty = Number(document.getElementById('draft-ing-qty')?.value || 0);
  if (!ingId || qty <= 0) return;

  const exist = recipeDraft.find(r => r.ingredientId === ingId);
  if (exist) exist.qty += qty;
  else recipeDraft.push({ ingredientId: ingId, qty });
  renderCurrentPage();
}

function removeProduct(id) {
  AppState.products = (AppState.products || []).filter(p => p.id !== id);
  saveState();
  renderCurrentPage();
}

// ================= 4. RIWAYAT TRANSAKSI & LAPORAN BULANAN CSV =================
function renderTransactionsPage(container) {
  const filtered = (AppState.transactions || []).filter(t => matchMonthFilter(t.date, selectedTxMonth));
  const sumOmzet = filtered.reduce((s, t) => s + Number(t.total || 0), 0);
  const sumHpp = filtered.reduce((s, t) => s + Number(t.totalHpp || 0), 0);

  container.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card"><div class="kpi-label">Omzet Bulan Terpilih</div><div class="kpi-value">${formatRp(sumOmzet)}</div></div>
      <div class="kpi-card warn"><div class="kpi-label">Total HPP Terpakai</div><div class="kpi-value">${formatRp(sumHpp)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Estimasi Laba Kotor</div><div class="kpi-value">${formatRp(sumOmzet - sumHpp)}</div></div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3>Riwayat Transaksi & Laporan Keuangan Bulanan</h3>
          <p class="small muted">Diarsipkan ke tab Arsip_Bulanan & dibersihkan otomatis tiap tanggal 1.</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <input type="month" value="${selectedTxMonth}" onchange="selectedTxMonth=this.value;renderCurrentPage()" style="width:auto;" />
          <button class="btn btn-primary btn-sm" onclick="exportMonthlyTxCSV()">Unduh Laporan CSV</button>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>No. Struk</th>
              <th>Waktu</th>
              <th>Sumber</th>
              <th>Pelanggan</th>
              <th>Item Pesanan</th>
              <th>Omzet</th>
              <th>HPP Modal</th>
              <th>Laba Kotor</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.length === 0
              ? '<tr><td colspan="8" class="muted">Belum ada transaksi pada bulan yang dipilih.</td></tr>'
              : filtered.map(t => {
                const omz = Number(t.total || 0);
                const hpp = Number(t.totalHpp || 0);
                return `
                  <tr>
                    <td><strong>${t.id}</strong></td>
                    <td>${t.date}</td>
                    <td>${t.channel || 'Kasir POS'}</td>
                    <td>${t.customerName || 'Umum'}</td>
                    <td>${(t.items || []).map(i => `${i.name} (${i.qty}x)`).join(', ')}</td>
                    <td><strong>${formatRp(omz)}</strong></td>
                    <td>${formatRp(hpp)}</td>
                    <td><span class="badge badge-ok">${formatRp(omz - hpp)}</span></td>
                  </tr>
                `;
              }).join('')
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function exportMonthlyTxCSV() {
  const filtered = (AppState.transactions || []).filter(t => matchMonthFilter(t.date, selectedTxMonth));
  if (filtered.length === 0) {
    showToast('Tidak ada transaksi pada bulan yang dipilih.');
    return;
  }

  const headers = ['No_Struk', 'Waktu', 'Sumber', 'Kasir', 'Pelanggan', 'Item_Pesanan', 'Subtotal', 'Diskon', 'Omzet_Bersih', 'HPP_Modal', 'Laba_Kotor'];
  let sumOmzet = 0;
  let sumHpp = 0;

  const rows = filtered.map(t => {
    const sub = Number(t.subtotal || t.total || 0);
    const disc = Number(t.discount || 0);
    const omz = Number(t.total || 0);
    const hpp = Number(t.totalHpp || 0);
    sumOmzet += omz;
    sumHpp += hpp;

    return [
      t.id,
      `"${t.date}"`,
      `"${t.channel || 'Kasir POS'}"`,
      `"${t.cashier || '-'}"`,
      `"${t.customerName || 'Umum'}"`,
      `"${(t.items || []).map(i => `${i.name} x${i.qty}`).join('; ')}"`,
      sub, disc, omz, hpp, omz - hpp
    ];
  });

  rows.push(['', '', '', '', '', 'TOTAL BULANAN', '', '', sumOmzet, sumHpp, sumOmzet - sumHpp]);

  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Laporan_Keuangan_HPP_${selectedTxMonth}.csv`;
  a.click();
  showToast('Laporan bulanan berhasil diunduh.');
}

// ================= 5. PROMO & DISKON =================
function renderPromosPage(container) {
  const prods = AppState.products || [];
  const promos = AppState.promos || [];

  container.innerHTML = `
    <div class="two-col">
      <div class="card">
        <div class="card-header">
          <h3>Buat Promo & Bundling</h3>
        </div>
        <form id="form-add-promo">
          <div class="form-group">
            <label>Nama Promo</label>
            <input type="text" id="promo-name" placeholder="Promo Opening Kopsu Aren" required />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Jenis Promo</label>
              <select id="promo-type">
                <option value="all">Semua Menu</option>
                <option value="single">Produk Tertentu</option>
                <option value="bundle">Paket Bundling</option>
              </select>
            </div>
            <div class="form-group">
              <label>Channel Berlaku</label>
              <select id="promo-channel">
                <option value="all">Semua (POS & Online)</option>
                <option value="offline">Kasir POS Saja</option>
                <option value="online">Pesan Cepat Saja</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Tipe Potongan</label>
              <select id="promo-disc-type">
                <option value="percent">Persen (%)</option>
                <option value="nominal">Nominal (Rp)</option>
              </select>
            </div>
            <div class="form-group">
              <label>Nilai Diskon</label>
              <input type="number" id="promo-disc-val" min="1" required />
            </div>
          </div>
          <div class="form-group">
            <label>Pilih Produk (untuk Produk Tertentu / Bundling)</label>
            <div style="display:flex;flex-wrap:wrap;gap:10px;background:var(--sage-tint);padding:10px;border-radius:8px;">
              ${prods.map(p => `<label class="small"><input type="checkbox" class="promo-chk" value="${p.id}" /> ${p.name}</label>`).join('')}
            </div>
          </div>
          <button type="submit" class="btn btn-primary btn-block">Simpan Promo</button>
        </form>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Daftar Promo Aktif</h3>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Nama Promo</th><th>Diskon</th><th>Channel</th><th>Aksi</th></tr></thead>
            <tbody>
              ${promos.length === 0
                ? '<tr><td colspan="4" class="muted">Belum ada promo.</td></tr>'
                : promos.map(pr => `
                  <tr>
                    <td><strong>${pr.name}</strong><div class="small muted">Target: ${pr.type}</div></td>
                    <td><strong>${pr.discountType === 'percent' ? pr.discountValue + '%' : formatRp(pr.discountValue)}</strong></td>
                    <td>${pr.channel}</td>
                    <td>
                      <button class="btn btn-light btn-sm" onclick="togglePromo('${pr.id}')">${pr.active ? 'Aktif' : 'Nonaktif'}</button>
                      <button class="btn btn-danger btn-sm" onclick="removePromo('${pr.id}')">Hapus</button>
                    </td>
                  </tr>
                `).join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  document.getElementById('form-add-promo')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const selectedIds = Array.from(document.querySelectorAll('.promo-chk:checked')).map(c => c.value);
    AppState.promos.push({
      id: 'prm-' + Date.now(),
      name: document.getElementById('promo-name').value.trim(),
      type: document.getElementById('promo-type').value,
      discountType: document.getElementById('promo-disc-type').value,
      discountValue: Number(document.getElementById('promo-disc-val').value),
      channel: document.getElementById('promo-channel').value,
      productIds: selectedIds,
      active: true
    });
    saveState();
    renderCurrentPage();
    showToast('Promo berhasil disimpan.');
  });
}

function togglePromo(id) {
  const pr = (AppState.promos || []).find(x => x.id === id);
  if (pr) pr.active = !pr.active;
  saveState();
  renderCurrentPage();
}

function removePromo(id) {
  AppState.promos = (AppState.promos || []).filter(x => x.id !== id);
  saveState();
  renderCurrentPage();
}

// ================= 6. KARYAWAN & ABSENSI BULANAN =================
function renderEmployeesPage(container) {
  const emps = AppState.employees || [];
  const filteredAtt = (AppState.attendance || []).filter(a => matchMonthFilter(a.date, selectedAttMonth));

  const countByEmp = {};
  filteredAtt.forEach(a => {
    const n = a.employeeName || 'Kasir';
    countByEmp[n] = (countByEmp[n] || 0) + 1;
  });
  const summaryHtml = Object.keys(countByEmp).length === 0
    ? 'Belum ada catatan kehadiran pada bulan ini.'
    : 'Rekap Kehadiran Bulan Ini: ' + Object.keys(countByEmp).map(n => `<strong>${n}</strong>: ${countByEmp[n]}x hadir`).join(' &nbsp;|&nbsp; ');

  container.innerHTML = `
    <div class="two-col">
      <div class="card">
        <div class="card-header">
          <h3>Tambah Karyawan & PIN Kasir</h3>
        </div>
        <form id="form-add-emp">
          <div class="form-group">
            <label>Nama Karyawan</label>
            <input type="text" id="emp-name" required />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Jabatan</label>
              <input type="text" id="emp-role" value="Barista / Kasir" required />
            </div>
            <div class="form-group">
              <label>PIN Login Kasir POS</label>
              <input type="text" id="emp-pin" placeholder="1122" required />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Sistem Gaji</label>
              <select id="emp-pay-type">
                <option value="monthly">Bulanan</option>
                <option value="daily">Harian</option>
              </select>
            </div>
            <div class="form-group">
              <label>Gaji Pokok (Rp)</label>
              <input type="number" id="emp-salary" value="2500000" min="0" />
            </div>
          </div>
          <div class="form-group">
            <label>Tunjangan & Bonus</label>
            <input type="text" id="emp-benefits" placeholder="Uang makan, BPJS, Bonus Target" />
          </div>
          <button type="submit" class="btn btn-primary btn-block">Simpan Data Karyawan</button>
        </form>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Daftar Karyawan Aktif</h3>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Nama & Jabatan</th><th>Gaji & Tunjangan</th><th>PIN POS</th><th>Aksi</th></tr></thead>
            <tbody>
              ${emps.map(e => `
                <tr>
                  <td><strong>${e.name}</strong><div class="small muted">${e.role}</div></td>
                  <td>${formatRp(e.baseSalary || 0)} (${e.payType === 'daily' ? 'Harian' : 'Bulanan'})<div class="small muted">${e.benefits || '-'}</div></td>
                  <td><code>${e.cashierPin}</code></td>
                  <td><button class="btn btn-danger btn-sm" onclick="removeEmp('${e.id}')">Hapus</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3>Riwayat & Rekap Absensi Kasir Bulanan</h3>
          <p class="small muted">Diarsipkan ke tab Arsip_Absensi & direset otomatis tiap tanggal 1.</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <input type="month" value="${selectedAttMonth}" onchange="selectedAttMonth=this.value;renderCurrentPage()" style="width:auto;" />
          <button class="btn btn-primary btn-sm" onclick="exportMonthlyAttCSV()">Unduh Absensi CSV</button>
        </div>
      </div>

      <div class="guide-box" style="margin-bottom:14px;">${summaryHtml}</div>

      <div class="table-wrap">
        <table>
          <thead><tr><th>Tanggal</th><th>Nama Karyawan</th><th>Jam Masuk</th><th>Jam Keluar</th><th>Status</th></tr></thead>
          <tbody>
            ${filteredAtt.length === 0
              ? '<tr><td colspan="5" class="muted">Belum ada catatan absensi pada bulan ini.</td></tr>'
              : filteredAtt.map(a => `
                <tr>
                  <td>${a.date || '-'}</td>
                  <td><strong>${a.employeeName || '-'}</strong></td>
                  <td>${a.clockIn || '-'}</td>
                  <td>${a.clockOut || '-'}</td>
                  <td><span class="badge badge-ok">${a.status || 'Hadir'}</span></td>
                </tr>
              `).join('')
            }
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('form-add-emp')?.addEventListener('submit', (e) => {
    e.preventDefault();
    AppState.employees.push({
      id: 'emp-' + Date.now(),
      name: document.getElementById('emp-name').value.trim(),
      role: document.getElementById('emp-role').value.trim(),
      payType: document.getElementById('emp-pay-type').value,
      baseSalary: Number(document.getElementById('emp-salary').value || 0),
      benefits: document.getElementById('emp-benefits').value.trim(),
      cashierPin: document.getElementById('emp-pin').value.trim()
    });
    saveState();
    renderCurrentPage();
    showToast('Karyawan berhasil ditambahkan.');
  });
}

function removeEmp(id) {
  AppState.employees = (AppState.employees || []).filter(e => e.id !== id);
  saveState();
  renderCurrentPage();
}

function exportMonthlyAttCSV() {
  const filtered = (AppState.attendance || []).filter(a => matchMonthFilter(a.date, selectedAttMonth));
  if (filtered.length === 0) {
    showToast('Tidak ada data absensi pada bulan yang dipilih.');
    return;
  }

  const headers = ['Tanggal', 'ID_Karyawan', 'Nama_Karyawan', 'Jam_Masuk', 'Jam_Keluar', 'Status'];
  const rows = filtered.map(a => [
    `"${a.date || '-'}"`,
    `"${a.employeeId || '-'}"`,
    `"${a.employeeName || '-'}"`,
    `"${a.clockIn || '-'}"`,
    `"${a.clockOut || '-'}"`,
    `"${a.status || 'Hadir'}"`
  ]);

  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Rekap_Absensi_Karyawan_${selectedAttMonth}.csv`;
  a.click();
  showToast('Rekap absensi bulanan berhasil diunduh.');
}

// ================= 7. PENGATURAN & SYNC CLOUD =================
function renderSettingsPage(container) {
  const s = AppState.settings || {};

  container.innerHTML = `
    <div class="two-col">
      <div class="card">
        <div class="card-header">
          <h3>Profil Kedai, QRIS & Koneksi Cloud</h3>
        </div>
        <form id="form-settings">
          <div class="form-row">
            <div class="form-group">
              <label>Nama Kedai</label>
              <input type="text" id="set-shop-name" value="${s.shopName || 'IENO COFFEE'}" required />
            </div>
            <div class="form-group">
              <label>No. WhatsApp Kedai</label>
              <input type="text" id="set-wa" value="${s.waNumber || ''}" placeholder="62812..." />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Alamat Kedai</label>
              <input type="text" id="set-address" value="${s.address || ''}" />
            </div>
            <div class="form-group">
              <label>Sosial Media</label>
              <input type="text" id="set-sosmed" value="${s.socialMedia || ''}" />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Username Admin</label>
              <input type="text" id="set-admin-user" value="${s.adminUser || 'admin'}" required />
            </div>
            <div class="form-group">
              <label>Password Admin</label>
              <input type="text" id="set-admin-pass" value="${s.adminPass || '123456'}" required />
            </div>
          </div>
          <div class="form-group">
            <label>URL Web App Google Apps Script (/exec)</label>
            <input type="url" id="set-script-url" value="${s.appsScriptUrl || s.scriptUrl || ''}" placeholder="https://google.com" />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Logo Kedai</label>
              <input type="file" id="set-logo" accept="image/*" />
            </div>
            <div class="form-group">
              <label>Gambar QRIS Pembayaran</label>
              <input type="file" id="set-qris" accept="image/*" />
            </div>
          </div>
          <button type="submit" class="btn btn-primary btn-block">Simpan Pengaturan & Sync Cloud</button>
        </form>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Panduan Sinkronisasi POS & Pesan Cepat</h3>
        </div>
        <div class="guide-box">
          <strong>Cara Menghubungkan Aplikasi Kasir POS & Pesan Cepat:</strong>
          <ol>
            <li>Pastikan <strong>URL Web App Google Apps Script</strong> di samping sudah terisi dan tersimpan.</li>
            <li>Salin URL <code>/exec</code> yang sama ke file <code>kasir-pos/js/pos-sync.js</code> dan <code>pesan-cepat/js/order-sync.js</code>.</li>
            <li>Setiap transaksi dari Kasir POS maupun Pesan Cepat otomatis memotong stok bahan di Aplikasi HPP ini.</li>
            <li>Setiap tanggal 1 pukul 00:00, transaksi dan absensi bulan sebelumnya otomatis diarsipkan ke tab baru di Google Sheet.</li>
          </ol>
        </div>
      </div>
    </div>
  `;

  document.getElementById('form-settings')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const logoFile = document.getElementById('set-logo')?.files?.[0];
    const qrisFile = document.getElementById('set-qris')?.files?.[0];

    const logoBase64 = logoFile ? await compressImageFile(logoFile, 300) : (s.logoBase64 || '');
    const qrisBase64 = qrisFile ? await compressImageFile(qrisFile, 450) : (s.qrisBase64 || '');
    const scriptUrlVal = document.getElementById('set-script-url').value.trim();

    AppState.settings = {
      ...s,
      shopName: document.getElementById('set-shop-name').value.trim(),
      waNumber: document.getElementById('set-wa').value.trim(),
      address: document.getElementById('set-address').value.trim(),
      socialMedia: document.getElementById('set-sosmed').value.trim(),
      adminUser: document.getElementById('set-admin-user').value.trim() || 'admin',
      adminPass: document.getElementById('set-admin-pass').value.trim() || '123456',
      appsScriptUrl: scriptUrlVal,
      scriptUrl: scriptUrlVal,
      logoBase64,
      qrisBase64
    };

    saveState(false);
    updateShopBrandUI();
    if (typeof pushToCloud === 'function' && scriptUrlVal) {
      await pushToCloud(true);
    }
    showToast('Pengaturan berhasil disimpan.');
  });
}
