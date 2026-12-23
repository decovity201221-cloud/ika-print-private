import React, { useState } from 'react';
import {
  X,
  Search,
  Plus,
  Edit2,
  Trash2,
  Save,
  RotateCcw,
  Layers,
  Radio,
  ShieldCheck,
  Lock,
  AlertCircle,
  SlidersHorizontal,
} from 'lucide-react';
import { CatalogItem, CustomPriceTier, ProductCategory } from '../types/invoice';
import { formatRupiah, detectFixedStandingBannerSize } from '../data/priceCatalog';
import { CatalogItemUpdate } from '../utils/database';
import { FlexibleNumberInput } from './FlexibleNumberInput';

type PricingMode = 'single' | 'standard' | 'custom';

interface StandardTierForm {
  t1_20: string;
  t21_50: string;
  t51_100: string;
  t101_250: string;
  t250plus: string;
}

interface CustomTierRowForm {
  label: string;
  minQty: string;
  maxQty: string;
  price: string;
}

const STANDARD_TIER_META: Array<{ key: keyof StandardTierForm; label: string; min: number; max?: number }> = [
  { key: 't1_20', label: '1-20', min: 1, max: 20 },
  { key: 't21_50', label: '21-50', min: 21, max: 50 },
  { key: 't51_100', label: '51-100', min: 51, max: 100 },
  { key: 't101_250', label: '>101', min: 101, max: 250 },
  { key: 't250plus', label: '>250', min: 251 },
];

interface MaterialDatabaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  catalog: CatalogItem[];
  onSaveItem: (item: Partial<CatalogItem>) => Promise<void>;
  onUpdateItem: (id: string, updates: CatalogItemUpdate) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onResetCatalog: () => Promise<void>;
}

