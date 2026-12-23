/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Invoice,
  InvoiceItem,
  InvoiceStats,
  CatalogItem,
} from './types/invoice';
import {
  fetchInvoices,
  fetchInvoiceStats,
  saveInvoice,
  updateInvoice,
  deleteInvoice,
  deleteMultipleInvoices,
  deleteAllInvoices,
  fetchCatalog,
  saveCatalogItem,
  updateCatalogItem,
  deleteCatalogItem,
  resetCatalog,
  checkServerCatalogVersion,
  subscribeToInterTabSync,
  CatalogItemUpdate,
} from './utils/database';
import {
  PRICE_CATALOG,
  getItemPriceForQty,
  detectFixedStandingBannerSize,
} from './data/priceCatalog';
import { InvoiceTopBar } from './components/InvoiceTopBar';
import { InvoiceSheetPreview } from './components/InvoiceSheetPreview';
import { InvoiceFormEditor } from './components/InvoiceFormEditor';
import { InvoiceHistoryTable } from './components/InvoiceHistoryTable';
import { PriceCatalogTab } from './components/PriceCatalogTab';
import { CatalogModal } from './components/CatalogModal';
import { TutorialModal } from './components/TutorialModal';
import { MaterialDatabaseModal } from './components/MaterialDatabaseModal';
import { AdminLoginModal } from './components/AdminLoginModal';
import { DesignHumanizerDrawer } from './components/DesignHumanizerDrawer';
import {
  applyHumanizerSettings,
  loadHumanizerSettings,
  saveHumanizerSettings,
} from './design-humanizer/applyTokens';
import { HumanizerSettings } from './design-humanizer/types';
import {
  copyInvoiceScreenshotToClipboard,
  downloadScreenshotFile,
} from './utils/screenshotInvoice';
import {
  CheckCircle2,
  Columns,
  Rows,
  FileEdit,
  Eye,
  Layers,
  ChevronLeft,
  ChevronRight,
  GripVertical,
} from 'lucide-react';

