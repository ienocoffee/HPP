function getOrCreateSheet(ss, name) {
  if (!ss) {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  }
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

function doGet(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'getAll';

  if (action === 'getAll') {
    var storeSheet = getOrCreateSheet(ss, 'CloudStore');
    var rawJson = storeSheet.getRange('A1').getValue();
    var data = rawJson ? JSON.parse(rawJson) : {
      settings: {},
      ingredients: [],
      products: [],
      promos: [],
      employees: [],
      attendance: [],
      transactions: []
    };

    var txSheet = getOrCreateSheet(ss, 'Transaksi_Masuk');
    var txRows = txSheet.getDataRange().getValues();
    var incomingTx = [];
    for (var i = 1; i < txRows.length; i++) {
      if (txRows[i][1]) {
        try { incomingTx.push(JSON.parse(txRows[i][1])); } catch (err) {}
      }
    }

    var mapTx = {};
    (data.transactions || []).forEach(function(t) { mapTx[t.id] = t; });
    incomingTx.forEach(function(t) { mapTx[t.id] = t; });
    data.transactions = Object.keys(mapTx).map(function(k) { return mapTx[k]; });

    var attSheet = getOrCreateSheet(ss, 'Absensi_Kasir');
    var attRows = attSheet.getDataRange().getValues();
    var mapAtt = {};
    (data.attendance || []).forEach(function(a) { mapAtt[a.id] = a; });
    for (var j = 1; j < attRows.length; j++) {
      if (attRows[j][1]) {
        try {
          var parsedAtt = JSON.parse(attRows[j][1]);
          mapAtt[parsedAtt.id] = parsedAtt;
        } catch (err) {}
      }
    }
    data.attendance = Object.keys(mapAtt).map(function(k) { return mapAtt[k]; });

    var procSheet = getOrCreateSheet(ss, 'Pesanan_Diproses');
    var procRows = procSheet.getDataRange().getValues();
    var processedIds = [];
    for (var p = 1; p < procRows.length; p++) {
      if (procRows[p][0]) {
        processedIds.push(String(procRows[p][0]).trim());
      }
    }
    data.processedOnlineIds = processedIds;

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', data: data }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  return ContentService
    .createTextOutput(JSON.stringify({ status: 'error', message: 'Unknown action' }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var body = JSON.parse(e.postData.contents);
  var action = body.action;

  if (action === 'syncAll') {
    var storeSheet = getOrCreateSheet(ss, 'CloudStore');
    storeSheet.getRange('A1').setValue(JSON.stringify(body.data));
    storeSheet.getRange('B1').setValue(new Date().toISOString());
    writeReadableTables(ss, body.data);

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', message: 'CloudStore updated' }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (action === 'addTransaction') {
    var txSheet = getOrCreateSheet(ss, 'Transaksi_Masuk');
    if (txSheet.getLastRow() === 0) {
      txSheet.appendRow(['ID_Transaksi', 'JSON_Data', 'Waktu_Server']);
    }
    var tx = body.transaction;
    var existingRows = txSheet.getDataRange().getValues();
    var alreadyExists = false;
    for (var i = 1; i < existingRows.length; i++) {
      if (String(existingRows[i][0]) === String(tx.id)) {
        alreadyExists = true;
        break;
      }
    }
    if (!alreadyExists) {
      txSheet.appendRow([tx.id, JSON.stringify(tx), new Date().toISOString()]);
    }

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', message: 'Transaction recorded' }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (action === 'markProcessed') {
    var procSheet = getOrCreateSheet(ss, 'Pesanan_Diproses');
    if (procSheet.getLastRow() === 0) {
      procSheet.appendRow(['ID_Pesanan', 'Waktu_Diproses']);
    }
    var orderId = String(body.orderId || '').trim();
    if (orderId) {
      procSheet.appendRow([orderId, new Date().toISOString()]);
    }

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', message: 'Order marked as processed' }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (action === 'addAttendance') {
    var attSheet = getOrCreateSheet(ss, 'Absensi_Kasir');
    if (attSheet.getLastRow() === 0) {
      attSheet.appendRow(['ID_Absensi', 'JSON_Data', 'Waktu_Server']);
    }
    var att = body.attendance;
    attSheet.appendRow([att.id, JSON.stringify(att), new Date().toISOString()]);

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', message: 'Attendance recorded' }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  return ContentService
    .createTextOutput(JSON.stringify({ status: 'error', message: 'Invalid POST action' }))
    .setMimeType(ContentService.MimeType.JSON);
}

function writeReadableTables(ss, data) {
  var stokSheet = getOrCreateSheet(ss, 'Stok_HPP');
  stokSheet.clear();
  stokSheet.appendRow(['ID', 'Nama Bahan', 'Kategori', 'Satuan', 'Harga Beli', 'Isi', 'HPP/Satuan', 'Sisa Stok', 'Batas Min']);
  (data.ingredients || []).forEach(function(i) {
    stokSheet.appendRow([i.id, i.name, i.category, i.unit, i.buyPrice, i.buyQty, i.unitCost, i.stock, i.minStock]);
  });

  var menuSheet = getOrCreateSheet(ss, 'Menu_Produk');
  menuSheet.clear();
  menuSheet.appendRow(['ID', 'Nama Produk', 'Kategori', 'HPP Modal', 'Harga Jual', 'Tampil Online']);
  (data.products || []).forEach(function(p) {
    menuSheet.appendRow([p.id, p.name, p.category, p.hpp, p.price, p.availableOnline ? 'Ya' : 'Tidak']);
  });
}

function arsipDanBersihkanRiwayatBulanan() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var now = new Date();
  var lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  var periodeLabel = Utilities.formatDate(lastMonthDate, 'Asia/Jakarta', 'yyyy_MM');

  var storeSheet = getOrCreateSheet(ss, 'CloudStore');
  var rawJson = storeSheet.getRange('A1').getValue();
  var data = rawJson ? JSON.parse(rawJson) : { transactions: [], attendance: [] };

  // 1. Arsipkan Transaksi Bulanan ke tab Arsip_Bulanan_YYYY_MM
  var txSheet = getOrCreateSheet(ss, 'Transaksi_Masuk');
  var txRows = txSheet.getDataRange().getValues();
  var mapTx = {};
  (data.transactions || []).forEach(function(t) { if (t && t.id) mapTx[t.id] = t; });
  for (var i = 1; i < txRows.length; i++) {
    if (txRows[i][1]) {
      try {
        var parsedTx = JSON.parse(txRows[i][1]);
        if (parsedTx && parsedTx.id) mapTx[parsedTx.id] = parsedTx;
      } catch (err) {}
    }
  }
  var allTx = Object.keys(mapTx).map(function(k) { return mapTx[k]; });

  var archiveSheet = getOrCreateSheet(ss, 'Arsip_Bulanan_' + periodeLabel);
  archiveSheet.clear();
  archiveSheet.appendRow(['No_Struk', 'Waktu', 'Sumber', 'Kasir', 'Pelanggan', 'No_WA', 'Item_Pesanan', 'Subtotal', 'Diskon', 'HPP_Modal', 'Total_Bayar', 'Laba_Kotor']);

  var totalOmzet = 0;
  var totalHpp = 0;
  allTx.forEach(function(t) {
    var itemsText = (t.items || []).map(function(it) { return it.name + ' (' + it.qty + 'x)'; }).join('; ');
    var sub = Number(t.subtotal || t.total || 0);
    var disc = Number(t.discount || 0);
    var hpp = Number(t.totalHpp || 0);
    var tot = Number(t.total || 0);
    var laba = tot - hpp;
    totalOmzet += tot;
    totalHpp += hpp;

    archiveSheet.appendRow([
      t.id || '-',
      t.date || '-',
      t.channel || 'Kasir POS',
      t.cashier || '-',
      t.customerName || 'Umum',
      t.waNumber || '-',
      itemsText,
      sub,
      disc,
      hpp,
      tot,
      laba
    ]);
  });
  archiveSheet.appendRow(['', '', '', '', '', '', 'TOTAL BULANAN', '', '', totalHpp, totalOmzet, totalOmzet - totalHpp]);

  // 2. Arsipkan Absensi Karyawan Bulanan ke tab Arsip_Absensi_YYYY_MM
  var attSheet = getOrCreateSheet(ss, 'Absensi_Kasir');
  var attRows = attSheet.getDataRange().getValues();
  var mapAtt = {};
  (data.attendance || []).forEach(function(a) { if (a && a.id) mapAtt[a.id] = a; });
  for (var j = 1; j < attRows.length; j++) {
    if (attRows[j][1]) {
      try {
        var parsedAtt = JSON.parse(attRows[j][1]);
        if (parsedAtt && parsedAtt.id) mapAtt[parsedAtt.id] = parsedAtt;
      } catch (err) {}
    }
  }
  var allAtt = Object.keys(mapAtt).map(function(k) { return mapAtt[k]; });

  var archiveAttSheet = getOrCreateSheet(ss, 'Arsip_Absensi_' + periodeLabel);
  archiveAttSheet.clear();
  archiveAttSheet.appendRow(['Tanggal', 'ID_Karyawan', 'Nama_Karyawan', 'Jam_Masuk', 'Jam_Keluar', 'Status']);
  allAtt.forEach(function(a) {
    archiveAttSheet.appendRow([
      a.date || '-',
      a.employeeId || '-',
      a.employeeName || '-',
      a.clockIn || '-',
      a.clockOut || '-',
      a.status || 'Hadir'
    ]);
  });

  // 3. Bersihkan riwayat aktif agar siap untuk bulan baru
  txSheet.clear();
  txSheet.appendRow(['ID_Transaksi', 'JSON_Data', 'Waktu_Server']);

  attSheet.clear();
  attSheet.appendRow(['ID_Absensi', 'JSON_Data', 'Waktu_Server']);

  var procSheet = getOrCreateSheet(ss, 'Pesanan_Diproses');
  procSheet.clear();
  procSheet.appendRow(['ID_Pesanan', 'Waktu_Diproses']);

  data.transactions = [];
  data.attendance = [];
  storeSheet.getRange('A1').setValue(JSON.stringify(data));
  storeSheet.getRange('B1').setValue(new Date().toISOString());

  Logger.log('Arsip bulanan ' + periodeLabel + ' selesai dan riwayat aktif telah dibersihkan.');
}

function aktifkanJadwalBulananKasir() {
  var triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function(t) {
    if (t.getHandlerFunction() === 'arsipDanBersihkanRiwayatBulanan') {
      ScriptApp.deleteTrigger(t);
    }
  });

  ScriptApp.newTrigger('arsipDanBersihkanRiwayatBulanan')
    .timeBased()
    .onMonthDay(1)
    .atHour(0)
    .create();

  Logger.log('Jadwal otomatis arsip & pembersihan bulanan Kasir/HPP aktif setiap tanggal 1.');
}
