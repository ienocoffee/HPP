let currentPage = 'dashboard';
let selectedTxMonth = new Date().toISOString().slice(0, 7);
let selectedAttMonth = new Date().toISOString().slice(0, 7);
let editingIngredientId = null;
let editingProductId = null;
let tempRecipe = [];

const pageMeta = {
  dashboard: { title: 'Dashboard Ringkasan', subtitle: 'Pantau performa penjualan, pendapatan, dan stok bahan baku' },
  'hpp-stok': { title: 'HPP & Stok Bahan Baku', subtitle: 'Kelola harga beli, isi kemasan, stok opname, dan restok cepat' },
  'menu-produk': { title: 'Menu Produk & Resep', subtitle: 'Atur resep bahan baku, harga jual, margin HPP, dan foto menu' },
  transaksi: { title: 'Riwayat Transaksi', subtitle: 'Laporan pemasukan dari Kasir POS & Pesan Cepat beserta ekspor bulanan' },
  promo: { title: 'Promo & Diskon', subtitle: 'Atur promo item tunggal, semua menu, atau saluran online/offline' },
  karyawan: { title: 'Karyawan & Absensi', subtitle: 'Data pegawai, PIN kasir, gaji, serta laporan absensi bulanan' },
  pengaturan: { title: 'Pengaturan & Sync Cloud', subtitle: 'Profil kedai, QRIS, akun admin, dan integrasi Google Sheets' }
};

function renderCurrentPage() {
  const meta = pageMeta[currentPage] || pageMeta.dashboard;
  const titleEl = document.getElementById('page-title');
  const subEl = document.getElementById('page-subtitle');
  if (titleEl) titleEl.textContent = meta.title;
  if (subEl) subEl.textContent = meta.subtitle;

  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.page === currentPage);
  });

  const view = document.getElementById('page-view');
  if (!view) return;

  if (currentPage === 'dashboard') view.innerHTML = renderDashboardPage();
  else if (currentPage === 'hpp-stok') view.innerHTML = renderHppStokPage();
  else if (currentPage === 'menu-produk') view.innerHTML = renderMenuProdukPage();
  else if (currentPage === 'transaksi') view.innerHTML = renderTransaksiPage();
  else if (currentPage === 'promo') view.innerHTML = renderPromoPage();
  else if (currentPage === 'karyawan') view.innerHTML = renderKaryawanPage();
  else if (currentPage === 'pengaturan') view.innerHTML = renderPengaturanPage();

  bindPageEvents();
}

