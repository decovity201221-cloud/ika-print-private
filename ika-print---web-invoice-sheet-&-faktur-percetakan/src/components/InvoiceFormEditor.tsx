import React, { useState, useRef, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Save,
  RotateCcw,
  Search,
  BookOpen,
  CheckCircle2,
  Layers,
  FileText,
  Lock,
  Sliders,
  Info,
} from 'lucide-react';
import { Invoice, InvoiceItem, CatalogItem } from '../types/invoice';
import {
  PRICE_CATALOG,
  formatRupiah,
  getItemPriceForQty,
  detectFixedStandingBannerSize,
} from '../data/priceCatalog';
import { FlexibleNumberInput } from './FlexibleNumberInput';

interface InvoiceFormEditorProps {
  invoice: Invoice;
  onChange: (updated: Invoice) => void;
  onSave: () => Promise<void>;
  isSaving: boolean;
  onReset: () => void;
  onOpenCatalogModal: () => void;
  catalog?: CatalogItem[];
  onOpenMaterialDb?: () => void;
}

export const InvoiceFormEditor: React.FC<InvoiceFormEditorProps> = ({
  invoice,
  onChange,
  onSave,
  isSaving,
  onReset,
  onOpenCatalogModal,
  catalog,
  onOpenMaterialDb,
}) => {
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const [editorWidth, setEditorWidth] = useState<number>(650);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [quickCatalogSearch, setQuickCatalogSearch] = useState<string>('');
  const [isQuickCatalogOpen, setIsQuickCatalogOpen] = useState<boolean>(false);

  // Track exact container width of Form Editor tab so all menus/texts/buttons adapt without overlap
  useEffect(() => {
    if (!editorContainerRef.current) return;
    const updateWidth = () => {
      if (editorContainerRef.current) {
        setEditorWidth(editorContainerRef.current.clientWidth);
      }
    };
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(editorContainerRef.current);
    return () => observer.disconnect();
  }, []);

  const isUltraNarrow = editorWidth < 420;
  const isNarrow = editorWidth < 560;
  const isMedium = editorWidth < 720;

  const activeCatalog = catalog && catalog.length > 0 ? catalog : PRICE_CATALOG;

  // Detect fixed roll width for indoor/DTF materials
  const detectIndoorFixedRoll = (catItem?: CatalogItem, name?: string): number => {
    if (catItem?.fixedRollWidthCm) return catItem.fixedRollWidthCm;
    const itemName = (catItem?.name || name || '').toLowerCase();
    if (itemName.includes('dtf') || itemName.includes('35x100')) return 35;
    if (itemName.includes('1,2 m') || itemName.includes('1.2 m') || itemName.includes('120')) return 120;
    if (itemName.includes('1,5 m') || itemName.includes('1.5 m') || itemName.includes('150')) return 150;
    if (itemName.includes('1 x 1 m') || itemName.includes('1x1') || itemName.includes('100')) return 100;
    return 120;
  };

  // Recalculate totals helper
  const updateInvoiceWithTotals = (partial: Partial<Invoice>) => {
    const updated = { ...invoice, ...partial };

    const items = (partial.items || invoice.items).map((item) => {
      let qtyFactor = item.qty;
      const fixedBannerSize = detectFixedStandingBannerSize(
        item.name,
        item.fixedSizeLabel,
        item.isFixedSizeProduct
      );
      const isOutdoorOrIndoor =
        item.category === 'Outdoor' || item.category === 'Indoor';
      const isIndoor =
        item.category === 'Indoor' ||
        item.isIndoorFixedRoll ||
        item.name.toLowerCase().includes('indoor');
      const isOutdoorBanner =
        item.category === 'Outdoor' ||
        item.name.toLowerCase().includes('banner') ||
        item.name.toLowerCase().includes('spanduk') ||
        item.name.toLowerCase().includes('baliho');

      if (fixedBannerSize) {
        // Standing banner with fixed size (60x160 cm / 80x200 cm): price is per set/pcs * qty
        qtyFactor = item.qty;
      } else if (isIndoor && item.isIndoorFixedRoll) {
        const varCm = item.variableDimensionCm !== undefined ? item.variableDimensionCm : 100;
        const varMeter = varCm <= 0 ? 0 : Math.max(0.01, varCm / 100);
        qtyFactor = item.qty * varMeter;
      } else if (isOutdoorOrIndoor && item.widthMeter !== undefined && item.heightMeter !== undefined) {
        if (item.widthMeter <= 0 || item.heightMeter <= 0) {
          qtyFactor = 0;
        } else if (isOutdoorBanner) {
          const effectiveW = Math.max(1, item.widthMeter);
          const effectiveH = Math.max(1, item.heightMeter);
          qtyFactor = item.qty * (effectiveW * effectiveH);
        } else {
          qtyFactor = item.qty * (item.widthMeter * item.heightMeter);
        }
      }
      const rawSub = qtyFactor * item.unitPrice;
      const disc = item.discountPercent ? (rawSub * item.discountPercent) / 100 : 0;
      return {
        ...item,
        ...(fixedBannerSize
          ? {
              isFixedSizeProduct: true,
              fixedSizeLabel: fixedBannerSize,
              isIndoorFixedRoll: false,
              widthMeter: undefined,
              heightMeter: undefined,
            }
          : {}),
        subtotal: Math.max(0, Math.round(rawSub - disc)),
      };
    });

    const subtotal = items.reduce((acc, it) => acc + it.subtotal, 0);
    const discountTotal = updated.discountTotal || 0;
    const afterDiscount = Math.max(0, subtotal - discountTotal);
    const taxPercent = updated.taxPercent || 0;
    const taxAmount = Math.round((afterDiscount * taxPercent) / 100);
    const grandTotal = afterDiscount + taxAmount;

    onChange({
      ...updated,
      items,
      subtotal,
      taxAmount,
      grandTotal,
      paidAmount: grandTotal,
      remainingAmount: 0,
      status: 'LUNAS',
    });
  };

  const handleAddItem = (catalogItemId?: string) => {
    const catItem = activeCatalog.find((c) => c.id === catalogItemId);
    let newItem: InvoiceItem;

    if (catItem) {
      const initialQty = catItem.minOrderQty || 1;
      const unitPrice = getItemPriceForQty(catItem, initialQty);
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
        const fixedCm = detectIndoorFixedRoll(catItem);
        newItem = {
          id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          category: catItem.category,
          name: catItem.name,
          printMode: catItem.printMode,
          unit: catItem.defaultUnit || 'meter',
          isIndoorFixedRoll: true,
          fixedDimensionSide: 'width',
          fixedDimensionCm: fixedCm,
          variableDimensionCm: 100,
          widthMeter: fixedCm / 100,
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
          widthMeter: undefined,
          heightMeter: undefined,
          isIndoorFixedRoll: false,
          qty: initialQty,
          unitPrice,
          subtotal: unitPrice * initialQty,
          notes: catItem.description,
        };
      }
    } else {
      newItem = {
        id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        category: 'Custom',
        name: 'Cetak / Jasa Kustom Baru',
        unit: 'pcs',
        widthMeter: undefined,
        heightMeter: undefined,
        isIndoorFixedRoll: false,
        qty: 1,
        unitPrice: 10000,
        subtotal: 10000,
      };
    }

    const nextItems = [...invoice.items, newItem];
    updateInvoiceWithTotals({ items: nextItems });
    setIsQuickCatalogOpen(false);
    setQuickCatalogSearch('');
  };

  const handleUpdateItem = (itemId: string, field: keyof InvoiceItem, value: any) => {
    const nextItems = invoice.items.map((it) => {
      if (it.id !== itemId) return it;
      const updated = { ...it, [field]: value };

      if (field === 'name') {
        const fixedBannerSize = detectFixedStandingBannerSize(value);
        if (fixedBannerSize) {
          updated.isFixedSizeProduct = true;
          updated.fixedSizeLabel = fixedBannerSize;
          updated.isIndoorFixedRoll = false;
          updated.widthMeter = undefined;
          updated.heightMeter = undefined;
        } else {
          updated.isFixedSizeProduct = false;
          updated.fixedSizeLabel = undefined;
        }
      }

      if (field === 'category') {
        const fixedBannerSize = detectFixedStandingBannerSize(
          updated.name,
          updated.fixedSizeLabel,
          updated.isFixedSizeProduct
        );
        if (fixedBannerSize) {
          updated.isFixedSizeProduct = true;
          updated.fixedSizeLabel = fixedBannerSize;
          updated.isIndoorFixedRoll = false;
          updated.widthMeter = undefined;
          updated.heightMeter = undefined;
        } else if (value !== 'Outdoor' && value !== 'Indoor') {
          updated.widthMeter = undefined;
          updated.heightMeter = undefined;
          if (!updated.name.toLowerCase().includes('dtf')) {
            updated.isIndoorFixedRoll = false;
          }
        } else if (value === 'Outdoor') {
          updated.isIndoorFixedRoll = false;
          updated.widthMeter = updated.widthMeter || 1;
          updated.heightMeter = updated.heightMeter || 1;
          updated.unit = 'meter';
        } else if (value === 'Indoor') {
          updated.isIndoorFixedRoll = true;
          updated.fixedDimensionCm = updated.fixedDimensionCm || 120;
          updated.variableDimensionCm = updated.variableDimensionCm || 100;
          updated.widthMeter = (updated.fixedDimensionCm || 120) / 100;
          updated.heightMeter = (updated.variableDimensionCm || 100) / 100;
          updated.unit = 'meter';
        }
      }

      if (field === 'qty') {
        const catItem = activeCatalog.find((c) => c.name === updated.name);
        if (catItem && (catItem.tiers || catItem.customTiers)) {
          updated.unitPrice = getItemPriceForQty(catItem, value);
        }
      }

      if (field === 'variableDimensionCm') {
        const cm = typeof value === 'number' ? value : parseFloat(value) || 0;
        updated.heightMeter = Math.round((cm / 100) * 100) / 100;
      }

      if (field === 'fixedDimensionCm') {
        const cm = typeof value === 'number' ? value : parseFloat(value) || 120;
        updated.widthMeter = Math.round((cm / 100) * 100) / 100;
      }

      return updated;
    });
    updateInvoiceWithTotals({ items: nextItems });
  };

  const handleToggleIndoorMode = (itemId: string) => {
    const nextItems = invoice.items.map((it) => {
      if (it.id !== itemId) return it;
      const fixedBannerSize = detectFixedStandingBannerSize(
        it.name,
        it.fixedSizeLabel,
        it.isFixedSizeProduct
      );
      if (fixedBannerSize) return it; // Fixed standing banners cannot toggle roll mode

      const isCurrently = !!it.isIndoorFixedRoll;
      if (!isCurrently) {
        const fixedCm = detectIndoorFixedRoll(undefined, it.name);
        return {
          ...it,
          isIndoorFixedRoll: true,
          fixedDimensionCm: fixedCm,
          variableDimensionCm: 100,
          widthMeter: fixedCm / 100,
          heightMeter: 1.0,
        };
      } else {
        const isOutdoorOrIndoor = it.category === 'Outdoor' || it.category === 'Indoor';
        return {
          ...it,
          isIndoorFixedRoll: false,
          widthMeter: isOutdoorOrIndoor ? it.widthMeter || 1 : undefined,
          heightMeter: isOutdoorOrIndoor ? it.heightMeter || 1 : undefined,
        };
      }
    });
    updateInvoiceWithTotals({ items: nextItems });
  };

  const handleRemoveItem = (itemId: string) => {
    const nextItems = invoice.items.filter((it) => it.id !== itemId);
    updateInvoiceWithTotals({ items: nextItems });
  };

  const handleSaveClick = async () => {
    await onSave();
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const filteredQuickCatalog = activeCatalog
    .filter(
      (c) =>
        c.name.toLowerCase().includes(quickCatalogSearch.toLowerCase()) ||
        c.category.toLowerCase().includes(quickCatalogSearch.toLowerCase()) ||
        (c.description && c.description.toLowerCase().includes(quickCatalogSearch.toLowerCase()))
    )
    .slice(0, 12);

  return (
    <div
      ref={editorContainerRef}
      className={`bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs flex flex-col gap-3.5 min-w-0 w-full overflow-hidden ${
        isUltraNarrow ? 'p-2.5 text-xs' : isNarrow ? 'p-3.5 text-xs' : 'p-4 sm:p-5 text-xs sm:text-sm'
      }`}
    >
      {/* HEADER SECTION & ACTION BUTTONS */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-neutral-200 dark:border-neutral-800 min-w-0">
        <div className="min-w-0 flex-1">
          <h2
            className={`font-extrabold text-neutral-900 dark:text-white flex items-center gap-2 leading-tight ${
              isUltraNarrow ? 'text-xs' : isNarrow ? 'text-sm' : 'text-base sm:text-lg'
            }`}
          >
            <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-red-600 dark:text-red-400 shrink-0" />
            <span className="truncate">Form Editor Faktur Penjualan</span>
          </h2>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug break-words">
            Kalkulasi otomatis cetak Indoor, DTF 35x100cm, Outdoor, A3+ Offset &amp; Kategori Lain-Lain
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={onReset}
            className={`flex items-center gap-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-bold hover:bg-neutral-200 transition-colors cursor-pointer whitespace-nowrap ${
              isUltraNarrow ? 'px-2 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
            }`}
            title="Reset form ke faktur baru kosong"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>Faktur Baru</span>
          </button>

          <button
            type="button"
            onClick={handleSaveClick}
            disabled={isSaving}
            className={`flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold shadow-md hover:shadow-lg transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap ${
              isUltraNarrow ? 'px-2.5 py-1 text-[11px]' : 'px-3.5 py-1.5 text-xs'
            }`}
            title="Simpan faktur ke database riwayat"
          >
            {isSaving ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                <span>Menyimpan...</span>
              </>
            ) : saveSuccess ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>Tersimpan!</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span>Simpan ke Database</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* ITEMS LIST TABLE */}
      <div className="space-y-3 pt-0.5 min-w-0">
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="font-extrabold text-xs text-neutral-900 dark:text-white uppercase tracking-wider truncate">
                Rincian Item &amp; Jasa ({invoice.items.length})
              </h3>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono font-bold shrink-0">
                Total: {formatRupiah(invoice.subtotal)}
              </span>
            </div>
          </div>

          {/* ACTION BUTTONS BAR - WRAPS CLEANLY AT ANY TAB WIDTH */}
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            {/* Catalog Modal Button */}
            <button
              type="button"
              onClick={onOpenCatalogModal}
              className={`flex items-center gap-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 font-bold hover:bg-purple-100 cursor-pointer whitespace-nowrap ${
                isUltraNarrow ? 'px-2 py-1 text-[10.5px]' : 'px-2.5 py-1.5 text-xs'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Katalog ({activeCatalog.length})</span>
            </button>

            {/* Kelola Database Bahan & Harga */}
            {onOpenMaterialDb && (
              <button
                type="button"
                onClick={onOpenMaterialDb}
                className={`flex items-center gap-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-bold hover:bg-indigo-100 cursor-pointer whitespace-nowrap ${
                  isUltraNarrow ? 'px-2 py-1 text-[10.5px]' : 'px-2.5 py-1.5 text-xs'
                }`}
                title="Buka Database Bahan untuk mengubah harga atau menambah bahan baru"
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>Edit Harga Bahan</span>
              </button>
            )}

            {/* Quick Catalog Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsQuickCatalogOpen((prev) => !prev)}
                className={`flex items-center gap-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-bold hover:bg-blue-100 cursor-pointer whitespace-nowrap ${
                  isUltraNarrow ? 'px-2 py-1 text-[10.5px]' : 'px-2.5 py-1.5 text-xs'
                }`}
              >
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span>Pilih Cepat Produk</span>
              </button>

              {isQuickCatalogOpen && (
                <div className="absolute top-full left-0 mt-1.5 w-72 max-w-[85vw] p-2 bg-white dark:bg-neutral-900 rounded-xl shadow-2xl border border-neutral-300 dark:border-neutral-700 z-50 space-y-1.5">
                  <input
                    type="text"
                    placeholder="Ketik nama bahan/produk/design/nota..."
                    value={quickCatalogSearch}
                    onChange={(e) => setQuickCatalogSearch(e.target.value)}
                    autoFocus
                    className="w-full px-2.5 py-1.5 bg-neutral-100 dark:bg-neutral-800 rounded-lg text-xs font-medium focus:outline-hidden"
                  />
                  <div className="max-h-56 overflow-y-auto space-y-1 custom-scrollbar">
                    {filteredQuickCatalog.map((c) => (
                      <div
                        key={c.id}
                        onClick={() => handleAddItem(c.id)}
                        className="p-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer flex items-center justify-between text-xs gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-neutral-900 dark:text-white truncate">
                            {c.name}
                          </div>
                          <span className="text-[10px] text-neutral-400 font-mono">
                            {c.category} &bull; {c.printMode || '-'}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-blue-600 dark:text-blue-400 text-xs shrink-0">
                          {formatRupiah(c.basePrice)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Custom Item */}
            <button
              type="button"
              onClick={() => handleAddItem()}
              className={`flex items-center gap-1 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 font-bold hover:bg-neutral-800 cursor-pointer shadow-xs whitespace-nowrap ${
                isUltraNarrow ? 'px-2 py-1 text-[10.5px]' : 'px-2.5 py-1.5 text-xs'
              }`}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>+ Item Kustom</span>
            </button>
          </div>
        </div>

        {/* Item Rows */}
        <div className="space-y-2.5 min-w-0">
          {invoice.items.length === 0 ? (
            <div className="p-6 text-center rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 text-neutral-500">
              <p className="font-semibold text-xs sm:text-sm">Belum ada item di faktur ini</p>
              <p className="text-xs text-neutral-400 mt-1">
                Gunakan tombol &quot;Pilih Cepat Produk&quot; atau &quot;Katalog&quot; di atas untuk memasukkan pesanan pelanggan.
              </p>
            </div>
          ) : (
            invoice.items.map((item, idx) => {
              const fixedBannerSize = detectFixedStandingBannerSize(
                item.name,
                item.fixedSizeLabel,
                item.isFixedSizeProduct
              );
              const isOutdoorOrIndoor =
                item.category === 'Outdoor' || item.category === 'Indoor';
              const isDtfItem = item.name.toLowerCase().includes('dtf');
              const isFixedRollActive =
                !fixedBannerSize &&
                !!item.isIndoorFixedRoll &&
                (isOutdoorOrIndoor || isDtfItem);
              const fixedCm = item.fixedDimensionCm || 120;
              const varCm = item.variableDimensionCm !== undefined ? item.variableDimensionCm : 100;
              const varMeter = varCm / 100;

              return (
                <div
                  key={item.id}
                  className={`p-3 rounded-xl border transition-all space-y-2.5 min-w-0 ${
                    isFixedRollActive || fixedBannerSize
                      ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800/80 shadow-xs'
                      : 'bg-neutral-50 dark:bg-neutral-950/50 border border-neutral-200 dark:border-neutral-800'
                  }`}
                >
                  {/* Top Bar of Item: Index, Name, Category, Indoor Mode Toggle / Fixed Banner Badge, Delete */}
                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-[180px] flex-1">
                      <span className="w-5 h-5 rounded-full bg-neutral-200 dark:bg-neutral-800 font-mono font-bold text-xs flex items-center justify-center shrink-0 text-neutral-600 dark:text-neutral-300">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => handleUpdateItem(item.id, 'name', e.target.value)}
                        placeholder="Nama produk / jasa percetakan..."
                        className="w-full min-w-0 px-2.5 py-1 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg font-bold text-xs text-neutral-900 dark:text-white"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap shrink-0 ml-auto">
                      <select
                        value={item.category}
                        onChange={(e) => handleUpdateItem(item.id, 'category', e.target.value)}
                        className="px-2 py-0.5 rounded text-[10px] font-bold bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 uppercase border border-neutral-300 dark:border-neutral-700 cursor-pointer"
                        title="Kategori Item"
                      >
                        <option value="Document">DOCUMENT</option>
                        <option value="Outdoor">OUTDOOR</option>
                        <option value="Indoor">INDOOR</option>
                        <option value="Finishing">FINISHING</option>
                        <option value="Lain-Lain">LAIN-LAIN</option>
                        <option value="Custom">CUSTOM</option>
                      </select>

                      {fixedBannerSize ? (
                        <span
                          className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-extrabold bg-amber-600 text-white border border-amber-600 shadow-2xs whitespace-nowrap"
                          title={`Ukuran produk ini sudah tetap (${fixedBannerSize}) dan tidak dapat diubah`}
                        >
                          <Lock className="w-3 h-3 shrink-0" />
                          <span>Ukuran Fix: {fixedBannerSize}</span>
                        </span>
                      ) : (
                        /* Indoor / DTF Fixed Roll Mode Toggle Button */
                        (isOutdoorOrIndoor || isDtfItem) &&
                        item.unit === 'meter' && (
                          <button
                            type="button"
                            onClick={() => handleToggleIndoorMode(item.id)}
                            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold border transition-colors cursor-pointer whitespace-nowrap ${
                              isFixedRollActive
                                ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                                : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border-neutral-300 dark:border-neutral-700 hover:bg-neutral-300'
                            }`}
                            title={
                              isFixedRollActive
                                ? 'Mode Roll Fix Aktif (Lebar Fix 120cm/100cm/35cm x Panjang Variabel). Klik untuk kembali ke mode standar.'
                                : 'Aktifkan Mode Roll dengan lebar tetap (120cm / 100cm / 35cm DTF).'
                            }
                          >
                            <Lock className="w-3 h-3 shrink-0" />
                            <span>{isFixedRollActive ? 'Roll Fix Aktif' : 'Aktifkan Roll Fix'}</span>
                          </button>
                        )
                      )}

                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id)}
                        className="p-1 text-neutral-400 hover:text-red-600 rounded-lg transition-colors cursor-pointer shrink-0"
                        title="Hapus baris item ini"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* SPECIAL SECTION: INDOOR / DTF ROLL CALCULATOR (ADAPTS TO CONTAINER WIDTH) */}
                  {isFixedRollActive ? (
                    <div className="p-2.5 rounded-lg bg-amber-100/70 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/80 space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] font-black text-amber-950 dark:text-amber-200 min-w-0">
                          <Sliders className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                          <span className="truncate">KALKULATOR UKURAN FIX &amp; SISI VARIABEL</span>
                        </div>

                        {/* Presets Quick Roll Widths */}
                        <div className="flex items-center gap-1 text-[10px] flex-wrap">
                          <span className="text-[10px] text-amber-800 dark:text-amber-300 font-bold">
                            Roll Fix:
                          </span>
                          {[
                            { cm: 35, label: '35cm (DTF)' },
                            { cm: 100, label: '100cm (1m)' },
                            { cm: 120, label: '120cm (1.2m)' },
                            { cm: 150, label: '150cm (1.5m)' },
                          ].map((preset) => (
                            <button
                              key={preset.cm}
                              type="button"
                              onClick={() => handleUpdateItem(item.id, 'fixedDimensionCm', preset.cm)}
                              className={`px-1.5 py-0.5 rounded font-mono font-bold transition-colors cursor-pointer whitespace-nowrap ${
                                fixedCm === preset.cm
                                  ? 'bg-amber-600 text-white shadow-2xs'
                                  : 'bg-white dark:bg-neutral-900 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-300'
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Dimensions Input Row: Stacks cleanly when container is narrow */}
                      <div
                        className={`grid gap-2 items-center text-xs min-w-0 ${
                          isMedium ? 'grid-cols-1' : 'grid-cols-12'
                        }`}
                      >
                        {/* 1. SISI FIXED (TERKUNCI) */}
                        <div
                          className={`${
                            isMedium ? '' : 'col-span-5'
                          } flex flex-wrap items-center justify-between gap-1.5 p-1.5 rounded-lg bg-neutral-200/90 dark:bg-neutral-800/90 border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 min-w-0`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Lock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                            <span className="text-[10px] font-bold text-neutral-600 dark:text-neutral-400 uppercase whitespace-nowrap">
                              Sisi Fix:
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-black text-xs text-neutral-950 dark:text-white px-2 py-0.5 rounded bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 whitespace-nowrap">
                              {fixedCm} cm ({fixedCm / 100} m)
                            </span>
                            <span className="text-[9.5px] font-extrabold text-amber-800 dark:text-amber-300 bg-amber-200/80 dark:bg-amber-900/60 px-1.5 py-0.5 rounded whitespace-nowrap">
                              Terkunci
                            </span>
                          </div>
                        </div>

                        {!isMedium && (
                          <div className="col-span-1 text-center font-bold text-base text-amber-800 dark:text-amber-300">
                            &times;
                          </div>
                        )}

                        {/* 2. SISI VARIABEL (BISA DIUBAH) */}
                        <div
                          className={`${
                            isMedium ? '' : 'col-span-6'
                          } flex flex-wrap items-center justify-between gap-1.5 p-1.5 rounded-lg bg-white dark:bg-neutral-900 border-2 border-amber-500 dark:border-amber-500 text-neutral-900 dark:text-white shadow-xs min-w-0`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10.5px] font-black text-amber-700 dark:text-amber-400 uppercase whitespace-nowrap">
                              Panjang (cm):
                            </span>
                            <FlexibleNumberInput
                              allowDecimal
                              min={1}
                              step={1}
                              fallbackOnBlur={100}
                              value={varCm}
                              onValueChange={(val) =>
                                handleUpdateItem(item.id, 'variableDimensionCm', val)
                              }
                              placeholder="100"
                              className="w-16 px-1.5 py-0.5 text-center font-mono tabular-nums font-black text-xs bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 rounded text-amber-900 dark:text-amber-200 focus:outline-hidden"
                              title="Ketik ukuran panjang dalam cm (contoh 100, 150, 200, 250)"
                              ariaLabel="Panjang variabel dalam cm"
                            />
                            <span className="text-[10.5px] font-mono font-bold text-neutral-500 whitespace-nowrap">
                              = <strong className="text-amber-700 dark:text-amber-400">{varMeter} m</strong>
                            </span>
                          </div>

                          {/* Quick Add Buttons */}
                          <div className="flex items-center gap-1 flex-wrap">
                            {[100, 150, 200].map((cmVal) => (
                              <button
                                key={cmVal}
                                type="button"
                                onClick={() => handleUpdateItem(item.id, 'variableDimensionCm', cmVal)}
                                className="px-1.5 py-0.5 text-[9.5px] font-bold rounded bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-neutral-700 dark:text-neutral-300 cursor-pointer whitespace-nowrap"
                              >
                                {cmVal}cm
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Explanation Calculation Banner */}
                      <div className="flex items-start gap-1.5 text-[10.5px] text-amber-900 dark:text-amber-300 bg-amber-200/50 dark:bg-amber-900/30 px-2 py-1 rounded-md leading-snug">
                        <Info className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <span className="break-words">
                          <strong>Perhitungan Otomatis:</strong> Sisi fix {fixedCm} cm terkunci. Harga mengikuti panjang variabel {varCm} cm ({varMeter} m) &times; {formatRupiah(item.unitPrice)} = <strong>{formatRupiah(varMeter * item.unitPrice)}</strong>
                        </span>
                      </div>
                    </div>
                  ) : null}

                  {/* Standard Sub-inputs: Adapts dynamically to container width without overlap */}
                  <div
                    className={`grid gap-2 text-xs items-center min-w-0 ${
                      isUltraNarrow
                        ? 'grid-cols-2'
                        : isNarrow
                        ? 'grid-cols-3'
                        : 'grid-cols-6'
                    }`}
                  >
                    {fixedBannerSize ? (
                      /* LOCKED NON-EDITABLE SIZE FOR X-BANNER & ROLL BANNER */
                      <div
                        className={`${
                          isUltraNarrow ? 'col-span-2' : isNarrow ? 'col-span-3' : 'col-span-2'
                        } flex items-center justify-between gap-1.5 bg-neutral-200/90 dark:bg-neutral-800/90 px-2.5 py-1.5 rounded-lg border border-amber-400 dark:border-amber-700 text-neutral-800 dark:text-neutral-200 min-w-0 select-none`}
                        title="Ukuran produk ini bersifat tetap (fixed) dan tidak dapat diubah"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Lock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                          <span className="text-[10px] font-bold text-neutral-600 dark:text-neutral-400 uppercase whitespace-nowrap">
                            Ukuran Fix:
                          </span>
                          <span className="font-mono font-black text-xs text-neutral-950 dark:text-white truncate">
                            {fixedBannerSize}
                          </span>
                        </div>
                        <span className="text-[9.5px] font-extrabold text-amber-800 dark:text-amber-300 bg-amber-200/80 dark:bg-amber-900/60 px-1.5 py-0.5 rounded whitespace-nowrap shrink-0">
                          Terkunci
                        </span>
                      </div>
                    ) : !isFixedRollActive && isOutdoorOrIndoor && item.unit === 'meter' ? (
                      <div
                        className={`${
                          isUltraNarrow ? 'col-span-2' : isNarrow ? 'col-span-3' : 'col-span-2'
                        } flex items-center justify-between gap-1.5 bg-white dark:bg-neutral-900 px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 min-w-0`}
                      >
                        <span className="text-[10px] text-neutral-400 whitespace-nowrap shrink-0">
                          P &times; L (m):
                        </span>
                        <div className="flex items-center gap-1 min-w-0">
                          <FlexibleNumberInput
                            allowDecimal
                            step={0.1}
                            min={0.1}
                            fallbackOnBlur={1}
                            value={item.widthMeter ?? 1}
                            onValueChange={(val) =>
                              handleUpdateItem(item.id, 'widthMeter', val)
                            }
                            placeholder="1"
                            ariaLabel="Panjang dalam meter"
                            className="w-12 text-center font-mono tabular-nums font-bold text-xs bg-neutral-50 dark:bg-neutral-800 rounded px-1 py-0.5 focus:outline-hidden focus:ring-1 focus:ring-red-500"
                          />
                          <span className="text-neutral-400">&times;</span>
                          <FlexibleNumberInput
                            allowDecimal
                            step={0.1}
                            min={0.1}
                            fallbackOnBlur={1}
                            value={item.heightMeter ?? 1}
                            onValueChange={(val) =>
                              handleUpdateItem(item.id, 'heightMeter', val)
                            }
                            placeholder="1"
                            ariaLabel="Lebar dalam meter"
                            className="w-12 text-center font-mono tabular-nums font-bold text-xs bg-neutral-50 dark:bg-neutral-800 rounded px-1 py-0.5 focus:outline-hidden focus:ring-1 focus:ring-red-500"
                          />
                          <span className="text-[10px] text-neutral-400 font-mono">m</span>
                        </div>
                      </div>
                    ) : (
                      <div
                        className={`${
                          isUltraNarrow ? 'col-span-2' : isNarrow ? 'col-span-3' : 'col-span-2'
                        } min-w-0`}
                      >
                        <input
                          type="text"
                          placeholder="Keterangan / spesifikasi pesanan..."
                          value={item.notes || ''}
                          onChange={(e) => handleUpdateItem(item.id, 'notes', e.target.value)}
                          className="w-full min-w-0 px-2.5 py-1.5 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg text-xs"
                        />
                      </div>
                    )}

                    {/* Quantity */}
                    <div className="flex items-center justify-between gap-1 bg-white dark:bg-neutral-900 px-2 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 min-w-0">
                      <span className="text-[10px] text-neutral-400 shrink-0">Qty:</span>
                      <FlexibleNumberInput
                        min={1}
                        step={1}
                        fallbackOnBlur={1}
                        value={item.qty}
                        onValueChange={(val) =>
                          handleUpdateItem(item.id, 'qty', val)
                        }
                        placeholder="1"
                        ariaLabel="Jumlah (Qty)"
                        className="w-full min-w-0 text-right font-mono tabular-nums font-bold text-xs bg-transparent focus:outline-hidden"
                      />
                    </div>

                    {/* Unit Price */}
                    <div className="flex items-center justify-between gap-1 bg-white dark:bg-neutral-900 px-2 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 min-w-0">
                      <span className="text-[10px] text-neutral-400 shrink-0">Harga:</span>
                      <FlexibleNumberInput
                        min={0}
                        step={500}
                        fallbackOnBlur={0}
                        value={item.unitPrice}
                        onValueChange={(val) =>
                          handleUpdateItem(item.id, 'unitPrice', val)
                        }
                        placeholder="0"
                        ariaLabel="Harga satuan"
                        className="w-full min-w-0 text-right font-mono tabular-nums font-bold text-xs bg-transparent focus:outline-hidden"
                      />
                    </div>

                    {/* Discount % */}
                    <div className="flex items-center justify-between gap-1 bg-white dark:bg-neutral-900 px-2 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 min-w-0">
                      <span className="text-[10px] text-neutral-400 shrink-0">Disc%:</span>
                      <FlexibleNumberInput
                        allowDecimal
                        min={0}
                        max={100}
                        step={1}
                        fallbackOnBlur={0}
                        value={item.discountPercent ?? 0}
                        onValueChange={(val) =>
                          handleUpdateItem(item.id, 'discountPercent', val)
                        }
                        placeholder="0"
                        ariaLabel="Diskon persen"
                        className="w-full min-w-0 text-right font-mono tabular-nums font-bold text-xs bg-transparent focus:outline-hidden"
                      />
                    </div>

                    {/* Subtotal */}
                    <div
                      className={`${
                        isNarrow && !isUltraNarrow ? 'col-span-3 text-right pt-1 border-t border-neutral-200 dark:border-neutral-800' : 'text-right'
                      } font-mono font-black text-red-600 dark:text-red-400 text-xs sm:text-sm truncate`}
                    >
                      {formatRupiah(item.subtotal)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* FOOTER TOTALS, TAX, DISCOUNT & NOTES - ADAPTS TO TAB WIDTH */}
      <div
        className={`grid gap-4 pt-3 border-t border-neutral-200 dark:border-neutral-800 min-w-0 ${
          isNarrow ? 'grid-cols-1' : 'grid-cols-2'
        }`}
      >
        <div className="space-y-2 min-w-0">
          <label className="text-[11px] font-bold text-neutral-500 uppercase block truncate">
            Catatan Tambahan untuk Pelanggan (NOTE):
          </label>
          <textarea
            rows={4}
            value={invoice.notes || ''}
            onChange={(e) => onChange({ ...invoice, notes: e.target.value })}
            placeholder="NOTE :&#10;- DIMOHON UNTUK TRANSFER SESUAI DENGAN TOTAL NOMINAL YANG KAMI BERIKAN..."
            className="w-full min-w-0 p-2.5 bg-neutral-50 dark:bg-neutral-800/80 border border-neutral-300 dark:border-neutral-700 rounded-xl text-xs font-bold leading-relaxed"
          />

          <label className="text-[11px] font-bold text-neutral-500 uppercase block mt-1 truncate">
            Syarat &amp; Ketentuan Nota:
          </label>
          <input
            type="text"
            value={invoice.terms || ''}
            onChange={(e) => onChange({ ...invoice, terms: e.target.value })}
            placeholder="Barang yang sudah dicetak tidak dapat dibatalkan..."
            className="w-full min-w-0 px-3 py-1.5 bg-neutral-50 dark:bg-neutral-800/80 border border-neutral-300 dark:border-neutral-700 rounded-xl text-xs"
          />
        </div>

        {/* Totals Summary */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-neutral-50 dark:bg-neutral-950/70 border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs min-w-0">
          <div className="flex justify-between items-center gap-2 text-neutral-600 dark:text-neutral-400">
            <span className="truncate">Subtotal Item:</span>
            <span className="font-mono font-bold text-neutral-900 dark:text-white shrink-0">
              {formatRupiah(invoice.subtotal)}
            </span>
          </div>

          <div className="flex justify-between items-center gap-2">
            <span className="text-neutral-600 dark:text-neutral-400 truncate">Diskon (Rp):</span>
            <FlexibleNumberInput
              min={0}
              step={1000}
              fallbackOnBlur={0}
              value={invoice.discountTotal}
              onValueChange={(val) =>
                updateInvoiceWithTotals({ discountTotal: val })
              }
              placeholder="0"
              ariaLabel="Diskon total rupiah"
              className="w-28 max-w-[50%] px-2 py-1 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono tabular-nums font-bold text-right text-xs shrink-0 focus:outline-hidden focus:border-red-500"
            />
          </div>

          <div className="flex justify-between items-center gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-neutral-600 dark:text-neutral-400">PPN:</span>
              <button
                type="button"
                onClick={() =>
                  updateInvoiceWithTotals({ taxPercent: invoice.taxPercent === 11 ? 0 : 11 })
                }
                className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                  invoice.taxPercent > 0
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 border-neutral-300 dark:border-neutral-700'
                }`}
              >
                {invoice.taxPercent > 0 ? 'PPN 11% (ON)' : 'PPN 0% (OFF)'}
              </button>
            </div>
            <span className="font-mono text-neutral-700 dark:text-neutral-300 font-semibold shrink-0">
              +{formatRupiah(invoice.taxAmount)}
            </span>
          </div>

          <div className="pt-2 border-t-2 border-neutral-300 dark:border-neutral-700 flex justify-between items-center gap-2 text-sm font-black">
            <span className="text-neutral-900 dark:text-white uppercase tracking-wider truncate">
              TOTAL AKHIR:
            </span>
            <span className="text-base sm:text-lg font-mono text-red-600 dark:text-red-400 shrink-0">
              {formatRupiah(invoice.grandTotal)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
