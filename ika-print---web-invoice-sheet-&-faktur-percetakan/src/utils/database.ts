import { Invoice, InvoiceStats, CatalogItem } from '../types/invoice';
import {
  PRICE_CATALOG,
  CATALOG_MIGRATION_VERSION,
  migrateCatalogItems,
} from '../data/priceCatalog';

const LOCAL_STORAGE_KEY = 'ikaprint_invoices_cache_v2';
const LOCAL_CATALOG_KEY = 'ikaprint_catalog_pdf_complete_v2';
const LOCAL_VERSION_KEY = 'ikaprint_catalog_version_v2';
const LOCAL_MIGRATION_KEY = 'ikaprint_catalog_migration_version';

// BroadcastChannel for instant local inter-tab synchronization
let broadcastChannel: BroadcastChannel | null = null;
try {
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    broadcastChannel = new BroadcastChannel('ikaprint_catalog_sync_channel');
  }
} catch (e) {
  // ignore
}

// In-memory catalog version tracker
let currentLocalVersion = 0;
try {
  const v = localStorage.getItem(LOCAL_VERSION_KEY);
  if (v) currentLocalVersion = parseInt(v, 10);
} catch (e) {
  // ignore
}

// Save invoices cache to browser local storage
function saveToLocalCache(invoices: Invoice[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(invoices));
  } catch (e) {
    console.warn('Failed to save invoices to local storage cache:', e);
  }
}

// Load invoices cache from browser local storage
function loadFromLocalCache(): Invoice[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.warn('Failed to load invoices from local storage cache:', e);
    return [];
  }
}

export async function fetchInvoices(params?: {
  search?: string;
  status?: string;
}): Promise<Invoice[]> {
  const query = new URLSearchParams();
  if (params?.search) query.set('search', params.search);
  if (params?.status && params.status !== 'ALL') query.set('status', params.status);

  try {
    const res = await fetch(`/api/invoices?${query.toString()}`);
    if (res.ok) {
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        saveToLocalCache(json.data);
        return json.data;
      }
    }
  } catch (err) {
    // API not mounted or offline, fallback to local cache
  }

  let list = loadFromLocalCache();
  if (params?.status && params.status !== 'ALL') {
    list = list.filter((i) => i.status === params.status);
  }
  if (params?.search) {
    const s = params.search.toLowerCase();
    list = list.filter(
      (i) =>
        i.invoiceNumber.toLowerCase().includes(s) ||
        (i.items && i.items.some((it) => it.name.toLowerCase().includes(s))) ||
        (i.customerName && i.customerName.toLowerCase().includes(s))
    );
  }
  return list;
}

export async function getInvoiceById(id: string): Promise<Invoice | null> {
  try {
    const res = await fetch(`/api/invoices/${encodeURIComponent(id)}`);
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        return json.data;
      }
    }
  } catch (err) {
    // fallback
  }
  const list = loadFromLocalCache();
  return list.find((i) => i.id === id || i.invoiceNumber === id) || null;
}