export const MaterialDatabaseModal: React.FC<MaterialDatabaseModalProps> = ({
  isOpen,
  onClose,
  catalog,
  onSaveItem,
  onUpdateItem,
  onDeleteItem,
  onResetCatalog,
}) => {
  const [search, setSearch] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<Partial<CatalogItem>>({});
  const [pricingMode, setPricingMode] = useState<PricingMode>('single');
  const [singlePrice, setSinglePrice] = useState<string>('10000');
  const [standardTiers, setStandardTiers] = useState<StandardTierForm>({
    t1_20: '10000',
    t21_50: '10000',
    t51_100: '10000',
    t101_250: '10000',
    t250plus: '10000',
  });
  const [customTierRows, setCustomTierRows] = useState<CustomTierRowForm[]>([]);
  const [minOrderQtyInput, setMinOrderQtyInput] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const categories = [
    { id: 'ALL', label: 'Semua Kategori' },
    { id: 'Document', label: 'Document (A3+ Offset)' },
    { id: 'Outdoor', label: 'Outdoor (Spanduk/Banner)' },
    { id: 'Indoor', label: 'Indoor (Roll 120cm / 100cm)' },
    { id: 'Finishing', label: 'Finishing & Cutting' },
    { id: 'Lain-Lain', label: 'Lain-Lain (Design, DTF, Ganci, Nota)' },
  ];

  const filtered = catalog.filter((item) => {
    const matchCat = selectedCategory === 'ALL' || item.category === selectedCategory;
    const s = search.toLowerCase().trim();
    const matchSearch =
      !s ||
      item.name.toLowerCase().includes(s) ||
      (item.description && item.description.toLowerCase().includes(s)) ||
      (item.printMode && item.printMode.toLowerCase().includes(s)) ||
      item.category.toLowerCase().includes(s);
    return matchCat && matchSearch;
  });

  const standardToCustomRows = (std: StandardTierForm): CustomTierRowForm[] =>
    STANDARD_TIER_META.map((meta) => ({
      label: meta.label,
      minQty: String(meta.min),
      maxQty: meta.max !== undefined ? String(meta.max) : '',
      price: std[meta.key] || '0',
    }));

  const handleOpenAdd = () => {
    setEditingItem({
      category: 'Lain-Lain',
      name: '',
      printMode: '4/0',
      defaultUnit: 'pcs',
      basePrice: 10000,
      description: '',
    });
    setPricingMode('single');
    setSinglePrice('10000');
    setStandardTiers({
      t1_20: '10000',
      t21_50: '10000',
      t51_100: '10000',
      t101_250: '10000',
      t250plus: '10000',
    });
    setCustomTierRows([
      { label: '1-20', minQty: '1', maxQty: '20', price: '10000' },
      { label: '21-50', minQty: '21', maxQty: '50', price: '9000' },
      { label: '>50', minQty: '51', maxQty: '', price: '8000' },
    ]);
    setMinOrderQtyInput('');
    setFormError(null);
    setIsEditing(true);
  };

  const handleOpenEdit = (item: CatalogItem) => {
    setEditingItem({ ...item });
    setSinglePrice(String(item.basePrice ?? 0));
    setMinOrderQtyInput(item.minOrderQty ? String(item.minOrderQty) : '');
    setFormError(null);

    if (item.customTiers && item.customTiers.length > 0) {
      setPricingMode('custom');
      setCustomTierRows(
        item.customTiers.map((ct) => ({
          label: ct.label,
          minQty: String(ct.minQty),
          maxQty: ct.maxQty !== undefined && ct.maxQty !== null ? String(ct.maxQty) : '',
          price: String(ct.price),
        }))
      );
      const base = String(item.basePrice ?? 0);
      setStandardTiers(
        item.tiers
          ? {
              t1_20: String(item.tiers.t1_20),
              t21_50: String(item.tiers.t21_50),
              t51_100: String(item.tiers.t51_100),
              t101_250: String(item.tiers.t101_250),
              t250plus: String(item.tiers.t250plus),
            }
          : {
              t1_20: base,
              t21_50: base,
              t51_100: base,
              t101_250: base,
              t250plus: base,
            }
      );
    } else if (item.tiers) {
      setPricingMode('standard');
      const std: StandardTierForm = {
        t1_20: String(item.tiers.t1_20),
        t21_50: String(item.tiers.t21_50),
        t51_100: String(item.tiers.t51_100),
        t101_250: String(item.tiers.t101_250),
        t250plus: String(item.tiers.t250plus),
      };
      setStandardTiers(std);
      setCustomTierRows(standardToCustomRows(std));
    } else {
      setPricingMode('single');
      const base = String(item.basePrice ?? 0);
      const std: StandardTierForm = {
        t1_20: base,
        t21_50: base,
        t51_100: base,
        t101_250: base,
        t250plus: base,
      };
      setStandardTiers(std);
      setCustomTierRows([
        { label: '1-20', minQty: '1', maxQty: '20', price: base },
        { label: '>20', minQty: '21', maxQty: '', price: base },
      ]);
    }
    setIsEditing(true);
  };

  const handleSwitchPricingMode = (nextMode: PricingMode) => {
    setFormError(null);
    if (nextMode === pricingMode) return;

    if (nextMode === 'custom') {
      if (pricingMode === 'standard') {
        setCustomTierRows(standardToCustomRows(standardTiers));
      } else if (customTierRows.length === 0) {
        const base = singlePrice || '0';
        setCustomTierRows([
          { label: '1-20', minQty: '1', maxQty: '20', price: base },
          { label: '>20', minQty: '21', maxQty: '', price: base },
        ]);
      }
    } else if (nextMode === 'standard') {
      if (pricingMode === 'single') {
        const base = singlePrice || '0';
        setStandardTiers({
          t1_20: base,
          t21_50: base,
          t51_100: base,
          t101_250: base,
          t250plus: base,
        });
      }
    } else if (nextMode === 'single') {
      if (pricingMode === 'standard') {
        setSinglePrice(standardTiers.t1_20 || singlePrice || '0');
      } else if (pricingMode === 'custom' && customTierRows.length > 0) {
        setSinglePrice(customTierRows[0].price || singlePrice || '0');
      }
    }
    setPricingMode(nextMode);
  };

  const handleConvertStandardToCustom = () => {
    setFormError(null);
    setCustomTierRows(standardToCustomRows(standardTiers));
    setPricingMode('custom');
  };

  const handleAddCustomTierRow = () => {
    setFormError(null);
    const last = customTierRows[customTierRows.length - 1];
    const prevMax = last?.maxQty ? parseInt(last.maxQty, 10) : NaN;
    const prevMin = last?.minQty ? parseInt(last.minQty, 10) : 1;
    const nextMin = !Number.isNaN(prevMax) ? prevMax + 1 : prevMin + 50;
    const nextPrice = last?.price || singlePrice || '0';

    setCustomTierRows((prev) => [
      ...prev,
      {
        label: `>${nextMin - 1}`,
        minQty: String(nextMin),
        maxQty: '',
        price: nextPrice,
      },
    ]);
  };

  const handleUpdateCustomTierRow = (
    idx: number,
    field: keyof CustomTierRowForm,
    value: string
  ) => {
    setFormError(null);
    setCustomTierRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveCustomTierRow = (idx: number) => {
    setFormError(null);
    if (customTierRows.length <= 1) {
      setFormError('Minimal harus ada 1 baris tier. Untuk 1 harga saja, pindah ke mode Harga Tunggal.');
      return;
    }
    setCustomTierRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = (editingItem.name || '').trim();
    if (!trimmedName) {
      setFormError('Nama bahan / produk wajib diisi.');
      return;
    }

    const parsedMinOrder = minOrderQtyInput.trim()
      ? Math.max(1, parseInt(minOrderQtyInput, 10) || 1)
      : undefined;

    let finalBasePrice = 0;
    let payloadTiers: CatalogItem['tiers'] | null = null;
    let payloadCustomTiers: CatalogItem['customTiers'] | null = null;

    if (pricingMode === 'single') {
      const p = parseFloat(singlePrice);
      if (Number.isNaN(p) || p < 0) {
        setFormError('Harga satuan harus berupa angka 0 atau lebih.');
        return;
      }
      finalBasePrice = Math.round(p);
    } else if (pricingMode === 'standard') {
      const parsedStd = {
        t1_20: Math.round(parseFloat(standardTiers.t1_20)),
        t21_50: Math.round(parseFloat(standardTiers.t21_50)),
        t51_100: Math.round(parseFloat(standardTiers.t51_100)),
        t101_250: Math.round(parseFloat(standardTiers.t101_250)),
        t250plus: Math.round(parseFloat(standardTiers.t250plus)),
      };
      const allValid = Object.values(parsedStd).every((v) => !Number.isNaN(v) && v >= 0);
      if (!allValid) {
        setFormError('Semua harga pada 5 kolom tier standar harus berupa angka 0 atau lebih.');
        return;
      }
      payloadTiers = parsedStd;
      finalBasePrice = parsedStd.t1_20;
    } else {
      if (customTierRows.length === 0) {
        setFormError('Tambahkan minimal 1 baris tier atau pilih mode Harga Tunggal.');
        return;
      }
      const parsedCustom: CustomPriceTier[] = [];
      for (let i = 0; i < customTierRows.length; i++) {
        const row = customTierRows[i];
        const minQty = parseInt(row.minQty, 10);
        const hasMax = row.maxQty.trim() !== '';
        const maxQty = hasMax ? parseInt(row.maxQty, 10) : undefined;
        const price = Math.round(parseFloat(row.price));

        if (Number.isNaN(minQty) || minQty < 1) {
          setFormError(`Baris tier #${i + 1}: Min Qty harus minimal 1.`);
          return;
        }
        if (hasMax && (Number.isNaN(maxQty!) || maxQty! < minQty)) {
          setFormError(`Baris tier #${i + 1}: Maks Qty harus lebih besar atau sama dengan Min Qty.`);
          return;
        }
        if (Number.isNaN(price) || price < 0) {
          setFormError(`Baris tier #${i + 1}: Harga harus berupa angka 0 atau lebih.`);
          return;
        }

        const autoLabel = hasMax ? `${minQty}-${maxQty}` : `>${minQty - 1}`;
        parsedCustom.push({
          label: row.label.trim() || autoLabel,
          minQty,
          ...(hasMax ? { maxQty } : {}),
          price,
        });
      }

      parsedCustom.sort((a, b) => a.minQty - b.minQty);
      payloadCustomTiers = parsedCustom;
      finalBasePrice = parsedCustom[0].price;
    }

    setIsSubmitting(true);
    try {
      const commonFields = {
        ...editingItem,
        name: trimmedName,
        basePrice: finalBasePrice,
        minOrderQty: parsedMinOrder,
      };

      if (editingItem.id) {
        const updatePayload: CatalogItemUpdate = {
          ...commonFields,
          tiers: payloadTiers,
          customTiers: payloadCustomTiers,
        };
        await onUpdateItem(editingItem.id, updatePayload);
        showToast(`Bahan "${trimmedName}" berhasil diperbarui & disinkronkan ke seluruh IP!`);
      } else {
        const createPayload: Partial<CatalogItem> = {
          ...commonFields,
          tiers: payloadTiers ?? undefined,
          customTiers: payloadCustomTiers ?? undefined,
        };
        await onSaveItem(createPayload);
        showToast(`Bahan "${trimmedName}" berhasil ditambahkan & disinkronkan ke seluruh IP!`);
      }
      setIsEditing(false);
    } catch (err: any) {
      console.error(err);
      setFormError('Gagal menyimpan data bahan: ' + (err?.message || 'Terjadi kesalahan.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    try {
      await onDeleteItem(id);
      showToast(`Bahan "${name}" berhasil dihapus dari seluruh IP.`);
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleReset = async () => {
    try {
      await onResetCatalog();
      showToast('Daftar bahan dan harga berhasil direset ke standar PDF!');
    } catch (err: any) {
      console.error(err);
    }
  };

  const computedPreviewBasePrice =
    pricingMode === 'single'
      ? Math.round(parseFloat(singlePrice) || 0)
      : pricingMode === 'standard'
      ? Math.round(parseFloat(standardTiers.t1_20) || 0)
      : Math.round(
          parseFloat(
            [...customTierRows].sort(
              (a, b) => (parseInt(a.minQty, 10) || 0) - (parseInt(b.minQty, 10) || 0)
            )[0]?.price || '0'
          ) || 0
        );

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-5xl bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="flex items-center justify-between px-5 py-4 bg-neutral-900 text-white shrink-0 border-b border-neutral-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center text-white shadow-xs shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black tracking-tight flex items-center gap-2 flex-wrap">
                <span>Database Daftar Bahan &amp; Harga Percetakan</span>
                <span className="px-2 py-0.5 rounded-full bg-red-950 text-red-300 text-[10px] font-mono border border-red-800">
                  {catalog.length} Produk
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 text-[10px] font-bold border border-emerald-800 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-400" />
                  <span>Admin Ika Terverifikasi</span>
                </span>
              </h2>
              <p className="text-xs text-neutral-400">
                Kelola daftar bahan, tarif cetak, finishing &amp; harga cetak banyak (tier) sesuai PDF
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenAdd}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Bahan Baru</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* REAL-TIME SYNC BANNER */}
        <div className="px-5 py-2 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-900/60 flex items-center justify-between text-xs text-emerald-900 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <Radio className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
            <span className="font-bold">Sinkronisasi Otomatis Antar Semua IP Aktif:</span>
            <span className="text-emerald-700 dark:text-emerald-400 text-[11px] hidden sm:inline">
              Setiap perubahan harga satuan atau harga tier langsung terupdate otomatis di semua perangkat.
            </span>
          </div>
          <span className="font-mono text-[10px] bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 rounded text-emerald-800 dark:text-emerald-200 font-bold shrink-0">
            Realtime Sync Active
          </span>
        </div>

        {/* SEARCH, FILTER & RESET ROW */}
        <div className="p-3.5 bg-neutral-50 dark:bg-neutral-950/80 border-b border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari Kartu TIK, LINEN, BW, JASMIN, CONCORDE, nota..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl text-xs sm:text-sm font-medium focus:outline-hidden focus:border-red-500"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 custom-scrollbar">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCategory(c.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  selectedCategory === c.id
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-neutral-600 dark:text-neutral-400 hover:text-red-600 border border-neutral-300 dark:border-neutral-700 text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap"
            title="Reset seluruh bahan ke daftar standar awal PDF"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Standar PDF</span>
          </button>
        </div>

        {/* MAIN LIST TABLE */}
        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar min-h-0">
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-neutral-400 text-xs sm:text-sm">
              Tidak ada bahan atau jasa yang cocok dengan pencarian &ldquo;{search}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filtered.map((item) => {
                const fixedBannerSize = detectFixedStandingBannerSize(
                  item.name,
                  item.fixedSizeLabel,
                  item.isFixedSizeProduct
                );
                const hasFixedRoll =
                  !fixedBannerSize &&
                  (!!item.fixedRollWidthCm ||
                    (item.category === 'Indoor' && item.defaultUnit === 'meter'));

                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-red-400 dark:hover:border-red-600 transition-colors flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="font-extrabold text-neutral-900 dark:text-white text-xs sm:text-sm leading-snug">
                            {item.name}
                          </h4>
                          <div className="flex items-center gap-x-2 gap-y-1 mt-1 flex-wrap text-[11px] text-neutral-500 dark:text-neutral-400">
                            <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                              {item.category}
                            </span>
                            {item.printMode && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-red-700 dark:text-red-400 font-semibold">
                                  Print {item.printMode}
                                </span>
                              </>
                            )}
                            {fixedBannerSize ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-amber-700 dark:text-amber-400 font-semibold inline-flex items-center gap-1">
                                  <Lock className="w-2.5 h-2.5" />
                                  Fix {fixedBannerSize}
                                </span>
                              </>
                            ) : hasFixedRoll ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-amber-700 dark:text-amber-400 font-semibold inline-flex items-center gap-1">
                                  <Lock className="w-2.5 h-2.5" />
                                  Fix {item.fixedRollWidthCm || 120} cm
                                </span>
                              </>
                            ) : null}
                            {item.minOrderQty ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-neutral-600 dark:text-neutral-300">
                                  Min {item.minOrderQty} {item.defaultUnit}
                                </span>
                              </>
                            ) : null}
                          </div>
                          {item.description && (
                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 leading-snug">
                              {item.description}
                            </p>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <span className="font-mono tabular-nums font-black text-sm sm:text-base text-red-600 dark:text-red-400 block">
                            {formatRupiah(item.basePrice)}
                          </span>
                          <span className="text-[10px] text-neutral-400 block font-sans">
                            / {item.defaultUnit}
                          </span>
                        </div>
                      </div>

                      {item.customTiers && item.customTiers.length > 0 ? (
                        <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-1">
                          <span className="text-[10px] font-semibold text-neutral-400 block">
                            Harga Cetak Banyak ({item.customTiers.length} tier)
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1 text-[10px] font-mono tabular-nums text-center">
                            {item.customTiers.map((ct, idx) => {
                              const isLast = idx === item.customTiers!.length - 1;
                              return (
                                <div
                                  key={idx}
                                  className={`px-1.5 py-1 rounded ${
                                    isLast
                                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold'
                                      : 'bg-neutral-50 dark:bg-neutral-800/70 text-neutral-700 dark:text-neutral-200'
                                  }`}
                                >
                                  <span className="block text-[9px] text-neutral-500 dark:text-neutral-400 truncate">
                                    {ct.label}
                                  </span>
                                  <span>{formatRupiah(ct.price).replace(',00', '')}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : item.tiers ? (
                        <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-1">
                          <span className="text-[10px] font-semibold text-neutral-400 block">
                            Harga Cetak Banyak (5 tier)
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1 text-[10px] font-mono tabular-nums text-center">
                            {STANDARD_TIER_META.map((meta, idx) => {
                              const isLast = idx === STANDARD_TIER_META.length - 1;
                              return (
                                <div
                                  key={meta.key}
                                  className={`px-1.5 py-1 rounded ${
                                    isLast
                                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold'
                                      : 'bg-neutral-50 dark:bg-neutral-800/70 text-neutral-700 dark:text-neutral-200'
                                  }`}
                                >
                                  <span className="block text-[9px] text-neutral-500 dark:text-neutral-400">
                                    {meta.label}
                                  </span>
                                  <span>{formatRupiah(item.tiers![meta.key]).replace(',00', '')}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}
                    </div>

                    <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(item)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-red-600" />
                        <span>Ubah / Edit Harga</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id, item.name)}
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/60 cursor-pointer"
                        title="Hapus bahan dari database (otomatis hilang di semua IP)"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* MODAL EDIT / TAMBAH BAHAN SUB-MODAL */}
        {isEditing && (
          <div className="fixed inset-0 z-70 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-xs">
            <div className="w-full max-w-2xl bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto custom-scrollbar">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800">
                <div>
                  <h3 className="font-extrabold text-base text-neutral-900 dark:text-white">
                    {editingItem.id ? 'Ubah Data Bahan & Harga' : 'Tambah Bahan Baru ke Database'}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Atur harga satuan dasar maupun seluruh perubahan harga cetak banyak (tier).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300 block mb-1">
                    Nama Bahan / Produk / Jasa *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Kartu TIK | 1/0 atau NOTA A4/F4 2 RANGKAP 1 WARNA"
                    value={editingItem.name || ''}
                    onChange={(e) => {
                      setFormError(null);
                      setEditingItem({ ...editingItem, name: e.target.value });
                    }}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded-xl font-bold text-neutral-900 dark:text-white focus:outline-hidden focus:border-red-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-neutral-700 dark:text-neutral-300 block mb-1">
                      Kategori *
                    </label>
                    <select
                      value={editingItem.category || 'Lain-Lain'}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          category: e.target.value as ProductCategory,
                        })
                      }
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded-xl font-semibold text-neutral-900 dark:text-white"
                    >
                      <option value="Document">Document (A3+ Offset)</option>
                      <option value="Outdoor">Outdoor (Spanduk/Banner)</option>
                      <option value="Indoor">Indoor (Roll 120cm / 100cm)</option>
                      <option value="Finishing">Finishing &amp; Cutting</option>
                      <option value="Lain-Lain">Lain-Lain</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-neutral-700 dark:text-neutral-300 block mb-1">
                      Print / Mode Cetak
                    </label>
                    <input
                      type="text"
                      placeholder="1/0, 1/1, 4/0, 4/4"
                      value={editingItem.printMode || ''}
                      onChange={(e) => setEditingItem({ ...editingItem, printMode: e.target.value })}
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded-xl font-mono text-neutral-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-neutral-700 dark:text-neutral-300 block mb-1">
                      Satuan *
                    </label>
                    <select
                      value={editingItem.defaultUnit || 'pcs'}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          defaultUnit: e.target.value as CatalogItem['defaultUnit'],
                        })
                      }
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded-xl font-semibold text-neutral-900 dark:text-white"
                    >
                      <option value="lembar">Lembar (A3+/A4)</option>
                      <option value="pcs">Pcs (Satuan)</option>
                      <option value="buku">Buku (Nota / Yasin)</option>
                      <option value="meter">Meter (m lari / m&sup2;)</option>
                      <option value="box">Box (Kartu Nama)</option>
                      <option value="set">Set</option>
                      <option value="rim">Rim</option>
                    </select>
                  </div>
                </div>

                {/* Sisi Roll Tetap (Fixed Roll Width) untuk Indoor / DTF */}
                {(editingItem.category === 'Indoor' || editingItem.fixedRollWidthCm !== undefined) && (
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-300 dark:border-amber-800 space-y-1.5">
                    <label className="font-bold text-amber-900 dark:text-amber-200 block text-xs flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-amber-600" />
                      <span>Ukuran Lebar Roll Tetap / Fix (cm):</span>
                    </label>
                    <div className="flex items-center gap-2 flex-wrap">
                      <FlexibleNumberInput
                        allowDecimal
                        min={1}
                        step={1}
                        fallbackOnBlur={120}
                        placeholder="120"
                        ariaLabel="Lebar roll tetap dalam cm"
                        value={editingItem.fixedRollWidthCm ?? 120}
                        onValueChange={(val) =>
                          setEditingItem({
                            ...editingItem,
                            fixedRollWidthCm: val,
                          })
                        }
                        className="w-28 px-3 py-1.5 bg-white dark:bg-neutral-900 border border-amber-400 dark:border-amber-700 rounded-lg font-mono tabular-nums font-bold text-center text-neutral-900 dark:text-white focus:outline-hidden focus:border-amber-600"
                      />
                      <span className="text-xs text-amber-800 dark:text-amber-300">
                        cm (120 cm roll 1.2m, 100 cm roll 1m, atau 35 cm DTF)
                      </span>
                    </div>
                  </div>
                )}

                {/* PRICING MODE & BULK TIER EDITOR */}
                <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                      <span className="font-extrabold text-neutral-900 dark:text-white text-xs sm:text-sm">
                        Pengaturan Harga &amp; Cetak Banyak (Tier)
                      </span>
                    </div>

                    <div className="inline-flex items-center p-1 bg-neutral-100 dark:bg-neutral-800 rounded-xl gap-1 self-start sm:self-auto">
                      {(
                        [
                          { id: 'single', label: 'Harga Tunggal' },
                          { id: 'standard', label: 'Standar 5 Tier' },
                          { id: 'custom', label: 'Tier Kustom' },
                        ] as Array<{ id: PricingMode; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSwitchPricingMode(opt.id)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                            pricingMode === opt.id
                              ? 'bg-white dark:bg-neutral-900 text-red-600 dark:text-red-400 shadow-xs'
                              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* SINGLE PRICE MODE */}
                  {pricingMode === 'single' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800">
                      <div>
                        <label className="font-bold text-neutral-700 dark:text-neutral-300 block mb-1 text-xs">
                          Harga Satuan Flat (Rp) *
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="0"
                          value={singlePrice}
                          onChange={(e) => {
                            setFormError(null);
                            setSinglePrice(e.target.value.replace(/[^\d]/g, ''));
                          }}
                          className="w-full px-3 py-2 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono tabular-nums font-bold text-red-600 dark:text-red-400 text-sm focus:outline-hidden focus:border-red-500"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-neutral-700 dark:text-neutral-300 block mb-1 text-xs">
                          Minimal Order Qty (Opsional)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="Contoh: 1, 10, 40"
                          value={minOrderQtyInput}
                          onChange={(e) =>
                            setMinOrderQtyInput(e.target.value.replace(/[^\d]/g, ''))
                          }
                          className="w-full px-3 py-2 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono tabular-nums text-sm text-neutral-900 dark:text-white focus:outline-hidden focus:border-red-500"
                        />
                      </div>
                    </div>
                  )}

                  {/* STANDARD 5-TIER MODE */}
                  {pricingMode === 'standard' && (
                    <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-neutral-600 dark:text-neutral-400">
                          Ubah seluruh harga cetak banyak per rentang jumlah (Document).
                        </span>
                        <button
                          type="button"
                          onClick={handleConvertStandardToCustom}
                          className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Ubah Rentang / Tambah &amp; Hapus Tier &rarr;
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {STANDARD_TIER_META.map((meta, idx) => (
                          <div key={meta.key} className="space-y-1">
                            <label
                              className={`block text-[11px] font-mono font-bold text-center ${
                                idx === STANDARD_TIER_META.length - 1
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-neutral-600 dark:text-neutral-400'
                              }`}
                            >
                              {meta.label}
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              placeholder="0"
                              value={standardTiers[meta.key]}
                              onChange={(e) => {
                                setFormError(null);
                                const clean = e.target.value.replace(/[^\d]/g, '');
                                setStandardTiers((prev) => ({
                                  ...prev,
                                  [meta.key]: clean,
                                }));
                              }}
                              className="w-full px-2 py-2 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono tabular-nums font-bold text-right text-xs text-neutral-900 dark:text-white focus:outline-hidden focus:border-red-500"
                            />
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800 text-[11px]">
                        <span className="text-neutral-500 dark:text-neutral-400">
                          Harga satuan dasar otomatis mengikuti tier pertama ({formatRupiah(computedPreviewBasePrice)}).
                        </span>
                        <div className="flex items-center gap-2">
                          <label className="text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                            Min Order:
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder="1"
                            value={minOrderQtyInput}
                            onChange={(e) =>
                              setMinOrderQtyInput(e.target.value.replace(/[^\d]/g, ''))
                            }
                            className="w-16 px-2 py-1 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono tabular-nums text-xs text-center text-neutral-900 dark:text-white focus:outline-hidden focus:border-red-500"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* CUSTOM DYNAMIC TIER MODE (ADD / EDIT / REMOVE) */}
                  {pricingMode === 'custom' && (
                    <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-neutral-600 dark:text-neutral-400">
                          Kosongkan <strong>Maks Qty</strong> pada baris terakhir untuk batas atas terbuka (contoh: &gt;250).
                        </span>
                        <button
                          type="button"
                          onClick={handleAddCustomTierRow}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-[11px] font-bold hover:opacity-90 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Tambah Tier</span>
                        </button>
                      </div>

                      {/* Header row */}
                      <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-1 text-[10px] font-semibold text-neutral-500 dark:text-neutral-400">
                        <span className="col-span-3">Label Rentang</span>
                        <span className="col-span-2 text-right">Min Qty</span>
                        <span className="col-span-2 text-right">Maks Qty</span>
                        <span className="col-span-4 text-right">Harga Satuan (Rp)</span>
                        <span className="col-span-1 text-center">Hapus</span>
                      </div>

                      <div className="space-y-2">
                        {customTierRows.map((row, idx) => (
                          <div
                            key={idx}
                            className="grid grid-cols-12 gap-2 items-center p-2 sm:p-0 rounded-lg bg-white sm:bg-transparent dark:bg-neutral-900 sm:dark:bg-transparent border border-neutral-200 sm:border-0 dark:border-neutral-800"
                          >
                            <div className="col-span-6 sm:col-span-3">
                              <span className="block sm:hidden text-[10px] text-neutral-400 mb-0.5">
                                Label Rentang
                              </span>
                              <input
                                type="text"
                                placeholder="Contoh: 1-20"
                                value={row.label}
                                onChange={(e) =>
                                  handleUpdateCustomTierRow(idx, 'label', e.target.value)
                                }
                                className="w-full px-2.5 py-1.5 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono text-xs text-neutral-900 dark:text-white focus:outline-hidden focus:border-red-500"
                              />
                            </div>

                            <div className="col-span-3 sm:col-span-2">
                              <span className="block sm:hidden text-[10px] text-neutral-400 mb-0.5">
                                Min
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                placeholder="1"
                                value={row.minQty}
                                onChange={(e) =>
                                  handleUpdateCustomTierRow(
                                    idx,
                                    'minQty',
                                    e.target.value.replace(/[^\d]/g, '')
                                  )
                                }
                                className="w-full px-2 py-1.5 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono tabular-nums text-xs text-right text-neutral-900 dark:text-white focus:outline-hidden focus:border-red-500"
                              />
                            </div>

                            <div className="col-span-3 sm:col-span-2">
                              <span className="block sm:hidden text-[10px] text-neutral-400 mb-0.5">
                                Maks
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                placeholder="Ke atas"
                                value={row.maxQty}
                                onChange={(e) =>
                                  handleUpdateCustomTierRow(
                                    idx,
                                    'maxQty',
                                    e.target.value.replace(/[^\d]/g, '')
                                  )
                                }
                                className="w-full px-2 py-1.5 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono tabular-nums text-xs text-right text-neutral-900 dark:text-white focus:outline-hidden focus:border-red-500"
                              />
                            </div>

                            <div className="col-span-10 sm:col-span-4">
                              <span className="block sm:hidden text-[10px] text-neutral-400 mb-0.5">
                                Harga Satuan (Rp)
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                placeholder="0"
                                value={row.price}
                                onChange={(e) =>
                                  handleUpdateCustomTierRow(
                                    idx,
                                    'price',
                                    e.target.value.replace(/[^\d]/g, '')
                                  )
                                }
                                className="w-full px-2.5 py-1.5 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono tabular-nums font-bold text-xs text-right text-red-600 dark:text-red-400 focus:outline-hidden focus:border-red-500"
                              />
                            </div>

                            <div className="col-span-2 sm:col-span-1 flex justify-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveCustomTierRow(idx)}
                                className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/60 cursor-pointer"
                                title="Hapus baris tier ini"
                                aria-label="Hapus baris tier ini"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800 text-[11px]">
                        <span className="text-neutral-500 dark:text-neutral-400">
                          Harga dasar otomatis mengikuti tier terkecil ({formatRupiah(computedPreviewBasePrice)}).
                        </span>
                        <div className="flex items-center gap-2">
                          <label className="text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                            Min Order:
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder="1"
                            value={minOrderQtyInput}
                            onChange={(e) =>
                              setMinOrderQtyInput(e.target.value.replace(/[^\d]/g, ''))
                            }
                            className="w-16 px-2 py-1 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono tabular-nums text-xs text-center text-neutral-900 dark:text-white focus:outline-hidden focus:border-red-500"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300 block mb-1">
                    Keterangan (misal: MINIMAL 50 PCS / MINIMAL 10 BUKU)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Contoh: MINIMAL 10 BUKU atau UKURAN 35CM FIXED..."
                    value={editingItem.description || ''}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, description: e.target.value })
                    }
                    className="w-full p-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-white focus:outline-hidden focus:border-red-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200 dark:border-neutral-800">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs shadow-md cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Save className="w-4 h-4" />
                    <span>Simpan &amp; Sinkronkan ke Semua IP</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* TOAST */}
        {toast && (
          <div className="fixed bottom-6 right-6 z-80 bg-neutral-900 text-white px-4 py-2.5 rounded-xl shadow-2xl border border-neutral-700 text-xs font-bold animate-in fade-in flex items-center gap-2">
            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            <span>{toast}</span>
          </div>
        )}
      </div>
    </div>
  );
};

