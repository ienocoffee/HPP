let syncTimer = null;

function isUserTypingInForm() {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
}

function setSyncIndicator(online, text) {
  const badge = document.getElementById('sync-badge');
  const lastText = document.getElementById('last-sync-text');
  if (badge) {
    badge.className = 'sync-status ' + (online ? 'online' : 'offline');
    badge.textContent = text || (online ? 'Status: Cloud Tersambung' : 'Status: Lokal / Offline');
  }
  if (lastText && online) {
    lastText.textContent = 'Sinkron terakhir: ' + new Date().toLocaleTimeString('id-ID');
  }
}

function buildPayloadForCloud() {
  const productsWithHpp = (AppState.products || []).map(p => ({
    ...p,
    hpp: Math.round(calculateProductHPP(p))
  }));

  return {
    ...AppState,
    products: productsWithHpp
  };
}

async function pushToCloud(manual = false) {
  const url = (AppState.settings.appsScriptUrl || '').trim();
  if (!url) {
    setSyncIndicator(false, 'Status: Lokal / Offline');
    if (manual) showToast('Isi URL Web App Apps Script di Pengaturan terlebih dahulu.');
    return false;
  }

  try {
    const res = await fetch(url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'syncAll',
        data: buildPayloadForCloud()
      })
    });
    const json = await res.json();
    if (json.status === 'ok') {
      setSyncIndicator(true, 'Status: Cloud Tersambung');
      if (manual) showToast('Data berhasil dikirim ke Google Sheets.');
      return true;
    }
  } catch (err) {
    setSyncIndicator(false, 'Status: Gagal Koneksi Cloud');
    if (manual) showToast('Gagal terhubung ke Google Sheets.');
  }
  return false;
}

async function pullFromCloud(manual = false) {
  const url = (AppState.settings.appsScriptUrl || '').trim();
  if (!url) {
    setSyncIndicator(false, 'Status: Lokal / Offline');
    return false;
  }

  // Jangan mengganggu jika pengguna sedang mengetik di kolom input (kecuali klik Sync manual)
  if (!manual && isUserTypingInForm()) {
    return false;
  }

  try {
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(`${url}${sep}action=getAll&t=${Date.now()}`, {
      method: 'GET',
      redirect: 'follow'
    });
    const json = await res.json();
    if (json.status === 'ok' && json.data) {
      const cloud = json.data;
      let stockChanged = false;
      let hasNewData = false;

      // Gabungkan transaksi dari Kasir POS & Pesan Cepat lalu potong stok bahan otomatis
      const mapTx = {};
      (AppState.transactions || []).forEach(t => { if (t && t.id) mapTx[t.id] = t; });
      (cloud.transactions || []).forEach(t => {
        if (t && t.id) {
          if (!mapTx[t.id]) {
            mapTx[t.id] = t;
            hasNewData = true;
          }
          if (!mapTx[t.id].stockDeducted) {
            deductStockForTransaction(mapTx[t.id]);
            stockChanged = true;
          }
        }
      });
      AppState.transactions = Object.values(mapTx);

      // Gabungkan absensi kasir dari POS
      const mapAtt = {};
      (AppState.attendance || []).forEach(a => { if (a && a.id) mapAtt[a.id] = a; });
      (cloud.attendance || []).forEach(a => {
        if (a && a.id) {
          if (!mapAtt[a.id]) hasNewData = true;
          mapAtt[a.id] = a;
        }
      });
      AppState.attendance = Object.values(mapAtt);

      saveState(false);
      if (stockChanged) {
        await pushToCloud(false);
      }

      setSyncIndicator(true, 'Status: Cloud Tersambung');

      // Render ulang halaman hanya jika diklik manual atau ada data masuk baru & user tidak sedang mengetik
      if ((manual || hasNewData || stockChanged) && !isUserTypingInForm()) {
        if (typeof renderCurrentPage === 'function') renderCurrentPage();
      }

      if (manual) showToast('Sinkronisasi data selesai.');
      return true;
    }
  } catch (err) {
    setSyncIndicator(false, 'Status: Gagal Koneksi Cloud');
    if (manual) showToast('Gagal menarik data dari Google Sheets.');
  }
  return false;
}

function startAutoSyncLoop() {
  if (syncTimer) clearInterval(syncTimer);
  const sec = Math.max(10, Number(AppState.settings.syncIntervalSec || 15));
  syncTimer = setInterval(() => {
    if (AppState.settings.appsScriptUrl && AppState.settings.autoSync && !isUserTypingInForm()) {
      pullFromCloud(false);
    }
  }, sec * 1000);
}

startAutoSyncLoop();