export async function saveInvoice(invoice: Partial<Invoice>): Promise<Invoice> {
  const now = new Date();
  const yyyymm = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const finalInvoice: Invoice = {
    id: invoice.id || `inv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    invoiceNumber: invoice.invoiceNumber || `INV/${yyyymm}/${Math.floor(100 + Math.random() * 900)}`,
    date: invoice.date || now.toISOString().split('T')[0],
    dueDate: invoice.dueDate,
    customerName: invoice.customerName,
    customerPhone: invoice.customerPhone,
    customerCompany: invoice.customerCompany,
    customerAddress: invoice.customerAddress,
    status: invoice.status || 'LUNAS',
    paymentMethod: invoice.paymentMethod || 'TUNAI',
    cashierName: invoice.cashierName,
    items: invoice.items || [],
    subtotal: invoice.subtotal || 0,
    discountTotal: invoice.discountTotal || 0,
    taxPercent: invoice.taxPercent || 0,
    taxAmount: invoice.taxAmount || 0,
    grandTotal: invoice.grandTotal || 0,
    paidAmount: invoice.paidAmount || 0,
    remainingAmount: invoice.remainingAmount || 0,
    notes: invoice.notes || '',
    terms: invoice.terms || 'Barang yang sudah dicetak tidak dapat dibatalkan.',
    createdAt: invoice.createdAt || now.toISOString(),
    updatedAt: now.toISOString(),
  };

  try {
    const res = await fetch('/api/invoices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(finalInvoice),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        const list = loadFromLocalCache();
        const nextList = [json.data, ...list.filter((i) => i.id !== json.data.id)];
        saveToLocalCache(nextList);
        return json.data;
      }
    }
  } catch (err) {
    // fallback
  }

  const list = loadFromLocalCache();
  const nextList = [finalInvoice, ...list.filter((i) => i.id !== finalInvoice.id)];
  saveToLocalCache(nextList);
  return finalInvoice;
}

export async function updateInvoice(
  id: string,
  updates: Partial<Invoice>
): Promise<Invoice> {
  const now = new Date().toISOString();
  try {
    const res = await fetch(`/api/invoices/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...updates, updatedAt: now }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        const list = loadFromLocalCache();
        const nextList = list.map((i) => (i.id === id ? json.data : i));
        saveToLocalCache(nextList);
        return json.data;
      }
    }
  } catch (err) {
    // fallback
  }

  const list = loadFromLocalCache();
  let updatedItem: Invoice | null = null;
  const nextList = list.map((i) => {
    if (i.id === id) {
      updatedItem = { ...i, ...updates, updatedAt: now };
      return updatedItem;
    }
    return i;
  });
  saveToLocalCache(nextList);
  if (!updatedItem) throw new Error('Faktur tidak ditemukan untuk diperbarui');
  return updatedItem;
}

export async function deleteInvoice(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/invoices/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const list = loadFromLocalCache();
      saveToLocalCache(list.filter((i) => i.id !== id));
      return true;
    }
  } catch (err) {
    // fallback
  }

  const list = loadFromLocalCache();
  saveToLocalCache(list.filter((i) => i.id !== id));
  return true;
}

export async function deleteMultipleInvoices(ids: string[]): Promise<boolean> {
  if (!ids || ids.length === 0) return true;
  try {
    const res = await fetch('/api/invoices/delete-multiple', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    });
    if (res.ok) {
      const list = loadFromLocalCache();
      saveToLocalCache(list.filter((i) => !ids.includes(i.id)));
      return true;
    }
  } catch (err) {
    // fallback
  }

  const list = loadFromLocalCache();
  saveToLocalCache(list.filter((i) => !ids.includes(i.id)));
  return true;
}

export async function deleteAllInvoices(): Promise<boolean> {
  try {
    const res = await fetch('/api/invoices/delete-all', {
      method: 'POST',
    });
    if (res.ok) {
      saveToLocalCache([]);
      return true;
    }
  } catch (err) {
    // fallback
  }

  saveToLocalCache([]);
  return true;
}

export async function fetchInvoiceStats(): Promise<InvoiceStats> {
  try {
    const res = await fetch('/api/invoices/stats');
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.stats) {
        return json.stats;
      }
    }
  } catch (err) {
    // fallback
  }

  const list = loadFromLocalCache();
  const totalRevenue = list.reduce((acc, inv) => acc + inv.grandTotal, 0);
  const totalPaid = list.reduce((acc, inv) => acc + inv.paidAmount, 0);
  const totalUnpaid = list.reduce((acc, inv) => acc + inv.remainingAmount, 0);

  return {
    totalInvoices: list.length,
    totalRevenue,
    totalPaid,
    totalUnpaid,
    countLunas: list.filter((i) => i.status === 'LUNAS').length,
    countBelumLunas: list.filter((i) => i.status === 'BELUM_LUNAS' || i.status === 'BELUM_DIBAYAR').length,
    countDP: list.filter((i) => i.status === 'DP').length,
    countDibatalkan: 0,
  };
}

