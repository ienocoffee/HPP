const STORAGE_KEY = 'ieno_hpp_system_v3';

const defaultState = {
  lastUpdated: Date.now(),
  settings: {
    shopName: 'IENO COFFEE',
    address: 'Jl. Kopi Nusantara No. 12',
    waNumber: '6281234567890',
    socialMedia: '@ienocoffee',
    logoBase64: '',
    qrisBase64: '',
    adminUser: 'admin',
    adminPass: '123456',
    googleEmail: '',
    appsScriptUrl: '',
    autoSync: true,
    syncIntervalSec: 15
  },
  ingredientCategories: ['Biji Kopi', 'Susu & Dairy', 'Sirup & Bubuk', 'Kemasan (Cup/Lid)', 'Topping'],
  units: ['gram', 'ml', 'pcs', 'kg', 'liter'],
  ingredients: [
    { id: 'ing-1', name: 'Espresso House Blend', category: 'Biji Kopi', unit: 'gram', buyPrice: 220000, buyQty: 1000, unitCost: 220, stock: 2500, minStock: 500 },
    { id: 'ing-2', name: 'Susu UHT Full Cream', category: 'Susu & Dairy', unit: 'ml', buyPrice: 19000, buyQty: 1000, unitCost: 19, stock: 8000, minStock: 2000 },
    { id: 'ing-3', name: 'Gula Aren Cair', category: 'Sirup & Bubuk', unit: 'ml', buyPrice: 35000, buyQty: 1000, unitCost: 35, stock: 1200, minStock: 500 },
    { id: 'ing-4', name: 'Cup Injection 16oz + Lid', category: 'Kemasan (Cup/Lid)', unit: 'pcs', buyPrice: 95000, buyQty: 100, unitCost: 950, stock: 85, minStock: 100 }
  ],
  productCategories: ['Signature Coffee', 'Milk Based', 'Non-Coffee', 'Mocktail', 'Snack'],
  products: [
    {
      id: 'prod-1',
      name: 'Es Kopi Susu Aren 16oz',
      category: 'Signature Coffee',
      price: 20000,
      photoBase64: '',
      availableOnline: true,
      recipe: [
        { ingredientId: 'ing-1', qty: 18 },
        { ingredientId: 'ing-2', qty: 130 },
        { ingredientId: 'ing-3', qty: 25 },
        { ingredientId: 'ing-4', qty: 1 }
      ]
    }
  ],
  promos: [
    {
      id: 'prm-1',
      name: 'Promo Opening Kopsu Aren',
      type: 'single',
      channel: 'all',
      productIds: ['prod-1'],
      discountType: 'percent',
      discountValue: 15,
      active: true
    }
  ],
  employees: [
    {
      id: 'emp-1',
      name: 'Raka Pratama',
      role: 'Head Barista',
      payType: 'monthly',
      baseSalary: 3200000,
      benefits: 'Uang makan Rp20rb/hari, BPJS, Bonus Target',
      targetType: 'monthly',
      salesTarget: 25000000,
      cashierPin: '1122'
    }
  ],
  attendance: [
    { id: 'att-1', employeeId: 'emp-1', employeeName: 'Raka Pratama', date: new Date().toISOString().slice(0, 10), clockIn: '08:00', clockOut: '17:00', status: 'Hadir' }
  ],
  transactions: []
};

let AppState = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(defaultState),
      ...parsed,
      settings: { ...defaultState.settings, ...(parsed.settings || {}) }
    };
  } catch (e) {
    return structuredClone(defaultState);
  }
}

function saveState(triggerCloud = true) {
  AppState.lastUpdated = Date.now();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(AppState));
  if (triggerCloud && typeof pushToCloud === 'function' && AppState.settings.appsScriptUrl && AppState.settings.autoSync) {
    pushToCloud();
  }
}

function formatRp(num) {
  return 'Rp ' + Math.round(Number(num) || 0).toLocaleString('id-ID');
}

function calculateProductHPP(product) {
  if (!product || !Array.isArray(product.recipe)) return 0;
  return product.recipe.reduce((total, item) => {
    const ing = AppState.ingredients.find(i => i.id === item.ingredientId);
    if (!ing) return total;
    return total + (ing.unitCost * Number(item.qty || 0));
  }, 0);
}

function deductStockForTransaction(tx) {
  if (!tx || tx.stockDeducted || !Array.isArray(tx.items)) return;
  tx.items.forEach(item => {
    const prod = AppState.products.find(p => p.id === item.productId || p.name.toLowerCase() === (item.name || '').toLowerCase());
    if (prod && Array.isArray(prod.recipe)) {
      prod.recipe.forEach(r => {
        const ing = AppState.ingredients.find(i => i.id === r.ingredientId);
        if (ing) {
          ing.stock = Math.max(0, Number((ing.stock - (r.qty * Number(item.qty || 1))).toFixed(2)));
        }
      });
    }
  });
  tx.stockDeducted = true;
}

function compressImageFile(file, maxWidth = 360) {
  return new Promise((resolve) => {
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}