export default function App() {
  // Theme state
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('ikaprint_theme_v2');
      if (saved) return saved === 'dark';
    }
    return true;
  });

  // Admin authentication state (USER ID: ADMIN IKA, PASSWORD: UTAMA24)
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('ikaprint_admin_auth') === 'true';
    }
    return false;
  });
  const [isAdminLoginModalOpen, setIsAdminLoginModalOpen] = useState<boolean>(false);

  // Canvas layout position: horizontal (side-by-side) or vertical (stacked top-bottom)
  const [canvasPosition, setCanvasPosition] = useState<'horizontal' | 'vertical'>('horizontal');
  // Canvas sheet paper orientation: vertical (portrait) or horizontal (landscape)
  const [canvasOrientation, setCanvasOrientation] = useState<'vertical' | 'horizontal'>('horizontal');

  // AI Design Humanizer v2.0 state (persisted locally)
  const [humanizerSettings, setHumanizerSettings] = useState<HumanizerSettings>(
    loadHumanizerSettings
  );
  const [isHumanizerOpen, setIsHumanizerOpen] = useState<boolean>(false);

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
      localStorage.setItem('ikaprint_theme_v2', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
      document.documentElement.setAttribute('data-theme', 'light');
      localStorage.setItem('ikaprint_theme_v2', 'light');
    }
    applyHumanizerSettings(humanizerSettings, isDark);
  }, [isDark, humanizerSettings]);

  const handleHumanizerSettingsChange = (next: HumanizerSettings) => {
    setHumanizerSettings(next);
    saveHumanizerSettings(next);
    applyHumanizerSettings(next, isDark);
  };

  const toggleTheme = () => setIsDark((prev) => !prev);

  // Tab navigation: editor, history, catalog
  const [activeTab, setActiveTab] = useState<'editor' | 'history' | 'catalog'>('editor');

  // Workspace layout mode for editor tab: split, preview_focus, editor_focus
  const [editorLayoutMode, setEditorLayoutMode] = useState<'split' | 'preview_focus' | 'editor_focus'>('split');

  // Split ratio for side-by-side view (default 50%)
  const [splitRatio, setSplitRatio] = useState<number>(50);
  const isDraggingSplitRef = useRef<boolean>(false);
  const containerWorkspaceRef = useRef<HTMLDivElement>(null);

  // Invoices & Stats from Database
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [stats, setStats] = useState<InvoiceStats>({
    totalInvoices: 0,
    totalRevenue: 0,
    totalPaid: 0,
    totalUnpaid: 0,
    countLunas: 0,
    countBelumLunas: 0,
    countDP: 0,
    countDibatalkan: 0,
  });
  const [isLoadingInvoices, setIsLoadingInvoices] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Catalog / Material Database state
  const [catalog, setCatalog] = useState<CatalogItem[]>(PRICE_CATALOG);
  const [isMaterialDbOpen, setIsMaterialDbOpen] = useState<boolean>(false);

  // Screenshot states
  const [isCapturingScreenshot, setIsCapturingScreenshot] = useState<boolean>(false);
  const [screenshotCopied, setScreenshotCopied] = useState<boolean>(false);

  // Modals
  const [isCatalogModalOpen, setIsCatalogModalOpen] = useState<boolean>(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState<boolean>(false);

  // Default customer note requested by user
  const DEFAULT_CUSTOMER_NOTE = `NOTE :
- DIMOHON UNTUK TRANSFER SESUAI DENGAN TOTAL NOMINAL YANG KAMI BERIKAN (TIDAK BOLEH KURANG ATAU LEBIH)
- JIKA MELEBIHKAN TRANSFER DARI TOTAL PEMBAYARAN DAN MAU MELAKUKAN PENGEMBALIAN DANA AKAN KAMI PROSES PENGEMBALIAN DANA SEKITAR 14 HARI KERJA.`;

  // Generate blank new invoice template
  const createNewInvoiceTemplate = (): Invoice => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    const yyyymm = `${year}${month}`;
    const rand = Math.floor(100 + Math.random() * 900);

    return {
      id: `inv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      invoiceNumber: `INV/${yyyymm}/${rand}`,
      date: dateStr,
      status: 'LUNAS',
      paymentMethod: 'TUNAI',
      items: [
        {
          id: 'item_indoor_120',
          category: 'Indoor',
          name: 'Sticker Vinyl Jerman 1 x 1,2 m',
          printMode: 'Indoor Hi-Res',
          unit: 'meter',
          isIndoorFixedRoll: true,
          fixedDimensionSide: 'width',
          fixedDimensionCm: 120,
          variableDimensionCm: 100,
          widthMeter: 1.2,
          heightMeter: 1.0,
          qty: 1,
          unitPrice: 80000,
          discountPercent: 0,
          subtotal: 80000,
          notes: 'Indoor Roll Fix 120 cm x 100 cm variabel',
        },
        {
          id: 'item_indoor_100',
          category: 'Indoor',
          name: 'Wallpaper 1 x 1 m',
          printMode: 'Indoor Hi-Res',
          unit: 'meter',
          isIndoorFixedRoll: true,
          fixedDimensionSide: 'width',
          fixedDimensionCm: 100,
          variableDimensionCm: 100,
          widthMeter: 1.0,
          heightMeter: 1.0,
          qty: 1,
          unitPrice: 80000,
          discountPercent: 0,
          subtotal: 80000,
          notes: 'Indoor Roll Fix 100 cm x 100 cm variabel',
        },
      ],
      subtotal: 160000,
      discountTotal: 0,
      taxPercent: 0,
      taxAmount: 0,
      grandTotal: 160000,
      paidAmount: 160000,
      remainingAmount: 0,
      notes: DEFAULT_CUSTOMER_NOTE,
      terms: 'Barang yang sudah dicetak tidak dapat dibatalkan. Klaim maksimal 1x24 jam.',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
  };

  // Active working invoice
  const [activeInvoice, setActiveInvoice] = useState<Invoice>(createNewInvoiceTemplate);

  // Draggable Swipe Divider
  const handleMouseDownSplit = (e: React.MouseEvent) => {
    e.preventDefault();
    isDraggingSplitRef.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isDraggingSplitRef.current || !containerWorkspaceRef.current) return;
      const rect = containerWorkspaceRef.current.getBoundingClientRect();
      const relativeX = moveEvent.clientX - rect.left;
      const percent = Math.round((relativeX / rect.width) * 100);
      const clamped = Math.min(75, Math.max(25, percent));
      setSplitRatio(clamped);
    };

    const onMouseUp = () => {
      isDraggingSplitRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const handleTouchStartSplit = () => {
    isDraggingSplitRef.current = true;

    const onTouchMove = (moveEvent: TouchEvent) => {
      if (!isDraggingSplitRef.current || !containerWorkspaceRef.current) return;
      if (moveEvent.touches.length === 0) return;
      const touch = moveEvent.touches[0];
      const rect = containerWorkspaceRef.current.getBoundingClientRect();
      const relativeX = touch.clientX - rect.left;
      const percent = Math.round((relativeX / rect.width) * 100);
      const clamped = Math.min(75, Math.max(25, percent));
      setSplitRatio(clamped);
    };

    const onTouchEnd = () => {
      isDraggingSplitRef.current = false;
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };

    window.addEventListener('touchmove', onTouchMove);
    window.addEventListener('touchend', onTouchEnd);
  };

  // Load database invoices & materials on mount
  const loadDatabase = useCallback(async () => {
    setIsLoadingInvoices(true);
    try {
      const [invData, statData, catData] = await Promise.all([
        fetchInvoices(),
        fetchInvoiceStats(),
        fetchCatalog(),
      ]);
      setInvoices(invData);
      if (invData.length > 0) {
        const first = { ...invData[0] };
        if (!first.notes || first.notes.includes('Terima kasih')) {
          first.notes = DEFAULT_CUSTOMER_NOTE;
        }
        setActiveInvoice(first);
      }
      setStats(statData);
      if (catData && catData.length > 0) {
        setCatalog(catData);
      }
    } catch (err) {
      console.error('Failed to load database:', err);
    } finally {
      setIsLoadingInvoices(false);
    }
  }, []);

  useEffect(() => {
    loadDatabase();
  }, [loadDatabase]);

  // Realtime Inter-tab & Server sync
  useEffect(() => {
    const unsubscribeBroadcast = subscribeToInterTabSync((newItems) => {
      setCatalog(newItems);
    });

    let isPolling = false;
    const pollInterval = setInterval(async () => {
      if (isPolling) return;
      isPolling = true;
      try {
        const check = await checkServerCatalogVersion();
        if (check && check.changed) {
          const updatedCatalog = await fetchCatalog();
          if (updatedCatalog && updatedCatalog.length > 0) {
            setCatalog(updatedCatalog);
          }
        }
      } catch (e) {
        // silent
      } finally {
        isPolling = false;
      }
    }, 3500);

    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible') {
        try {
          const check = await checkServerCatalogVersion();
          if (check && check.changed) {
            const updatedCatalog = await fetchCatalog();
            if (updatedCatalog && updatedCatalog.length > 0) {
              setCatalog(updatedCatalog);
            }
          }
        } catch (e) {
          // ignore
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      unsubscribeBroadcast();
      clearInterval(pollInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleOpenMaterialDbRequest = () => {
    if (isAdminLoggedIn) {
      setIsMaterialDbOpen(true);
    } else {
      setIsAdminLoginModalOpen(true);
    }
  };

  const handleAdminLoginSuccess = () => {
    setIsAdminLoggedIn(true);
    setIsAdminLoginModalOpen(false);
    setIsMaterialDbOpen(true);
    showToast('Akses Admin berhasil diverifikasi! Selamat datang, ADMIN IKA.');
  };

  const handleAdminLogout = () => {
    try {
      sessionStorage.removeItem('ikaprint_admin_auth');
    } catch (e) {
      // ignore
    }
    setIsAdminLoggedIn(false);
    setIsMaterialDbOpen(false);
    showToast('Akses Admin Ika telah dikunci kembali.');
  };

  // Save active invoice to database
  const handleSaveActiveInvoice = async () => {
    setIsSaving(true);
    try {
      const existing = invoices.find((i) => i.id === activeInvoice.id);
      let saved: Invoice;
      if (existing) {
        saved = await updateInvoice(activeInvoice.id, activeInvoice);
        showToast(`Faktur ${saved.invoiceNumber} berhasil diperbarui di database!`);
      } else {
        saved = await saveInvoice(activeInvoice);
        showToast(`Faktur ${saved.invoiceNumber} berhasil disimpan ke database!`);
      }
      setActiveInvoice(saved);
      const nextList = await fetchInvoices();
      setInvoices(nextList);
      const nextStats = await fetchInvoiceStats();
      setStats(nextStats);
    } catch (err: any) {
      console.error('Save invoice error:', err);
      showToast('Gagal menyimpan faktur: ' + (err?.message || 'Error'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetToNewInvoice = () => {
    const blank = createNewInvoiceTemplate();
    setActiveInvoice(blank);
    setActiveTab('editor');
    showToast(`Form direset untuk membuat faktur baru`);
  };

  const handleSelectInvoice = (inv: Invoice) => {
    setActiveInvoice(inv);
    setActiveTab('editor');
  };

  const handleDeleteInvoice = async (id: string) => {
    try {
      await deleteInvoice(id);
      showToast('Faktur berhasil dihapus dari database.');
      const nextList = await fetchInvoices();
      setInvoices(nextList);
      const nextStats = await fetchInvoiceStats();
      setStats(nextStats);
      if (activeInvoice.id === id) {
        if (nextList.length > 0) {
          setActiveInvoice(nextList[0]);
        } else {
          setActiveInvoice(createNewInvoiceTemplate());
        }
      }
    } catch (err: any) {
      console.error('Delete error:', err);
      showToast('Gagal menghapus faktur: ' + (err?.message || 'Error'));
    }
  };

  const handleSaveCatalogItem = async (item: Partial<CatalogItem>) => {
    const saved = await saveCatalogItem(item);
    const updatedCatalog = await fetchCatalog();
    setCatalog(updatedCatalog);
    showToast(`Bahan "${saved.name}" berhasil ditambahkan & disinkronkan ke seluruh IP!`);
  };

  const handleUpdateCatalogItem = async (id: string, updates: CatalogItemUpdate) => {
    const updated = await updateCatalogItem(id, updates);
    const updatedCatalog = await fetchCatalog();
    setCatalog(updatedCatalog);
    showToast(`Bahan & tarif "${updated.name}" berhasil diperbarui di seluruh IP!`);
  };

  const handleDeleteCatalogItem = async (id: string) => {
    await deleteCatalogItem(id);
    const updatedCatalog = await fetchCatalog();
    setCatalog(updatedCatalog);
    showToast('Bahan berhasil dihapus dari seluruh IP.');
  };

  const handleResetCatalog = async () => {
    const restored = await resetCatalog();
    setCatalog(restored);
    showToast('Daftar bahan dan harga berhasil direset ke standar PDF di seluruh IP.');
  };

  // Add items from Catalog to Invoice with fixed standing banner, indoor/DTF fixed roll & minimum order auto-detection
  const handleSelectItemFromCatalog = (catItem: CatalogItem) => {
    const fixedBannerSize = detectFixedStandingBannerSize(
      catItem.name,
      catItem.fixedSizeLabel,
      catItem.isFixedSizeProduct
    );
    const isFixedRoll =
      !fixedBannerSize &&
      (!!catItem.fixedRollWidthCm ||
        (catItem.category === 'Indoor' && catItem.defaultUnit === 'meter'));
    const isOutdoor = catItem.category === 'Outdoor' && catItem.defaultUnit === 'meter';
    const initialQty = catItem.minOrderQty || 1;
    const unitPrice = getItemPriceForQty(catItem, initialQty);

    let newItem: InvoiceItem;

    if (fixedBannerSize) {
      newItem = {
        id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        category: catItem.category,
        name: catItem.name,
        printMode: catItem.printMode,
        unit: catItem.defaultUnit || 'set',
        isFixedSizeProduct: true,
        fixedSizeLabel: fixedBannerSize,
        isIndoorFixedRoll: false,
        widthMeter: undefined,
        heightMeter: undefined,
        qty: initialQty,
        unitPrice,
        subtotal: unitPrice * initialQty,
        notes: catItem.description,
      };
    } else if (isFixedRoll) {
      const fixedWidth =
        catItem.fixedRollWidthCm ||
        (catItem.name.includes('1,5') ? 150 : catItem.name.includes('1 x 1') ? 100 : 120);
      newItem = {
        id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        category: catItem.category,
        name: catItem.name,
        printMode: catItem.printMode || 'Indoor Hi-Res',
        unit: catItem.defaultUnit || 'meter',
        isIndoorFixedRoll: true,
        fixedDimensionSide: 'width',
        fixedDimensionCm: fixedWidth,
        variableDimensionCm: 100,
        widthMeter: fixedWidth / 100,
        heightMeter: 1.0,
        qty: initialQty,
        unitPrice,
        subtotal: unitPrice * initialQty,
        notes: catItem.description,
      };
    } else if (isOutdoor) {
      newItem = {
        id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        category: 'Outdoor',
        name: catItem.name,
        printMode: catItem.printMode,
        unit: 'meter',
        widthMeter: 1,
        heightMeter: 1,
        qty: initialQty,
        unitPrice,
        subtotal: unitPrice * initialQty,
        notes: catItem.description,
      };
    } else {
      newItem = {
        id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        category: catItem.category,
        name: catItem.name,
        printMode: catItem.printMode,
        unit: catItem.defaultUnit,
        qty: initialQty,
        unitPrice,
        subtotal: unitPrice * initialQty,
        notes: catItem.description,
      };
    }

    const nextItems = [...activeInvoice.items, newItem];
    const subtotal = nextItems.reduce((acc, it) => acc + it.subtotal, 0);
    const afterDisc = Math.max(0, subtotal - activeInvoice.discountTotal);
    const taxAmount = Math.round((afterDisc * activeInvoice.taxPercent) / 100);
    const grandTotal = afterDisc + taxAmount;

    setActiveInvoice({
      ...activeInvoice,
      items: nextItems,
      subtotal,
      taxAmount,
      grandTotal,
      paidAmount: grandTotal,
      remainingAmount: 0,
      status: 'LUNAS',
    });
    showToast(`"${catItem.name}" berhasil dimasukkan ke faktur!`);
  };

  const handleDeleteMultipleInvoices = async (ids: string[]) => {
    try {
      await deleteMultipleInvoices(ids);
      showToast(`${ids.length} faktur berhasil dihapus dari database.`);
      const nextList = await fetchInvoices();
      setInvoices(nextList);
      const nextStats = await fetchInvoiceStats();
      setStats(nextStats);
      if (ids.includes(activeInvoice.id)) {
        if (nextList.length > 0) {
          setActiveInvoice(nextList[0]);
        } else {
          setActiveInvoice(createNewInvoiceTemplate());
        }
      }
    } catch (err: any) {
      console.error('Delete multiple error:', err);
      showToast('Gagal menghapus beberapa faktur: ' + (err?.message || 'Error'));
    }
  };

  const handleDeleteAllInvoices = async () => {
    try {
      await deleteAllInvoices();
      showToast('Semua riwayat faktur telah dihapus dari database.');
      setInvoices([]);
      setStats({
        totalInvoices: 0,
        totalRevenue: 0,
        totalPaid: 0,
        totalUnpaid: 0,
        countLunas: 0,
        countBelumLunas: 0,
        countDP: 0,
        countDibatalkan: 0,
      });
      setActiveInvoice(createNewInvoiceTemplate());
    } catch (err: any) {
      console.error('Delete all error:', err);
      showToast('Gagal menghapus semua faktur: ' + (err?.message || 'Error'));
    }
  };

  // Copy Screenshot directly from top bar
  const handleTopBarCopyScreenshot = async () => {
    const sheetEl = document.getElementById('print-invoice-sheet');
    if (!sheetEl) {
      setActiveTab('editor');
      setTimeout(async () => {
        const retryEl = document.getElementById('print-invoice-sheet');
        if (retryEl) {
          await doCapture(retryEl);
        }
      }, 200);
      return;
    }
    await doCapture(sheetEl);
  };

  const doCapture = async (element: HTMLElement) => {
    setIsCapturingScreenshot(true);
    try {
      const res = await copyInvoiceScreenshotToClipboard(element);
      if (res.success) {
        setScreenshotCopied(true);
        setTimeout(() => setScreenshotCopied(false), 3000);
        showToast('Screenshot faktur tersalin ke clipboard! Buka WhatsApp & tekan Ctrl+V.');
      } else if (res.dataUrl) {
        downloadScreenshotFile(
          res.dataUrl,
          `Faktur_${activeInvoice.invoiceNumber.replace(/[\/\\]/g, '_')}.png`
        );
        setScreenshotCopied(true);
        setTimeout(() => setScreenshotCopied(false), 3000);
        showToast('Screenshot faktur berhasil diunduh sebagai gambar PNG!');
      }
    } catch (err: any) {
      console.error(err);
      showToast('Gagal membuat screenshot: ' + (err?.message || 'Error'));
    } finally {
      setIsCapturingScreenshot(false);
    }
  };

  const isSplitEditorActive = activeTab === 'editor' && editorLayoutMode === 'split';

  return (
    <div
      className={`${
        isSplitEditorActive ? 'h-screen overflow-hidden' : 'min-h-screen'
      } bg-[var(--color-background)] text-[var(--color-text-primary)] flex flex-col transition-colors duration-150`}
    >
      {/* 1. TOP BAR WITH ADMIN STATUS */}
      <InvoiceTopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        activeInvoice={activeInvoice}
        invoiceCount={invoices.length}
        materialCount={catalog.length}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onCopyScreenshot={handleTopBarCopyScreenshot}
        isCapturingScreenshot={isCapturingScreenshot}
        screenshotCopied={screenshotCopied}
        onPrint={() => window.print()}
        onOpenTutorial={() => setIsTutorialOpen(true)}
        onOpenMaterialDb={handleOpenMaterialDbRequest}
        onOpenDesignHumanizer={() => setIsHumanizerOpen(true)}
        isAdminLoggedIn={isAdminLoggedIn}
        onAdminLogout={handleAdminLogout}
      />

      {/* 2. MAIN WORKSPACE CONTENT */}
      <main
        className={`flex-1 w-full px-2 sm:px-4 py-2 flex flex-col min-h-0 ${
          isSplitEditorActive ? 'overflow-hidden' : 'overflow-x-hidden'
        }`}
      >
        {/* TAB 1: INVOICE SHEET & FORM EDITOR */}
        {activeTab === 'editor' && (
          <div className="flex flex-col gap-2 flex-1 min-h-0 overflow-hidden">
            {/* VIEW MODE & SWIPE PRESETS TOOLBAR */}
            <div className="flex flex-wrap items-center justify-between bg-[var(--color-surface)] px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] text-xs gap-2 shrink-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-[var(--color-text-muted)] text-[11px] px-1 hidden sm:inline whitespace-nowrap">
                  Tata Letak
                </span>

                {/* Button Horizontal & Vertikal untuk Mengubah Posisi Canvas */}
                <div className="flex items-center bg-neutral-100 dark:bg-neutral-800 p-0.5 rounded-lg border border-neutral-200 dark:border-neutral-700">
                  <span className="text-[10px] text-neutral-400 font-bold px-1.5 uppercase hidden sm:inline">
                    Posisi Canvas:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCanvasPosition('horizontal');
                      setEditorLayoutMode('split');
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer ${
                      canvasPosition === 'horizontal' && editorLayoutMode === 'split'
                        ? 'bg-red-600 text-white shadow-2xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                    title="Ubah Posisi Canvas ke Horizontal (Berdampingan di samping form)"
                  >
                    <Columns className="w-3.5 h-3.5" />
                    <span>Horizontal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCanvasPosition('vertical');
                      setEditorLayoutMode('split');
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer ${
                      canvasPosition === 'vertical' && editorLayoutMode === 'split'
                        ? 'bg-red-600 text-white shadow-2xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                    title="Ubah Posisi Canvas ke Vertikal (Bertumpuk di bawah form)"
                  >
                    <Rows className="w-3.5 h-3.5" />
                    <span>Vertikal</span>
                  </button>
                </div>

                <div className="flex items-center bg-neutral-100 dark:bg-neutral-800 p-0.5 rounded-lg border border-neutral-200 dark:border-neutral-700">
                  <button
                    type="button"
                    onClick={() => setEditorLayoutMode('preview_focus')}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer ${
                      editorLayoutMode === 'preview_focus'
                        ? 'bg-red-600 text-white shadow-2xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                    title="Perbesar Lembar Faktur ke Layar Penuh"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Fokus Faktur</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorLayoutMode('editor_focus')}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer ${
                      editorLayoutMode === 'editor_focus'
                        ? 'bg-red-600 text-white shadow-2xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                    title="Fokus Formulir Pengisian Item"
                  >
                    <FileEdit className="w-3.5 h-3.5" />
                    <span>Fokus Form</span>
                  </button>
                </div>

                {/* Quick Split Ratio Presets on Desktop */}
                {editorLayoutMode === 'split' && canvasPosition === 'horizontal' && (
                  <div className="hidden lg:flex items-center gap-1 bg-neutral-100 dark:bg-neutral-800 p-0.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-[10.5px]">
                    <span className="text-neutral-400 font-bold px-1.5 uppercase text-[9.5px]">
                      Swipe:
                    </span>
                    {[
                      { ratio: 35, label: '35:65 (Faktur Luas)' },
                      { ratio: 50, label: '50:50 (Seimbang)' },
                      { ratio: 65, label: '65:35 (Editor Luas)' },
                    ].map((preset) => (
                      <button
                        key={preset.ratio}
                        type="button"
                        onClick={() => setSplitRatio(preset.ratio)}
                        className={`px-2 py-0.5 rounded-md font-bold transition-colors cursor-pointer ${
                          splitRatio === preset.ratio
                            ? 'bg-red-600 text-white shadow-2xs'
                            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Database Bahan Button with Admin Protected Access */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenMaterialDbRequest}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    isAdminLoggedIn
                      ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100'
                      : 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Database Bahan &amp; Harga ({catalog.length})</span>
                </button>
              </div>
            </div>

            {/* DYNAMIC LAYOUT: RESIZABLE SWIPE TOGGLE SPLIT OR FOCUS MODE */}
            {editorLayoutMode === 'split' ? (
              canvasPosition === 'vertical' ? (
                /* VERTICAL CANVAS POSITION: FORM SCROLLABLE ON TOP, CANVAS FIXED BELOW */
                <div className="flex flex-col items-stretch flex-1 min-h-0 w-full gap-3 overflow-hidden">
                  <div className="w-full h-1/2 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar pr-1">
                    <InvoiceFormEditor
                      invoice={activeInvoice}
                      onChange={setActiveInvoice}
                      onSave={handleSaveActiveInvoice}
                      isSaving={isSaving}
                      onReset={handleResetToNewInvoice}
                      onOpenCatalogModal={() => setIsCatalogModalOpen(true)}
                      catalog={catalog}
                      onOpenMaterialDb={handleOpenMaterialDbRequest}
                    />
                  </div>
                  <div className="w-full h-1/2 min-h-0 overflow-hidden flex flex-col">
                    <InvoiceSheetPreview
                      invoice={activeInvoice}
                      isExpanded={false}
                      orientation={canvasOrientation}
                      onChangeOrientation={setCanvasOrientation}
                      onToggleExpand={() => setEditorLayoutMode('preview_focus')}
                    />
                  </div>
                </div>
              ) : (
                /* HORIZONTAL CANVAS POSITION: FORM SCROLLS UP/DOWN ON LEFT, CANVAS FIXED ON RIGHT */
                <div
                  ref={containerWorkspaceRef}
                  className="flex flex-col lg:flex-row items-stretch flex-1 min-h-0 h-full w-full relative overflow-hidden gap-2 lg:gap-0"
                >
                  {/* Left Column: Form Editor (ONLY THIS AREA SCROLLS UP & DOWN) */}
                  <div
                    className="w-full lg:h-full h-1/2 min-w-0 min-h-0 pb-4 pr-0 lg:pr-1.5 overflow-y-auto overflow-x-hidden custom-scrollbar"
                    style={{ width: typeof window !== 'undefined' && window.innerWidth >= 1024 ? `${splitRatio}%` : '100%' }}
                  >
                    <InvoiceFormEditor
                      invoice={activeInvoice}
                      onChange={setActiveInvoice}
                      onSave={handleSaveActiveInvoice}
                      isSaving={isSaving}
                      onReset={handleResetToNewInvoice}
                      onOpenCatalogModal={() => setIsCatalogModalOpen(true)}
                      catalog={catalog}
                      onOpenMaterialDb={handleOpenMaterialDbRequest}
                    />
                  </div>

                  {/* Center Divider: Interactive Swipe Toggle & Resizer */}
                  <div
                    onMouseDown={handleMouseDownSplit}
                    onTouchStart={handleTouchStartSplit}
                    className="hidden lg:flex w-6 shrink-0 relative flex-col items-center justify-center cursor-col-resize select-none z-30 group"
                    title="Klik & geser untuk mengubah perbandingan lebar lembar faktur dan form"
                  >
                    <div className="w-1.5 h-full rounded-full bg-neutral-300 dark:bg-neutral-700 group-hover:bg-red-500 group-active:bg-red-600 transition-colors shadow-2xs" />
                    <div
                      className="absolute top-1/2 -translate-y-1/2 flex flex-col items-center gap-1 p-1 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-2xl shadow-xl transition-transform hover:scale-105"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setSplitRatio((r) => Math.max(25, r - 10))}
                        className="p-1 rounded-xl text-neutral-600 dark:text-neutral-300 hover:text-white hover:bg-red-600 cursor-pointer transition-colors"
                        title="Perbesar Faktur (Geser Kiri -10%)"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>

                      <div className="flex flex-col items-center py-0.5">
                        <GripVertical className="w-3.5 h-3.5 text-neutral-400 group-hover:text-red-500" />
                        <span className="font-mono text-[9px] font-bold text-neutral-500 dark:text-neutral-400 select-none">
                          {splitRatio}%
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSplitRatio((r) => Math.min(75, r + 10))}
                        className="p-1 rounded-xl text-neutral-600 dark:text-neutral-300 hover:text-white hover:bg-red-600 cursor-pointer transition-colors"
                        title="Perbesar Form Editor (Geser Kanan +10%)"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Right Column: Live Sheet Preview (FIXED - CANNOT BE SWIPED UP & DOWN) */}
                  <div
                    className="w-full lg:h-full h-1/2 flex flex-col min-h-0 min-w-0 pl-0 lg:pl-1.5 overflow-hidden"
                    style={{ width: typeof window !== 'undefined' && window.innerWidth >= 1024 ? `${100 - splitRatio}%` : '100%' }}
                  >
                    <InvoiceSheetPreview
                      invoice={activeInvoice}
                      isExpanded={false}
                      orientation={canvasOrientation}
                      onChangeOrientation={setCanvasOrientation}
                      onToggleExpand={() => setEditorLayoutMode('preview_focus')}
                    />
                  </div>
                </div>
              )
            ) : editorLayoutMode === 'preview_focus' ? (
              <div className="w-full max-w-5xl mx-auto h-[calc(100vh-6.8rem)] flex flex-col min-h-0 overflow-hidden">
                <InvoiceSheetPreview
                  invoice={activeInvoice}
                  isExpanded={true}
                  orientation={canvasOrientation}
                  onChangeOrientation={setCanvasOrientation}
                  onToggleExpand={() => setEditorLayoutMode('split')}
                />
              </div>
            ) : (
              <div className="w-full max-w-4xl mx-auto space-y-4 overflow-y-auto custom-scrollbar pb-8">
                <InvoiceFormEditor
                  invoice={activeInvoice}
                  onChange={setActiveInvoice}
                  onSave={handleSaveActiveInvoice}
                  isSaving={isSaving}
                  onReset={handleResetToNewInvoice}
                  onOpenCatalogModal={() => setIsCatalogModalOpen(true)}
                  catalog={catalog}
                  onOpenMaterialDb={handleOpenMaterialDbRequest}
                />
              </div>
            )}
          </div>
        )}

        {/* TAB 2: DATABASE HISTORY TABLE */}
        {activeTab === 'history' && (
          <div className="w-full">
            <InvoiceHistoryTable
              invoices={invoices}
              stats={stats}
              selectedInvoiceId={activeInvoice.id}
              onSelectInvoice={handleSelectInvoice}
              onDeleteInvoice={handleDeleteInvoice}
              onDeleteMultipleInvoices={handleDeleteMultipleInvoices}
              onDeleteAllInvoices={handleDeleteAllInvoices}
              onNewInvoice={handleResetToNewInvoice}
              isLoading={isLoadingInvoices}
            />
          </div>
        )}

        {/* TAB 3: PRICE CATALOG FULL LIST */}
        {activeTab === 'catalog' && (
          <div className="w-full">
            <PriceCatalogTab
              catalog={catalog}
              onSelectItem={(catItem) => {
                handleSelectItemFromCatalog(catItem);
                setActiveTab('editor');
              }}
              onOpenMaterialDb={handleOpenMaterialDbRequest}
            />
          </div>
        )}
      </main>

      {/* 3. MODALS */}
      <CatalogModal
        isOpen={isCatalogModalOpen}
        onClose={() => setIsCatalogModalOpen(false)}
        onSelectItem={handleSelectItemFromCatalog}
        catalog={catalog}
      />

      {/* ADMIN PROTECTED MATERIAL DATABASE MODAL */}
      <MaterialDatabaseModal
        isOpen={isMaterialDbOpen}
        onClose={() => setIsMaterialDbOpen(false)}
        catalog={catalog}
        onSaveItem={handleSaveCatalogItem}
        onUpdateItem={handleUpdateCatalogItem}
        onDeleteItem={handleDeleteCatalogItem}
        onResetCatalog={handleResetCatalog}
      />

      {/* ADMIN LOGIN MODAL (USER ID: ADMIN IKA, PASSWORD: UTAMA24) */}
      <AdminLoginModal
        isOpen={isAdminLoginModalOpen}
        onClose={() => setIsAdminLoginModalOpen(false)}
        onSuccess={handleAdminLoginSuccess}
      />

      <TutorialModal
        isOpen={isTutorialOpen}
        onClose={() => setIsTutorialOpen(false)}
      />

      {/* AI DESIGN HUMANIZER v2.0 STUDIO DRAWER */}
      <DesignHumanizerDrawer
        isOpen={isHumanizerOpen}
        onClose={() => setIsHumanizerOpen(false)}
        settings={humanizerSettings}
        onChangeSettings={handleHumanizerSettingsChange}
        isDark={isDark}
      />

      {/* 4. FLOATING NOTIFICATION TOAST */}
      {toastMessage && (
        <div className="fixed bottom-4 right-4 z-70 flex items-center gap-2.5 px-4 py-2.5 bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 rounded-lg border border-neutral-700 dark:border-neutral-300 shadow-lg text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