// =========================================================================
// CATALOG & MATERIAL DATABASE STORAGE (REAL-TIME CROSS-IP SYNC)
// =========================================================================

function saveCatalogToCache(items: CatalogItem[], version?: number) {
  try {
    localStorage.setItem(LOCAL_CATALOG_KEY, JSON.stringify(items));
    if (version) {
      currentLocalVersion = version;
      localStorage.setItem(LOCAL_VERSION_KEY, String(version));
    }
  } catch (e) {
    console.warn('Failed to save catalog to local storage cache:', e);
  }
}

function loadCatalogFromCache(): CatalogItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_CATALOG_KEY);
    if (!raw) {
      saveCatalogToCache(PRICE_CATALOG);
      localStorage.setItem(LOCAL_MIGRATION_KEY, String(CATALOG_MIGRATION_VERSION));
      return PRICE_CATALOG;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const savedMigrationVer = parseInt(localStorage.getItem(LOCAL_MIGRATION_KEY) || '0', 10) || 0;
      const { items, migrated } = migrateCatalogItems(parsed, savedMigrationVer);
      if (migrated) {
        saveCatalogToCache(items);
        localStorage.setItem(LOCAL_MIGRATION_KEY, String(CATALOG_MIGRATION_VERSION));
        return items;
      }
      return items;
    }
    saveCatalogToCache(PRICE_CATALOG);
    localStorage.setItem(LOCAL_MIGRATION_KEY, String(CATALOG_MIGRATION_VERSION));
    return PRICE_CATALOG;
  } catch (e) {
    return PRICE_CATALOG;
  }
}

export async function checkServerCatalogVersion(): Promise<{
  changed: boolean;
  version: number;
} | null> {
  try {
    const res = await fetch('/api/catalog/version', { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      if (json.success && typeof json.version === 'number') {
        const changed = json.version !== currentLocalVersion;
        return { changed, version: json.version };
      }
    }
  } catch (e) {
    // Server or network unavailable
  }
  return null;
}

export async function fetchCatalog(params?: {
  search?: string;
  category?: string;
}): Promise<CatalogItem[]> {
  const query = new URLSearchParams();
  if (params?.search) query.set('search', params.search);
  if (params?.category && params.category !== 'ALL') query.set('category', params.category);

  try {
    const res = await fetch(`/api/catalog?${query.toString()}`, { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        saveCatalogToCache(json.data, json.version);
        return json.data;
      }
    }
  } catch (err) {
    // fallback
  }

  let list = loadCatalogFromCache();
  if (params?.category && params.category !== 'ALL') {
    list = list.filter((i) => i.category === params.category);
  }
  if (params?.search) {
    const s = params.search.toLowerCase();
    list = list.filter(
      (i) =>
        i.name.toLowerCase().includes(s) ||
        (i.description && i.description.toLowerCase().includes(s)) ||
        (i.printMode && i.printMode.toLowerCase().includes(s))
    );
  }
  return list;
}

export async function saveCatalogItem(item: Partial<CatalogItem>): Promise<CatalogItem> {
  const newItem: CatalogItem = {
    id: item.id || `mat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    category: item.category || 'Document',
    name: item.name || 'Bahan Cetak Baru',
    printMode: item.printMode || '',
    defaultUnit: item.defaultUnit || 'lembar',
    basePrice: item.basePrice || 10000,
    tiers: item.tiers,
    customTiers: item.customTiers,
    minOrderQty: item.minOrderQty,
    description: item.description || '',
    fixedRollWidthCm: item.fixedRollWidthCm,
  };

  try {
    const res = await fetch('/api/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newItem),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        const cached = loadCatalogFromCache();
        const next = [json.data, ...cached.filter((c) => c.id !== json.data.id)];
        saveCatalogToCache(next, json.version);
        notifyInterTabSync(next);
        return json.data;
      }
    }
  } catch (err) {
    // fallback
  }

  const cached = loadCatalogFromCache();
  const next = [newItem, ...cached.filter((c) => c.id !== newItem.id)];
  saveCatalogToCache(next, Date.now());
  notifyInterTabSync(next);
  return newItem;
}

export type CatalogItemUpdate = Partial<Omit<CatalogItem, 'tiers' | 'customTiers'>> & {
  tiers?: CatalogItem['tiers'] | null;
  customTiers?: CatalogItem['customTiers'] | null;
};

export async function updateCatalogItem(
  id: string,
  updates: CatalogItemUpdate
): Promise<CatalogItem> {
  try {
    const res = await fetch(`/api/catalog/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        const cached = loadCatalogFromCache();
        const next = cached.map((c) => (c.id === id ? json.data : c));
        saveCatalogToCache(next, json.version);
        notifyInterTabSync(next);
        return json.data;
      }
    }
  } catch (err) {
    // fallback
  }

  const cached = loadCatalogFromCache();
  let updatedItem: CatalogItem | null = null;
  const nextList = cached.map((c) => {
    if (c.id === id) {
      const merged: CatalogItem = {
        ...c,
        ...updates,
        tiers: updates.tiers === null ? undefined : (updates.tiers ?? c.tiers),
        customTiers:
          updates.customTiers === null
            ? undefined
            : (updates.customTiers ?? c.customTiers),
      };
      if (updates.tiers === null) delete merged.tiers;
      if (updates.customTiers === null) delete merged.customTiers;
      updatedItem = merged;
      return merged;
    }
    return c;
  });
  saveCatalogToCache(nextList, Date.now());
  notifyInterTabSync(nextList);
  if (!updatedItem) throw new Error('Bahan tidak ditemukan');
  return updatedItem;
}

