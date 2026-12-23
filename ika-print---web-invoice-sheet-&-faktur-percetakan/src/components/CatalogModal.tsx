import React, { useState } from 'react';
import { X, Search, Plus, Check, Layers, Lock } from 'lucide-react';
import { CatalogItem } from '../types/invoice';
import { PRICE_CATALOG, formatRupiah, detectFixedStandingBannerSize } from '../data/priceCatalog';

interface CatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectItem: (item: CatalogItem) => void;
  catalog?: CatalogItem[];
}

export const CatalogModal: React.FC<CatalogModalProps> = ({
  isOpen,
  onClose,
  onSelectItem,
  catalog,
}) => {
  const [search, setSearch] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [addedItemIds, setAddedItemIds] = useState<Record<string, boolean>>({});

  if (!isOpen) return null;

  const activeCatalog = catalog && catalog.length > 0 ? catalog : PRICE_CATALOG;

  const categories: Array<{ id: string; label: string }> = [
    { id: 'ALL', label: 'Semua Kategori' },
    { id: 'Document', label: 'Document (A3+ Offset)' },
    { id: 'Outdoor', label: 'Outdoor (Spanduk/Banner)' },
    { id: 'Indoor', label: 'Indoor (Roll 120cm / 100cm)' },
    { id: 'Finishing', label: 'Finishing & Cutting' },
    { id: 'Lain-Lain', label: 'Lain-Lain (Design, DTF, Ganci, Nota)' },
  ];

  const filteredItems = activeCatalog.filter((item) => {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-4xl bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden my-auto max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="flex items-center justify-between px-5 py-4 bg-neutral-900 text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center text-white">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold tracking-tight">
                Katalog Harga Resmi Percetakan ({activeCatalog.length} Produk)
              </h3>
              <p className="text-[11px] text-neutral-400">
                Pilih produk cetak Document A3+, Outdoor Banner, Indoor Roll Fixed, Jasa Finishing, atau Lain-Lain
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup katalog harga"
            title="Tutup katalog harga"
            className="p-1.5 text-neutral-400 hover:text-white rounded-md hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* SEARCH & CATEGORY FILTER */}
        <div className="p-4 bg-neutral-50 dark:bg-neutral-950/80 border-b border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row gap-2.5 shrink-0">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nama bahan, design/edit, DTF, gantungan kunci, pin, nota, stiker, banner..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
              className="w-full pl-9 pr-3 py-2 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl text-xs sm:text-sm font-medium focus:outline-hidden focus:border-red-500"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 custom-scrollbar">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-red-600 text-white'
                    : 'bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* LIST OF PRODUCTS */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 custom-scrollbar min-h-0">
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center text-neutral-400 text-xs sm:text-sm">
              Tidak ada produk yang cocok dengan pencarian &ldquo;{search}&rdquo;.
            </div>
          ) : (
            filteredItems.map((item) => {
              const isRecentlyAdded = addedItemIds[item.id];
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
                  className="p-3.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-red-400 dark:hover:border-red-700 transition-all flex items-center justify-between gap-3 shadow-2xs"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                      <span className="font-bold text-[var(--color-text-primary)] text-xs sm:text-sm">
                        {item.name}
                      </span>
                      <span className="text-[var(--color-text-muted)]" aria-hidden="true">·</span>
                      <span className="text-[var(--color-text-muted)]">{item.category}</span>
                      {fixedBannerSize ? (
                        <>
                          <span className="text-[var(--color-text-muted)]" aria-hidden="true">·</span>
                          <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            <span>Ukuran Fix: {fixedBannerSize}</span>
                          </span>
                        </>
                      ) : hasFixedRoll ? (
                        <>
                          <span className="text-[var(--color-text-muted)]" aria-hidden="true">·</span>
                          <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            <span>Ukuran Fix: {fixedWidth} cm</span>
                          </span>
                        </>
                      ) : null}
                      {item.printMode && (
                        <>
                          <span className="text-[var(--color-text-muted)]" aria-hidden="true">·</span>
                          <span className="font-mono text-[var(--color-text-secondary)]">
                            Print {item.printMode}
                          </span>
                        </>
                      )}
                      {item.description && (
                        <>
                          <span className="text-[var(--color-text-muted)]" aria-hidden="true">·</span>
                          <span className="text-[var(--color-text-muted)]">{item.description}</span>
                        </>
                      )}
                    </div>

                    {item.customTiers && item.customTiers.length > 0 ? (
                      <div className="flex items-center gap-1.5 pt-1 text-[10px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400 flex-wrap">
                        <span className="font-sans font-bold text-neutral-400">Harga Cetak Banyak:</span>
                        {item.customTiers.map((ct, idx) => (
                          <span
                            key={idx}
                            className={`px-1.5 py-0.5 rounded ${
                              idx === item.customTiers!.length - 1
                                ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold'
                                : 'bg-neutral-100 dark:bg-neutral-800'
                            }`}
                          >
                            {ct.label}: {formatRupiah(ct.price)}
                          </span>
                        ))}
                      </div>
                    ) : item.tiers ? (
                      <div className="flex items-center gap-1.5 pt-1 text-[10px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400 flex-wrap">
                        <span className="font-sans font-bold text-neutral-400">Harga Cetak Banyak:</span>
                        <span className="bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">
                          1-20: {formatRupiah(item.tiers.t1_20)}
                        </span>
                        <span className="bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">
                          21-50: {formatRupiah(item.tiers.t21_50)}
                        </span>
                        <span className="bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">
                          51-100: {formatRupiah(item.tiers.t51_100)}
                        </span>
                        <span className="bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">
                          &gt;101: {formatRupiah(item.tiers.t101_250)}
                        </span>
                        <span className="bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded font-bold">
                          &gt;250: {formatRupiah(item.tiers.t250plus)}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <span className="text-[10px] text-neutral-400 block">Harga Satuan:</span>
                      <span className="font-mono font-black tabular-nums text-red-600 dark:text-red-400 text-xs sm:text-sm">
                        {formatRupiah(item.basePrice)}
                      </span>
                      <span className="text-[10px] text-neutral-400 block font-sans">
                        / {item.defaultUnit}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAdd(item)}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer ${
                        isRecentlyAdded
                          ? 'bg-emerald-600 text-white'
                          : 'bg-red-600 hover:bg-red-700 text-white'
                      }`}
                    >
                      {isRecentlyAdded ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Ditambahkan</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Tambah</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* FOOTER */}
        <div className="px-5 py-3 bg-neutral-100 dark:bg-neutral-950 border-t border-neutral-200 dark:border-neutral-800 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 rounded-xl text-xs font-bold hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            Selesai &amp; Tutup Katalog
          </button>
        </div>
      </div>
    </div>
  );
};