/* ==================== 1. DASHBOARD ==================== */
function renderDashboardPage() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const monthStr = new Date().toISOString().slice(0, 7);

  const txToday = (AppState.transactions || []).filter(t => (t.date || t.timestamp || '').startsWith(todayStr));
  const txMonth = (AppState.transactions || []).filter(t => (t.date || t.timestamp || '').startsWith(monthStr));

  const revToday = txToday.reduce((s, t) => s + Number(t.total || 0), 0);
  const revMonth = txMonth.reduce((s, t) => s + Number(t.total || 0), 0);
  const lowStocks = (AppState.ingredients || []).filter(i => Number(i.stock) <= Number(i.minStock));

  return `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Omzet Hari Ini</div>
        <div class="kpi-value">${formatRp(revToday)}</div>
        <div class="muted small" style="margin-top:4px;">${txToday.length} transaksi hari ini</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Omzet Bulan Ini (${monthStr})</div>
        <div class="kpi-value">${formatRp(revMonth)}</div>
        <div class="muted small" style="margin-top:4px;">${txMonth.length} transaksi bulan ini</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Total Menu Aktif</div>
        <div class="kpi-value">${(AppState.products || []).length} Menu</div>
        <div class="muted small" style="margin-top:4px;">${(AppState.ingredients || []).length} bahan baku terdaftar</div>
      </div>
      <div class="kpi-card ${lowStocks.length > 0 ? 'warn' : ''}">
        <div class="kpi-label">Peringatan Stok Menipis</div>
        <div class="kpi-value">${lowStocks.length} Bahan</div>
        <div class="muted small" style="margin-top:4px;">${lowStocks.length > 0 ? 'Segera lakukan restok kemasan' : 'Semua stok aman'}</div>
      </div>
    </div>

    <div class="two-col">
      <div class="card">
        <div class="card-header">
          <h3>Bahan Perlu Restok</h3>
          <button class="btn btn-light btn-sm" onclick="switchPage('hpp-stok')">Kelola Stok</button>
        </div>
        ${lowStocks.length === 0
          ? '<p class="muted">Semua stok bahan baku masih di atas batas minimum.</p>'
          : `<div class="table-wrap"><table>
              <thead><tr><th>Bahan</th><th>Sisa Stok</th><th>Isi Kemasan</th><th>Aksi</th></tr></thead>
              <tbody>
                ${lowStocks.map(i => `
                  <tr>
                    <td><strong>${i.name}</strong><br><span class="muted small">${i.category}</span></td>
                    <td><span class="badge badge-warn">${i.stock} ${i.unit}</span></td>
                    <td>${i.buyQty} ${i.unit}</td>
                    <td><button class="btn btn-primary btn-sm" onclick="restockIngredientByPack('${i.id}')">+Restok (${i.buyQty} ${i.unit})</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table></div>`
        }
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Transaksi Terbaru</h3>
          <button class="btn btn-light btn-sm" onclick="switchPage('transaksi')">Semua Riwayat</button>
        </div>
        ${(AppState.transactions || []).length === 0
          ? '<p class="muted">Belum ada transaksi masuk dari Kasir POS maupun Pesan Cepat.</p>'
          : `<div class="table-wrap"><table>
              <thead><tr><th>Waktu</th><th>Sumber</th><th>Pelanggan / Kasir</th><th>Total</th></tr></thead>
              <tbody>
                ${[...AppState.transactions].reverse().slice(0, 6).map(t => `
                  <tr>
                    <td class="small">${(t.date || t.timestamp || '').replace('T', ' ').slice(0, 16)}</td>
                    <td><span class="badge badge-ok">${t.source || 'POS'}</span></td>
                    <td>${t.customerName || t.cashierName || '-'}</td>
                    <td><strong>${formatRp(t.total)}</strong></td>
                  </tr>
                `).join('')}
              </tbody>
            </table></div>`
        }
      </div>
    </div>
  `;
}

/* ==================== 2. HPP & STOK BAHAN ==================== */
function renderHppStokPage() {
  const editItem = editingIngredientId
    ? AppState.ingredients.find(i => i.id === editingIngredientId)
    : null;

  return `
    <div class="two-col">
      <div class="card">
        <div class="card-header">
          <h3>${editItem ? 'Edit Bahan Baku' : 'Tambah Bahan Baku'}</h3>
          ${editItem ? '<button class="btn btn-light btn-sm" onclick="cancelEditIngredient()">Batal Edit</button>' : ''}
        </div>
        <form id="form-ingredient">
          <div class="form-group">
            <label>Nama Bahan Baku</label>
            <input type="text" id="ing-name" placeholder="Contoh: Susu UHT Full Cream" value="${editItem ? editItem.name : ''}" required />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Kategori</label>
              <select id="ing-cat">
                ${AppState.ingredientCategories.map(c => `<option value="${c}" ${editItem && editItem.category === c ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label>Satuan Pakai</label>
              <select id="ing-unit">
                ${AppState.units.map(u => `<option value="${u}" ${editItem && editItem.unit === u ? 'selected' : ''}>${u}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Harga Beli per Kemasan (Rp)</label>
              <input type="number" id="ing-buy-price" min="0" placeholder="19000" value="${editItem ? editItem.buyPrice : ''}" required />
            </div>
            <div class="form-group">
              <label>Isi Bersih per Kemasan</label>
              <input type="number" id="ing-buy-qty" min="1" step="any" placeholder="1000" value="${editItem ? editItem.buyQty : ''}" required />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Stok Saat Ini</label>
              <input type="number" id="ing-stock" min="0" step="any" placeholder="5000" value="${editItem ? editItem.stock : ''}" required />
            </div>
            <div class="form-group">
              <label>Batas Stok Minimum</label>
              <input type="number" id="ing-min-stock" min="0" step="any" placeholder="1000" value="${editItem ? editItem.minStock : '500'}" required />
            </div>
          </div>
          <button type="submit" class="btn btn-primary btn-block">${editItem ? 'Simpan Perubahan Bahan' : 'Simpan Bahan Baku'}</button>
        </form>

        <div style="margin-top:18px; padding-top:14px; border-top:1px solid var(--border-light);">
          <div class="form-row">
            <div class="form-group">
              <label>Tambah Kategori Bahan</label>
              <div style="display:flex; gap:6px;">
                <input type="text" id="new-ing-cat" placeholder="Kategori baru" />
                <button type="button" class="btn btn-light btn-sm" onclick="addIngredientCategory()">+</button>
              </div>
            </div>
            <div class="form-group">
              <label>Tambah Satuan</label>
              <div style="display:flex; gap:6px;">
                <input type="text" id="new-unit" placeholder="botol / pack" />
                <button type="button" class="btn btn-light btn-sm" onclick="addUnitOption()">+</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Daftar HPP & Stok Bahan Baku</h3>
          <span class="muted small">Klik tombol <strong>+Restok</strong> untuk menambah sesuai isi kemasan</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Bahan Baku</th>
                <th>Harga / Isi Kemasan</th>
                <th>Modal / Satuan</th>
                <th>Sisa Stok</th>
                <th>Restok & Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${(AppState.ingredients || []).map(ing => {
                const isLow = Number(ing.stock) <= Number(ing.minStock);
                return `
                  <tr>
                    <td>
                      <strong>${ing.name}</strong><br>
                      <span class="muted small">${ing.category}</span>
                    </td>
                    <td>
                      ${formatRp(ing.buyPrice)}<br>
                      <span class="muted small">Isi: <strong>${ing.buyQty} ${ing.unit}</strong></span>
                    </td>
                    <td><strong>${formatRp(ing.unitCost)}</strong> / ${ing.unit}</td>
                    <td>
                      <span class="badge ${isLow ? 'badge-warn' : 'badge-ok'}">${ing.stock} ${ing.unit}</span><br>
                      <span class="muted small">Min: ${ing.minStock} ${ing.unit}</span>
                    </td>
                    <td>
                      <div style="display:flex; flex-wrap:wrap; gap:5px;">
                        <button type="button" class="btn btn-primary btn-sm" title="Tambah +${ing.buyQty} ${ing.unit} sesuai isi bersih kemasan" onclick="restockIngredientByPack('${ing.id}')">+Restok (${ing.buyQty} ${ing.unit})</button>
                        <button type="button" class="btn btn-light btn-sm" onclick="startEditIngredient('${ing.id}')">Edit</button>
                        <button type="button" class="btn btn-danger btn-sm" onclick="deleteIngredient('${ing.id}')">Hapus</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

/* ==================== 3. MENU & RESEP ==================== */
function renderMenuProdukPage() {
  const editProd = editingProductId
    ? AppState.products.find(p => p.id === editingProductId)
    : null;

  const currentHpp = tempRecipe.reduce((sum, r) => {
    const ing = AppState.ingredients.find(i => i.id === r.ingredientId);
    return sum + (ing ? ing.unitCost * Number(r.qty || 0) : 0);
  }, 0);

  return `
    <div class="two-col">
      <div class="card">
        <div class="card-header">
          <h3>${editProd ? 'Edit Menu Produk' : 'Tambah Menu Produk'}</h3>
          ${editProd ? '<button class="btn btn-light btn-sm" onclick="cancelEditProduct()">Batal Edit</button>' : ''}
        </div>
        <form id="form-product">
          <div class="form-group">
            <label>Nama Menu</label>
            <input type="text" id="prod-name" placeholder="Es Kopi Susu Aren" value="${editProd ? editProd.name : ''}" required />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Kategori Menu</label>
              <select id="prod-cat">
                ${AppState.productCategories.map(c => `<option value="${c}" ${editProd && editProd.category === c ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label>Harga Jual (Rp)</label>
              <input type="number" id="prod-price" min="0" placeholder="20000" value="${editProd ? editProd.price : ''}" required />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Foto Menu (Untuk Pesan Cepat)</label>
              <input type="file" id="prod-photo" accept="image/*" />
            </div>
            <div class="form-group">
              <label>Tampil di Pesan Cepat Online?</label>
              <select id="prod-online">
                <option value="true" ${!editProd || editProd.availableOnline ? 'selected' : ''}>Ya, Tampilkan Online</option>
                <option value="false" ${editProd && !editProd.availableOnline ? 'selected' : ''}>Hanya di Kasir POS</option>
              </select>
            </div>
          </div>

          <div style="background:var(--sage-tint); padding:12px; border-radius:10px; margin-bottom:12px;">
            <label style="font-size:0.84rem; font-weight:700; display:block; margin-bottom:8px;">Komposisi Resep (Otomatis Potong Stok)</label>
            <div style="display:flex; gap:6px; margin-bottom:8px;">
              <select id="recipe-ing-select">
                ${AppState.ingredients.map(i => `<option value="${i.id}">${i.name} (${i.unit})</option>`).join('')}
              </select>
              <input type="number" id="recipe-ing-qty" min="0.01" step="any" placeholder="Takaran" style="max-width:110px;" />
              <button type="button" class="btn btn-light btn-sm" onclick="addRecipeRow()">+Bahan</button>
            </div>
            <div id="recipe-list">
              ${tempRecipe.length === 0
                ? '<p class="muted small">Belum ada bahan dipilih dalam resep ini.</p>'
                : tempRecipe.map((r, idx) => {
                    const ing = AppState.ingredients.find(i => i.id === r.ingredientId);
                    const cost = ing ? ing.unitCost * r.qty : 0;
                    return `<div style="display:flex; justify-content:space-between; align-items:center; padding:5px 0; border-bottom:1px solid var(--border-light); font-size:0.84rem;">
                      <span>${ing ? ing.name : 'Bahan'} — <strong>${r.qty} ${ing ? ing.unit : ''}</strong> (${formatRp(cost)})</span>
                      <button type="button" class="btn btn-danger btn-sm" onclick="removeRecipeRow(${idx})">x</button>
                    </div>`;
                  }).join('')
              }
            </div>
            <div style="margin-top:8px; font-size:0.88rem; font-weight:700; color:var(--forest-green);">
              Estimasi Total HPP: ${formatRp(currentHpp)}
            </div>
          </div>

          <button type="submit" class="btn btn-primary btn-block">${editProd ? 'Simpan Perubahan Menu' : 'Simpan Menu Produk'}</button>
        </form>

        <div style="margin-top:14px; padding-top:12px; border-top:1px solid var(--border-light);">
          <label class="small" style="font-weight:600;">Tambah Kategori Menu Baru</label>
          <div style="display:flex; gap:6px; margin-top:4px;">
            <input type="text" id="new-prod-cat" placeholder="Contoh: Seasonal" />
            <button type="button" class="btn btn-light btn-sm" onclick="addProductCategory()">Tambah</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Daftar Menu, HPP & Margin Keuntungan</h3>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Menu</th>
                <th>Harga Jual</th>
                <th>HPP Modal</th>
                <th>Profit / Margin</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${(AppState.products || []).map(p => {
                const hpp = calculateProductHPP(p);
                const profit = Number(p.price) - hpp;
                const margin = p.price > 0 ? Math.round((profit / p.price) * 100) : 0;
                return `
                  <tr>
                    <td>
                      <div style="display:flex; align-items:center; gap:10px;">
                        ${p.photoBase64 ? `<img src="${p.photoBase64}" class="prod-thumb" />` : ''}
                        <div>
                          <strong>${p.name}</strong><br>
                          <span class="muted small">${p.category} • ${p.availableOnline ? 'Online & POS' : 'POS Saja'}</span>
                        </div>
                      </div>
                    </td>
                    <td><strong>${formatRp(p.price)}</strong></td>
                    <td>${formatRp(hpp)}</td>
                    <td>
                      <span class="badge ${profit >= 0 ? 'badge-ok' : 'badge-warn'}">${formatRp(profit)} (${margin}%)</span>
                    </td>
                    <td>
                      <div style="display:flex; gap:5px;">
                        <button class="btn btn-light btn-sm" onclick="startEditProduct('${p.id}')">Edit</button>
                        <button class="btn btn-danger btn-sm" onclick="deleteProduct('${p.id}')">Hapus</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

/* ==================== 4. RIWAYAT TRANSAKSI ==================== */
function renderTransaksiPage() {
  const filtered = (AppState.transactions || []).filter(t => (t.date || t.timestamp || '').startsWith(selectedTxMonth));
  const totalOmzet = filtered.reduce((s, t) => s + Number(t.total || 0), 0);

  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h3>Laporan Transaksi Bulanan (${selectedTxMonth})</h3>
          <p class="muted small">Total ${filtered.length} transaksi • Pendapatan: <strong>${formatRp(totalOmzet)}</strong></p>
        </div>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <input type="month" id="filter-tx-month" value="${selectedTxMonth}" style="width:auto;" />
          <button class="btn btn-primary btn-sm" onclick="downloadTransactionsCSV()">Unduh Laporan CSV</button>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID / Waktu</th>
              <th>Sumber</th>
              <th>Pelanggan / Kasir</th>
              <th>Item Terjual</th>
              <th>Metode</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.length === 0
              ? '<tr><td colspan="6" class="muted" style="text-align:center;">Tidak ada transaksi pada bulan ini.</td></tr>'
              : [...filtered].reverse().map(t => `
                <tr>
                  <td class="small"><strong>${t.id}</strong><br>${(t.date || t.timestamp || '').replace('T', ' ').slice(0, 16)}</td>
                  <td><span class="badge badge-ok">${t.source || 'POS'}</span></td>
                  <td>${t.customerName || '-'}<br><span class="muted small">Kasir: ${t.cashierName || '-'}</span></td>
                  <td class="small">${(t.items || []).map(i => `${i.name} (${i.qty}x)`).join(', ')}</td>
                  <td>${t.paymentMethod || 'Tunai'}</td>
                  <td><strong>${formatRp(t.total)}</strong></td>
                </tr>
              `).join('')
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}

/* ==================== 5. PROMO & DISKON ==================== */
function renderPromoPage() {
  return `
    <div class="two-col">
      <div class="card">
        <div class="card-header"><h3>Buat Promo Baru</h3></div>
        <form id="form-promo">
          <div class="form-group">
            <label>Nama Promo</label>
            <input type="text" id="prm-name" placeholder="Contoh: Diskon Akhir Pekan" required />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Target Produk</label>
              <select id="prm-type">
                <option value="single">Produk Tertentu</option>
                <option value="all">Semua Menu</option>
              </select>
            </div>
            <div class="form-group">
              <label>Saluran Berlaku</label>
              <select id="prm-channel">
                <option value="all">POS Kasir & Pesan Cepat</option>
                <option value="offline">POS Kasir Saja</option>
                <option value="online">Pesan Cepat Online Saja</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label>Pilih Produk (Jika Target Produk Tertentu)</label>
            <select id="prm-product">
              ${(AppState.products || []).map(p => `<option value="${p.id}">${p.name}</option>`).join('')}
            </select>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Jenis Potongan</label>
              <select id="prm-disc-type">
                <option value="percent">Persentase (%)</option>
                <option value="nominal">Nominal (Rp)</option>
              </select>
            </div>
            <div class="form-group">
              <label>Nilai Diskon</label>
              <input type="number" id="prm-disc-val" min="1" placeholder="15" required />
            </div>
          </div>
          <button type="submit" class="btn btn-primary btn-block">Simpan & Aktifkan Promo</button>
        </form>
      </div>

      <div class="card">
        <div class="card-header"><h3>Daftar Promo Aktif</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Nama Promo</th><th>Target & Saluran</th><th>Diskon</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              ${(AppState.promos || []).map(prm => {
                const prodNames = prm.type === 'all'
                  ? 'Semua Menu'
                  : (prm.productIds || []).map(id => (AppState.products.find(p => p.id === id) || {}).name || 'Produk').join(', ');
                return `
                  <tr>
                    <td><strong>${prm.name}</strong></td>
                    <td class="small">${prodNames}<br><span class="muted">Saluran: ${prm.channel}</span></td>
                    <td><strong>${prm.discountType === 'percent' ? prm.discountValue + '%' : formatRp(prm.discountValue)}</strong></td>
                    <td><span class="badge ${prm.active ? 'badge-ok' : 'badge-warn'}">${prm.active ? 'Aktif' : 'Nonaktif'}</span></td>
                    <td>
                      <button class="btn btn-light btn-sm" onclick="togglePromo('${prm.id}')">${prm.active ? 'Matikan' : 'Aktifkan'}</button>
                      <button class="btn btn-danger btn-sm" onclick="deletePromo('${prm.id}')">Hapus</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

/* ==================== 6. KARYAWAN & ABSENSI ==================== */
function renderKaryawanPage() {
  const filteredAtt = (AppState.attendance || []).filter(a => (a.date || '').startsWith(selectedAttMonth));

  return `
    <div class="two-col">
      <div>
        <div class="card">
          <div class="card-header"><h3>Tambah Data Karyawan & PIN Kasir</h3></div>
          <form id="form-employee">
            <div class="form-row">
              <div class="form-group">
                <label>Nama Lengkap</label>
                <input type="text" id="emp-name" placeholder="Nama karyawan" required />
              </div>
              <div class="form-group">
                <label>Jabatan</label>
                <input type="text" id="emp-role" placeholder="Barista / Kasir" required />
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>Skema Gaji</label>
                <select id="emp-pay-type">
                  <option value="monthly">Bulanan</option>
                  <option value="daily">Harian</option>
                </select>
              </div>
              <div class="form-group">
                <label>Gaji Pokok (Rp)</label>
                <input type="number" id="emp-salary" min="0" placeholder="3000000" required />
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>Target Penjualan (Rp)</label>
                <input type="number" id="emp-target" min="0" placeholder="20000000" />
              </div>
              <div class="form-group">
                <label>PIN Login Kasir (4-6 Digit)</label>
                <input type="text" id="emp-pin" placeholder="1234" required />
              </div>
            </div>
            <div class="form-group">
              <label>Tunjangan / Fasilitas</label>
              <input type="text" id="emp-benefits" placeholder="Uang makan, BPJS, Bonus" />
            </div>
            <button type="submit" class="btn btn-primary btn-block">Simpan Data Karyawan</button>
          </form>
        </div>

        <div class="card">
          <div class="card-header"><h3>Daftar Karyawan</h3></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Nama & Jabatan</th><th>Gaji & Tunjangan</th><th>PIN Kasir</th><th>Aksi</th></tr></thead>
              <tbody>
                ${(AppState.employees || []).map(e => `
                  <tr>
                    <td><strong>${e.name}</strong><br><span class="muted small">${e.role}</span></td>
                    <td class="small">${formatRp(e.baseSalary)} (${e.payType === 'monthly' ? 'Bulanan' : 'Harian'})<br><span class="muted">${e.benefits || '-'}</span></td>
                    <td><code>${e.cashierPin}</code></td>
                    <td><button class="btn btn-danger btn-sm" onclick="deleteEmployee('${e.id}')">Hapus</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Rekap Absensi (${selectedAttMonth})</h3>
          <div style="display:flex; gap:6px; align-items:center;">
            <input type="month" id="filter-att-month" value="${selectedAttMonth}" style="width:auto;" />
            <button class="btn btn-primary btn-sm" onclick="downloadAttendanceCSV()">Unduh CSV</button>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Tanggal</th><th>Nama Kasir</th><th>Masuk</th><th>Status</th></tr></thead>
            <tbody>
              ${filteredAtt.length === 0
                ? '<tr><td colspan="4" class="muted" style="text-align:center;">Belum ada catatan absensi pada bulan ini.</td></tr>'
                : [...filteredAtt].reverse().map(a => `
                  <tr>
                    <td>${a.date}</td>
                    <td><strong>${a.employeeName}</strong></td>
                    <td>${a.clockIn || '-'}</td>
                    <td><span class="badge badge-ok">${a.status || 'Hadir'}</span></td>
                  </tr>
                `).join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

/* ==================== 7. PENGATURAN & SYNC ==================== */
function renderPengaturanPage() {
  const s = AppState.settings;
  return `
    <div class="two-col">
      <div class="card">
        <div class="card-header"><h3>Profil Kedai, Akun Admin & Cloud Sync</h3></div>
        <form id="form-settings">
          <div class="form-row">
            <div class="form-group">
              <label>Nama Kedai / Coffee Shop</label>
              <input type="text" id="set-shop-name" value="${s.shopName || ''}" required />
            </div>
            <div class="form-group">
              <label>Nomor WhatsApp Kedai (628...)</label>
              <input type="text" id="set-wa" value="${s.waNumber || ''}" />
            </div>
          </div>
          <div class="form-group">
            <label>Alamat Kedai</label>
            <input type="text" id="set-address" value="${s.address || ''}" />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Instagram / Media Sosial</label>
              <input type="text" id="set-social" value="${s.socialMedia || ''}" />
            </div>
            <div class="form-group">
              <label>Upload Logo Kedai</label>
              <input type="file" id="set-logo" accept="image/*" />
            </div>
          </div>
          <div class="form-group">
            <label>Upload Gambar QRIS Pembayaran</label>
            <input type="file" id="set-qris" accept="image/*" />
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
            <label>URL Web App Google Apps Script</label>
            <input type="url" id="set-script-url" placeholder="https://google.com" value="${s.appsScriptUrl || ''}" />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Sinkronisasi Otomatis</label>
              <select id="set-auto-sync">
                <option value="true" ${s.autoSync ? 'selected' : ''}>Aktif Otomatis</option>
                <option value="false" ${!s.autoSync ? 'selected' : ''}>Manual Saja</option>
              </select>
            </div>
            <div class="form-group">
              <label>Interval Sync (Detik)</label>
              <input type="number" id="set-sync-sec" min="10" value="${s.syncIntervalSec || 15}" />
            </div>
          </div>
          <button type="submit" class="btn btn-primary btn-block">Simpan Pengaturan & Sync Cloud</button>
        </form>
      </div>

      <div class="card">
        <div class="card-header"><h3>Panduan Integrasi POS & Pesan Cepat</h3></div>
        <div class="guide-box">
          <p><strong>Cara Menghubungkan Semua Aplikasi:</strong></p>
          <ol>
            <li>Buka Google Sheets Anda, masuk ke menu <strong>Extensions &rarr; Apps Script</strong>.</li>
            <li>Tempel kode <code>Code.gs</code> dan klik <strong>Deploy &rarr; New Deployment &rarr; Web App</strong> (akses: <em>Anyone</em>).</li>
            <li>Salin URL Web App <code>/exec</code> lalu tempelkan ke kolom <strong>URL Web App Google Apps Script</strong> di sebelah kiri dan klik <strong>Simpan Pengaturan</strong>.</li>
            <li>Gunakan URL Web App yang sama pada aplikasi <strong>Kasir POS</strong> dan <strong>Pesan Cepat Pelanggan</strong> agar menu, harga promo, QRIS, PIN kasir, dan pengurangan stok berjalan otomatis.</li>
          </ol>
        </div>
      </div>
    </div>
  `;
}