export async function deleteCatalogItem(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/catalog/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const json = await res.json();
      const cached = loadCatalogFromCache();
      const next = cached.filter((c) => c.id !== id);
      saveCatalogToCache(next, json.version);
      notifyInterTabSync(next);
      return true;
    }
  } catch (err) {
    // fallback
  }

  const cached = loadCatalogFromCache();
  const next = cached.filter((c) => c.id !== id);
  saveCatalogToCache(next, Date.now());
  notifyInterTabSync(next);
  return true;
}

export async function resetCatalog(): Promise<CatalogItem[]> {
  try {
    const res = await fetch('/api/catalog/reset', { method: 'POST' });
    if (res.ok) {
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        saveCatalogToCache(json.data, json.version);
        localStorage.setItem(LOCAL_MIGRATION_KEY, String(CATALOG_MIGRATION_VERSION));
        notifyInterTabSync(json.data);
        return json.data;
      }
    }
  } catch (err) {
    // fallback
  }
  saveCatalogToCache(PRICE_CATALOG, Date.now());
  localStorage.setItem(LOCAL_MIGRATION_KEY, String(CATALOG_MIGRATION_VERSION));
  notifyInterTabSync(PRICE_CATALOG);
  return PRICE_CATALOG;
}

function notifyInterTabSync(items: CatalogItem[]) {
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({ type: 'CATALOG_UPDATED', items });
    } catch (e) {
      // ignore
    }
  }
}

export function subscribeToInterTabSync(callback: (items: CatalogItem[]) => void): () => void {
  if (!broadcastChannel) return () => {};
  const handler = (event: MessageEvent) => {
    if (event.data && event.data.type === 'CATALOG_UPDATED' && Array.isArray(event.data.items)) {
      callback(event.data.items);
    }
  };
  broadcastChannel.addEventListener('message', handler);
  return () => {
    broadcastChannel?.removeEventListener('message', handler);
  };
}
