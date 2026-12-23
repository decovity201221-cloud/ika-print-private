import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  PRICE_CATALOG,
  CATALOG_MIGRATION_VERSION,
  migrateCatalogItems,
} from './src/data/priceCatalog.ts';
import { CatalogItem, Invoice } from './src/types/invoice.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = parseInt(process.env.PORT || '3000', 10);
const DATA_DIR = path.resolve(__dirname, 'data');
const CATALOG_FILE = path.join(DATA_DIR, 'catalog.json');
const CATALOG_META_FILE = path.join(DATA_DIR, 'catalog_meta.json');
const INVOICES_FILE = path.join(DATA_DIR, 'invoices.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

let catalogVersion = Date.now();
let lastCatalogUpdate = new Date().toISOString();

function loadCatalogMigrationVersion(): number {
  try {
    if (fs.existsSync(CATALOG_META_FILE)) {
      const raw = fs.readFileSync(CATALOG_META_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.migrationVersion === 'number') {
        return parsed.migrationVersion;
      }
    }
  } catch (err) {
    console.error('Error reading catalog meta file:', err);
  }
  return 0;
}

function saveCatalogMigrationVersion(version: number): void {
  try {
    fs.writeFileSync(
      CATALOG_META_FILE,
      JSON.stringify({ migrationVersion: version, updatedAt: new Date().toISOString() }, null, 2),
      'utf-8'
    );
  } catch (err) {
    console.error('Error saving catalog meta file:', err);
  }
}

// Load initial catalog
function loadCatalog(): CatalogItem[] {
  try {
    if (fs.existsSync(CATALOG_FILE)) {
      const raw = fs.readFileSync(CATALOG_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const savedMigrationVer = loadCatalogMigrationVersion();
        const { items, migrated } = migrateCatalogItems(parsed, savedMigrationVer);
        if (migrated) {
          saveCatalog(items);
          saveCatalogMigrationVersion(CATALOG_MIGRATION_VERSION);
          return items;
        }
        return items;
      }
    }
  } catch (err) {
    console.error('Error reading catalog file, using defaults:', err);
  }
  saveCatalog(PRICE_CATALOG);
  saveCatalogMigrationVersion(CATALOG_MIGRATION_VERSION);
  return PRICE_CATALOG;
}

function saveCatalog(items: CatalogItem[]): void {
  try {
    fs.writeFileSync(CATALOG_FILE, JSON.stringify(items, null, 2), 'utf-8');
    catalogVersion = Date.now();
    lastCatalogUpdate = new Date().toISOString();
  } catch (err) {
    console.error('Error saving catalog to disk:', err);
  }
}

// Load initial invoices
function loadInvoices(): Invoice[] {
  try {
    if (fs.existsSync(INVOICES_FILE)) {
      const raw = fs.readFileSync(INVOICES_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.error('Error reading invoices file:', err);
  }
  return [];
}

function saveInvoices(invoices: Invoice[]): void {
  try {
    fs.writeFileSync(INVOICES_FILE, JSON.stringify(invoices, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving invoices to disk:', err);
  }
}

let memoryCatalog: CatalogItem[] = loadCatalog();
let memoryInvoices: Invoice[] = loadInvoices();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Enable CORS headers
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.sendStatus(200);
      return;
    }
    next();
  });

  // ==========================================
  // CATALOG API ENDPOINTS (SYNCS ACROSS ALL IPs)
  // ==========================================
  app.get('/api/catalog/version', (req, res) => {
    res.json({
      success: true,
      version: catalogVersion,
      count: memoryCatalog.length,
      lastUpdated: lastCatalogUpdate,
    });
  });

  app.get('/api/catalog', (req, res) => {
    const { category, search } = req.query;
    let list = [...memoryCatalog];
    if (category && category !== 'ALL') {
      list = list.filter((i) => i.category === category);
    }
    if (typeof search === 'string' && search.trim()) {
      const s = search.toLowerCase().trim();
      list = list.filter(
        (i) =>
          i.name.toLowerCase().includes(s) ||
          (i.description && i.description.toLowerCase().includes(s)) ||
          (i.printMode && i.printMode.toLowerCase().includes(s))
      );
    }
    res.json({
      success: true,
      version: catalogVersion,
      lastUpdated: lastCatalogUpdate,
      data: list,
    });
  });

  app.post('/api/catalog', (req, res) => {
    const item = req.body as Partial<CatalogItem>;
    if (!item.name || !item.basePrice) {
      res.status(400).json({ success: false, error: 'Nama dan harga dasar wajib diisi' });
      return;
    }
    const newItem: CatalogItem = {
      id: item.id || `mat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      category: item.category || 'Lain-Lain',
      name: item.name,
      printMode: item.printMode || '',
      defaultUnit: item.defaultUnit || 'pcs',
      basePrice: item.basePrice,
      tiers: item.tiers,
      customTiers: item.customTiers,
      minOrderQty: item.minOrderQty,
      description: item.description || '',
      fixedRollWidthCm: item.fixedRollWidthCm,
    };
    memoryCatalog = [newItem, ...memoryCatalog.filter((c) => c.id !== newItem.id)];
    saveCatalog(memoryCatalog);
    res.json({
      success: true,
      version: catalogVersion,
      data: newItem,
      message: `Bahan ${newItem.name} berhasil ditambahkan dan disinkronkan ke seluruh IP.`,
    });
  });

  app.put('/api/catalog/:id', (req, res) => {
    const id = req.params.id;
    const updates = req.body as Partial<Omit<CatalogItem, 'tiers' | 'customTiers'>> & {
      tiers?: CatalogItem['tiers'] | null;
      customTiers?: CatalogItem['customTiers'] | null;
    };
    let found = false;
    memoryCatalog = memoryCatalog.map((item) => {
      if (item.id === id) {
        found = true;
        const next: CatalogItem = {
          ...item,
          ...updates,
          tiers: updates.tiers === null ? undefined : (updates.tiers ?? item.tiers),
          customTiers:
            updates.customTiers === null
              ? undefined
              : (updates.customTiers ?? item.customTiers),
        };
        if (updates.tiers === null) delete next.tiers;
        if (updates.customTiers === null) delete next.customTiers;
        return next;
      }
      return item;
    });
    if (!found) {
      res.status(404).json({ success: false, error: 'Bahan tidak ditemukan' });
      return;
    }
    saveCatalog(memoryCatalog);
    const updated = memoryCatalog.find((c) => c.id === id);
    res.json({
      success: true,
      version: catalogVersion,
      data: updated,
      message: `Bahan ${updated?.name} berhasil diperbarui dan disinkronkan ke seluruh IP.`,
    });
  });

  app.delete('/api/catalog/:id', (req, res) => {
    const id = req.params.id;
    const prevLen = memoryCatalog.length;
    memoryCatalog = memoryCatalog.filter((c) => c.id !== id);
    if (memoryCatalog.length === prevLen) {
      res.status(404).json({ success: false, error: 'Bahan tidak ditemukan' });
      return;
    }
    saveCatalog(memoryCatalog);
    res.json({
      success: true,
      version: catalogVersion,
      message: 'Bahan berhasil dihapus dan disinkronkan ke seluruh IP.',
    });
  });

  app.post('/api/catalog/reset', (req, res) => {
    memoryCatalog = [...PRICE_CATALOG];
    saveCatalog(memoryCatalog);
    saveCatalogMigrationVersion(CATALOG_MIGRATION_VERSION);
    res.json({
      success: true,
      version: catalogVersion,
      data: memoryCatalog,
      message: 'Daftar bahan dan harga berhasil direset ke standar PDF untuk seluruh IP.',
    });
  });

  // ==========================================
  // INVOICES API ENDPOINTS
  // ==========================================
  app.get('/api/invoices', (req, res) => {
    const { search, status } = req.query;
    let list = [...memoryInvoices];
    if (status && status !== 'ALL') {
      list = list.filter((i) => i.status === status);
    }
    if (typeof search === 'string' && search.trim()) {
      const s = search.toLowerCase().trim();
      list = list.filter(
        (i) =>
          i.invoiceNumber.toLowerCase().includes(s) ||
          (i.items && i.items.some((it) => it.name.toLowerCase().includes(s))) ||
          (i.customerName && i.customerName.toLowerCase().includes(s))
      );
    }
    res.json({ success: true, data: list });
  });

  app.get('/api/invoices/stats', (req, res) => {
    const totalRevenue = memoryInvoices.reduce((acc, inv) => acc + (inv.grandTotal || 0), 0);
    const totalPaid = memoryInvoices.reduce((acc, inv) => acc + (inv.paidAmount || 0), 0);
    const totalUnpaid = memoryInvoices.reduce((acc, inv) => acc + (inv.remainingAmount || 0), 0);
    res.json({
      success: true,
      stats: {
        totalInvoices: memoryInvoices.length,
        totalRevenue,
        totalPaid,
        totalUnpaid,
        countLunas: memoryInvoices.filter((i) => i.status === 'LUNAS').length,
        countBelumLunas: memoryInvoices.filter((i) => i.status === 'BELUM_LUNAS' || i.status === 'BELUM_DIBAYAR').length,
        countDP: memoryInvoices.filter((i) => i.status === 'DP').length,
        countDibatalkan: 0,
      },
    });
  });

  app.get('/api/invoices/:id', (req, res) => {
    const inv = memoryInvoices.find((i) => i.id === req.params.id || i.invoiceNumber === req.params.id);
    if (!inv) {
      res.status(404).json({ success: false, error: 'Faktur tidak ditemukan' });
      return;
    }
    res.json({ success: true, data: inv });
  });

  app.post('/api/invoices', (req, res) => {
    const inv = req.body as Invoice;
    memoryInvoices = [inv, ...memoryInvoices.filter((i) => i.id !== inv.id)];
    saveInvoices(memoryInvoices);
    res.json({ success: true, data: inv });
  });

  app.put('/api/invoices/:id', (req, res) => {
    const id = req.params.id;
    const updates = req.body as Partial<Invoice>;
    let found = false;
    memoryInvoices = memoryInvoices.map((inv) => {
      if (inv.id === id) {
        found = true;
        return { ...inv, ...updates };
      }
      return inv;
    });
    if (!found) {
      res.status(404).json({ success: false, error: 'Faktur tidak ditemukan' });
      return;
    }
    saveInvoices(memoryInvoices);
    const updated = memoryInvoices.find((i) => i.id === id);
    res.json({ success: true, data: updated });
  });

  app.delete('/api/invoices/:id', (req, res) => {
    const id = req.params.id;
    memoryInvoices = memoryInvoices.filter((i) => i.id !== id);
    saveInvoices(memoryInvoices);
    res.json({ success: true, message: 'Faktur berhasil dihapus' });
  });

  app.post('/api/invoices/delete-multiple', (req, res) => {
    const { ids } = req.body;
    if (Array.isArray(ids)) {
      memoryInvoices = memoryInvoices.filter((i) => !ids.includes(i.id));
      saveInvoices(memoryInvoices);
    }
    res.json({ success: true, message: 'Faktur terpilih berhasil dihapus' });
  });

  app.post('/api/invoices/delete-all', (req, res) => {
    memoryInvoices = [];
    saveInvoices(memoryInvoices);
    res.json({ success: true, message: 'Semua riwayat faktur berhasil dihapus' });
  });

  // ==========================================
  // VITE DEV MIDDLEWARES OR STATIC ASSETS
  // ==========================================
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Ika Print Server] Berjalan pada port ${PORT} (http://0.0.0.0:${PORT})`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
