let syncTimer = null;
let isPushing = false;
let lastPushTime = 0;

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

  const payload = {
    ...AppState,
    lastUpdated: Date.now(),
    products: productsWithHpp
  };

  // Jaga agar total JSON tidak melebihi batas 50.000 karakter per sel Google Sheets
  let jsonStr = JSON.stringify(payload);
  if (jsonStr.length > 48000) {
    payload.products = payload.products.map(p => ({ ...p, photoBase64: '' }));
  }

  return payload;
}

async function pushToCloud(manual = false) {
  const url = (AppState.settings.appsScriptUrl || '').trim();
  if (!url) {
    setSyncIndicator(false, 'Status: Lokal / Offline');
    if (manual) showToast('Isi URL Web App Apps Script di Pengaturan terlebih dahulu.');
    return false;
  }

  if (isPushing) return false;
  isPushing = true;
  setSyncIndicator(true, 'Status: Mengirim Data...');

  try {
    const payload = buildPayloadForCloud();
    const res = await fetch(url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'syncAll',
        data: payload
      })
    });

    const textRes = await res.text();
    let json = {};
    try {
      json = JSON.parse(textRes);
    } catch (e) {
      throw new Error('Respon Apps Script bukan JSON valid');
    }

    if (json.status === 'ok') {
      lastPushTime = Date.now();
      setSyncIndicator(true, 'Status: Cloud Tersambung');
      if (manual) showToast('Semua data terbaru berhasil terkirim ke Google Sheets!');
      return true;
    } else {
      throw new Error(json.message || 'Gagal menyimpan di Apps Script');
    }
  } catch (err) {
    console.error('Push Cloud Error:', err);
    setSyncIndicator(false, 'Status: Gagal Kirim ke Cloud');
    if (manual) showToast('Gagal mengirim data: ' + err.message);
    return false;
  } finally {
    isPushing = false;
  }
}

async function pullFromCloud(manual = false) {
  const url = (AppState.settings.appsScriptUrl || '').trim();
  if (!url) {
    setSyncIndicator(false, 'Status: Lokal / Offline');
    if (manual) showToast('URL Web App Apps Script belum diisi.');
    return false;
  }

  // Jangan tarik data saat sedang mengirim atau baru saja mengirim (< 4 detik)
  if (isPushing || (!manual && Date.now() - lastPushTime < 4000)) {
    return false;
  }

  // Jangan mengganggu saat pengguna sedang mengetik di form
  if (!manual && isUserTypingInForm()) {
    return false;
  }

  try {
    // Jika diklik manual, kirim dulu data terbaru dari HPP ke Cloud sebelum menarik transaksi baru
    if (manual) {
      await pushToCloud(false);
    }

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

      if ((manual || hasNewData || stockChanged) && !isUserTypingInForm()) {
        if (typeof renderCurrentPage === 'function') renderCurrentPage();
      }

      if (manual) showToast('Sinkronisasi 2 arah berhasil! Data HPP terkirim & transaksi terbaru ditarik.');
      return true;
    }
  } catch (err) {
    console.error('Pull Cloud Error:', err);
    setSyncIndicator(false, 'Status: Gagal Koneksi Cloud');
    if (manual) showToast('Gagal terhubung ke Google Sheets. Periksa URL Web App.');
  }
  return false;
}

function startAutoSyncLoop() {
  if (syncTimer) clearInterval(syncTimer);
  const sec = Math.max(10, Number(AppState.settings.syncIntervalSec || 15));
  syncTimer = setInterval(() => {
    if (AppState.settings.appsScriptUrl && AppState.settings.autoSync && !isUserTypingInForm() && !isPushing) {
      pullFromCloud(false);
    }
  }, sec * 1000);
}

startAutoSyncLoop();
