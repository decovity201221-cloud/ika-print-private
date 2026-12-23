import React, { useState } from 'react';
import { Search, Plus, Check, BookOpen, Layers, Lock } from 'lucide-react';
import { CatalogItem } from '../types/invoice';
import { PRICE_CATALOG, formatRupiah, detectFixedStandingBannerSize } from '../data/priceCatalog';

interface PriceCatalogTabProps {
  onSelectItem: (item: CatalogItem) => void;
  catalog?: CatalogItem[];
  onOpenMaterialDb?: () => void;
}

export const PriceCatalogTab: React.FC<PriceCatalogTabProps> = ({
  onSelectItem,
  catalog,
  onOpenMaterialDb,
}) => {
  const [search, setSearch] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [addedItemIds, setAddedItemIds] = useState<Record<string, boolean>>({});

  const activeCatalog = catalog && catalog.length > 0 ? catalog : PRICE_CATALOG;

  const categories = [
    { id: 'ALL', label: 'Semua Kategori' },
    { id: 'Document', label: '1. Document (A3+ Offset & Stiker)' },
    { id: 'Outdoor', label: '2. Outdoor (Spanduk/Banner/Flexy)' },
    { id: 'Indoor', label: '3. Indoor (Roll 120cm & 100cm Fix)' },
    { id: 'Finishing', label: '4. Finishing & Cutting' },
    { id: 'Lain-Lain', label: '5. Lain-Lain (Design, DTF, Ganci, Pin, Nota)' },
  ];

  const filtered = activeCatalog.filter((item) => {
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

  const handleAdd = (item: CatalogItem) => {
    onSelectItem(item);
    setAddedItemIds((prev) => ({ ...prev, [item.id]: true }));
    setTimeout(() => {
      setAddedItemIds((prev) => ({ ...prev, [item.id]: false }));
    }, 1500);
  };

  return (
    <div className="space-y-4 text-xs sm:text-sm">
      {/* HEADER & SEARCH */}
      <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[var(--color-text-primary)] flex items-center gap-2 tracking-tight">
            <BookOpen className="w-5 h-5 text-[var(--color-accent)] shrink-0" />
            <span>Katalog Daftar Harga Percetakan ({activeCatalog.length} Produk)</span>
          </h2>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            Tarif cetak Document A3+, Outdoor Banner, Indoor Meteran Roll, Jasa Finishing, dan Kategori Lain-Lain
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          {onOpenMaterialDb && (
            <button
              type="button"
              onClick={onOpenMaterialDb}
              className="flex items-center gap-1.5 px-3 py-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] hover:bg-neutral-200/70 dark:hover:bg-neutral-800 text-[var(--color-text-primary)] font-semibold text-xs transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Layers className="w-4 h-4" />
              <span>Kelola Harga Bahan</span>
            </button>
          )}
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari bahan, design/edit, DTF, ganci, nota..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-[var(--color-surface-elevated)] border border-[var(--color-border)] rounded-md text-xs sm:text-sm font-medium focus:outline-hidden focus:border-red-600"
            />
          </div>
        </div>
      </div>

      {/* CATEGORY FILTER TABS */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelectedCategory(c.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
              selectedCategory === c.id
                ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                : 'bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-neutral-100 dark:hover:bg-neutral-800'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* PRODUCT GRID / LIST */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filtered.map((item) => {
          const isAdded = addedItemIds[item.id];
          const fixedBannerSize = detectFixedStandingBannerSize(
            item.name,
            item.fixedSizeLabel,
            item.isFixedSizeProduct
          );
          const hasFixedRoll =
            !fixedBannerSize &&
            (!!item.fixedRollWidthCm ||
              (item.category === 'Indoor' && item.defaultUnit === 'meter'));
          const fixedWidth =
            item.fixedRollWidthCm ||
            (item.name.includes('1,5') ? 150 : item.name.includes('1 x 1') ? 100 : 120);

          return (
            <div
              key={item.id}
              className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-4 hover:border-red-500/70 transition-colors flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-bold text-[var(--color-text-primary)] text-xs sm:text-sm leading-snug">
                      {item.name}
                    </h3>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap text-[11px] text-[var(--color-text-muted)]">
                      <span>{item.category}</span>
                      {fixedBannerSize ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            <span>Ukuran Fix: {fixedBannerSize}</span>
                          </span>
                        </>
                      ) : hasFixedRoll ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            <span>Ukuran Fix: {fixedWidth} cm</span>
                          </span>
                        </>
                      ) : null}
                      {item.printMode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[var(--color-text-secondary)]">
                            Print {item.printMode}
                          </span>
                        </>
                      )}
                      {item.description && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{item.description}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-mono font-black tabular-nums text-sm sm:text-base text-red-600 dark:text-red-400 block">
                      {formatRupiah(item.basePrice)}
                    </span>
                    <span className="text-[10px] text-neutral-400 block">/ {item.defaultUnit}</span>
                  </div>
                </div>

                {item.customTiers && item.customTiers.length > 0 ? (
                  <div
                    className={`pt-2 border-t border-neutral-100 dark:border-neutral-800 text-[10px] font-mono tabular-nums grid gap-1 text-center ${
                      item.customTiers.length === 1
                        ? 'grid-cols-1'
                        : item.customTiers.length === 2
                        ? 'grid-cols-2'
                        : item.customTiers.length === 3
                        ? 'grid-cols-3'
                        : item.customTiers.length === 4
                        ? 'grid-cols-2 sm:grid-cols-4'
                        : item.customTiers.length === 5
                        ? 'grid-cols-2 sm:grid-cols-5'
                        : 'grid-cols-2 sm:grid-cols-3'
                    }`}
                  >
                    {item.customTiers.map((ct, idx) => {
                      const isLast = idx === item.customTiers!.length - 1;
                      return (
                        <div
                          key={idx}
                          className={
                            isLast
                              ? 'min-w-0 bg-emerald-50 dark:bg-emerald-950/60 p-1 rounded border border-emerald-300 dark:border-emerald-800'
                              : 'min-w-0 bg-neutral-50 dark:bg-neutral-800/60 p-1 rounded'
                          }
                        >
                          <span
                            className={
                              isLast
                                ? 'text-emerald-600 block text-[9px] font-bold truncate'
                                : 'text-neutral-400 block text-[9px] truncate'
                            }
                            title={ct.label}
                          >
                            {ct.label}
                          </span>
                          <strong
                            className={
                              isLast
                                ? 'text-emerald-700 dark:text-emerald-300 font-bold tabular-nums'
                                : 'text-neutral-800 dark:text-neutral-200 tabular-nums'
                            }
                          >
                            {formatRupiah(ct.price).replace(',00', '')}
                          </strong>
                        </div>
                      );
                    })}
                  </div>
                ) : item.tiers ? (
                  <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 text-[10px] font-mono tabular-nums grid grid-cols-2 sm:grid-cols-5 gap-1 text-center">
                    <div className="min-w-0 bg-neutral-50 dark:bg-neutral-800/60 p-1 rounded">
                      <span className="text-neutral-400 block text-[9px]">1-20</span>
                      <strong className="text-neutral-800 dark:text-neutral-200">
                        {formatRupiah(item.tiers.t1_20).replace(',00', '')}
                      </strong>
                    </div>
                    <div className="min-w-0 bg-neutral-50 dark:bg-neutral-800/60 p-1 rounded">
                      <span className="text-neutral-400 block text-[9px]">21-50</span>
                      <strong className="text-neutral-800 dark:text-neutral-200">
                        {formatRupiah(item.tiers.t21_50).replace(',00', '')}
                      </strong>
                    </div>
                    <div className="min-w-0 bg-neutral-50 dark:bg-neutral-800/60 p-1 rounded">
                      <span className="text-neutral-400 block text-[9px]">51-100</span>
                      <strong className="text-neutral-800 dark:text-neutral-200">
                        {formatRupiah(item.tiers.t51_100).replace(',00', '')}
                      </strong>
                    </div>
                    <div className="min-w-0 bg-neutral-50 dark:bg-neutral-800/60 p-1 rounded">
                      <span className="text-neutral-400 block text-[9px]">&gt;101</span>
                      <strong className="text-neutral-800 dark:text-neutral-200">
                        {formatRupiah(item.tiers.t101_250).replace(',00', '')}
                      </strong>
                    </div>
                    <div className="min-w-0 bg-emerald-50 dark:bg-emerald-950/60 p-1 rounded border border-emerald-300 dark:border-emerald-800">
                      <span className="text-emerald-600 block text-[9px] font-bold">&gt;250</span>
                      <strong className="text-emerald-700 dark:text-emerald-300 font-bold">
                        {formatRupiah(item.tiers.t250plus).replace(',00', '')}
                      </strong>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleAdd(item)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-bold text-xs transition-all shadow-xs cursor-pointer ${
                    isAdded
                      ? 'bg-emerald-600 text-white'
                      : 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:bg-neutral-800'
                  }`}
                >
                  {isAdded ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Ditambahkan ke Faktur</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Masukkan ke Faktur</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
