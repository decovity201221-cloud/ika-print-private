import React, { useState } from 'react';
import {
  Search,
  Eye,
  Trash2,
  CheckCircle2,
  Coins,
  TrendingUp,
  FileSpreadsheet,
  Plus,
} from 'lucide-react';
import { Invoice, InvoiceStats } from '../types/invoice';
import { formatRupiah } from '../data/priceCatalog';

interface InvoiceHistoryTableProps {
  invoices: Invoice[];
  stats: InvoiceStats;
  selectedInvoiceId?: string;
  onSelectInvoice: (invoice: Invoice) => void;
  onDeleteInvoice: (id: string) => Promise<void>;
  onDeleteMultipleInvoices?: (ids: string[]) => Promise<void>;
  onDeleteAllInvoices?: () => Promise<void>;
  onNewInvoice: () => void;
  isLoading: boolean;
}

export const InvoiceHistoryTable: React.FC<InvoiceHistoryTableProps> = ({
  invoices,
  stats,
  selectedInvoiceId,
  onSelectInvoice,
  onDeleteInvoice,
  onDeleteMultipleInvoices,
  onDeleteAllInvoices,
  onNewInvoice,
  isLoading,
}) => {
  const [search, setSearch] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    type: 'multiple' | 'all' | 'single';
    count: number;
    targetId?: string;
    targetNum?: string;
  }>({ open: false, type: 'multiple', count: 0 });
  const [isProcessingDelete, setIsProcessingDelete] = useState<boolean>(false);

  const filteredInvoices = invoices.filter((inv) => {
    const s = search.toLowerCase().trim();
    return (
      !s ||
      inv.invoiceNumber.toLowerCase().includes(s) ||
      (inv.customerName && inv.customerName.toLowerCase().includes(s)) ||
      (inv.items && inv.items.some((it) => it.name.toLowerCase().includes(s)))
    );
  });

  const allFilteredSelected =
    filteredInvoices.length > 0 &&
    filteredInvoices.every((inv) => selectedIds.includes(inv.id));

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredIdSet = new Set(filteredInvoices.map((i) => i.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredIdSet.has(id)));
    } else {
      const combined = new Set([...selectedIds, ...filteredInvoices.map((i) => i.id)]);
      setSelectedIds(Array.from(combined));
    }
  };

  const toggleSelectOne = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleExecuteDelete = async () => {
    setIsProcessingDelete(true);
    try {
      if (confirmModal.type === 'single' && confirmModal.targetId) {
        await onDeleteInvoice(confirmModal.targetId);
        setSelectedIds((prev) => prev.filter((i) => i !== confirmModal.targetId));
      } else if (confirmModal.type === 'multiple') {
        if (onDeleteMultipleInvoices) {
          await onDeleteMultipleInvoices(selectedIds);
        } else {
          for (const id of selectedIds) {
            await onDeleteInvoice(id);
          }
        }
        setSelectedIds([]);
      } else if (confirmModal.type === 'all') {
        if (onDeleteAllInvoices) {
          await onDeleteAllInvoices();
        } else {
          for (const inv of invoices) {
            await onDeleteInvoice(inv.id);
          }
        }
        setSelectedIds([]);
      }
    } finally {
      setIsProcessingDelete(false);
      setConfirmModal({ open: false, type: 'multiple', count: 0 });
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'No Faktur',
      'Tanggal',
      'Total Tagihan',
      'Jumlah Item',
    ];
    const rows = filteredInvoices.map((inv) => [
      inv.invoiceNumber,
      inv.date,
      inv.grandTotal,
      inv.items.length,
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Riwayat_Faktur_IkaPrint_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* 1. TOP STATS STRIP (Single-elevation hairline surface) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-[var(--color-border)]">
        <div className="p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs text-[var(--color-text-muted)] font-medium block">
              Total Omset Faktur
            </span>
            <span className="text-lg font-bold text-[var(--color-text-primary)] font-mono tabular-nums truncate block mt-0.5">
              {formatRupiah(stats.totalRevenue)}
            </span>
          </div>
          <Coins className="w-5 h-5 text-[var(--color-text-muted)] shrink-0" />
        </div>

        <div className="p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs text-[var(--color-text-muted)] font-medium block">
              Transaksi Tercatat
            </span>
            <span className="text-lg font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums truncate block mt-0.5">
              {invoices.length} Transaksi
            </span>
          </div>
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
        </div>

        <div className="p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs text-[var(--color-text-muted)] font-medium block">
              Total Faktur Diterbitkan
            </span>
            <span className="text-lg font-bold text-[var(--color-text-primary)] font-mono tabular-nums truncate block mt-0.5">
              {stats.totalInvoices} Faktur
            </span>
          </div>
          <TrendingUp className="w-5 h-5 text-[var(--color-text-muted)] shrink-0" />
        </div>
      </div>

      {/* 2. FILTER & SEARCH TOOLBAR */}
      <div className="bg-[var(--color-surface)] p-3 rounded-lg border border-[var(--color-border)] flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari No. Faktur atau Nama Produk..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-neutral-100 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded-xl text-xs sm:text-sm font-medium focus:outline-hidden focus:border-red-500"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmModal({ open: true, type: 'multiple', count: selectedIds.length })}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
              title="Hapus semua faktur yang dicentang"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Terpilih ({selectedIds.length})</span>
            </button>
          )}
          {invoices.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmModal({ open: true, type: 'all', count: invoices.length })}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-100 hover:bg-red-50 hover:text-red-700 dark:bg-neutral-800 dark:hover:bg-red-950/60 dark:hover:text-red-300 text-neutral-600 dark:text-neutral-400 border border-neutral-300 dark:border-neutral-700 text-xs font-bold transition-colors cursor-pointer"
              title="Hapus seluruh riwayat faktur di database"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Semua</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 border border-neutral-300 dark:border-neutral-700 text-xs font-bold transition-colors cursor-pointer"
            title="Download riwayat faktur ke file CSV Excel"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={onNewInvoice}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Faktur Baru</span>
          </button>
        </div>
      </div>

      {/* 3. INVOICES TABLE */}
      <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-neutral-100 dark:bg-neutral-800/80 text-neutral-600 dark:text-neutral-400 font-extrabold uppercase text-[11px] tracking-wider border-b border-neutral-200 dark:border-neutral-700">
                <th className="py-3 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAllFiltered}
                    className="w-4 h-4 rounded text-red-600 cursor-pointer accent-red-600"
                    title={allFilteredSelected ? 'Batalkan pilihan semua' : 'Pilih semua faktur'}
                  />
                </th>
                <th className="py-3 px-4">No. Faktur</th>
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4">Item Pesanan</th>
                <th className="py-3 px-4 text-right">Total Tagihan</th>
                <th className="py-3 px-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 font-medium">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-neutral-400">
                    <span className="w-6 h-6 border-2 border-red-600 border-t-transparent rounded-full animate-spin inline-block mr-2" />
                    <span>Memuat riwayat faktur...</span>
                  </td>
                </tr>
              ) : filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-neutral-400">
                    Tidak ada faktur yang sesuai dengan pencarian.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => {
                  const isSelected = inv.id === selectedInvoiceId;
                  const isChecked = selectedIds.includes(inv.id);
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => onSelectInvoice(inv)}
                      className={`hover:bg-neutral-50 dark:hover:bg-neutral-850 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-red-50/70 dark:bg-red-950/40 ring-1 ring-red-500'
                          : isChecked
                          ? 'bg-amber-50/50 dark:bg-amber-950/20'
                          : ''
                      }`}
                    >
                      <td
                        className="py-3.5 px-3 text-center"
                        onClick={(e) => toggleSelectOne(inv.id, e)}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => toggleSelectOne(inv.id, e as any)}
                          className="w-4 h-4 rounded text-red-600 cursor-pointer accent-red-600"
                        />
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-neutral-900 dark:text-white">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3.5 px-4 text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                        {inv.date}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 max-w-sm text-xs">
                          <span className="font-mono tabular-nums font-semibold text-[var(--color-text-secondary)] whitespace-nowrap">
                            {inv.items.length} Item
                          </span>
                          <span className="text-[var(--color-text-muted)]" aria-hidden="true">·</span>
                          <span className="text-[var(--color-text-muted)] truncate">
                            {inv.items[0]?.name || '-'}
                            {inv.items.length > 1 ? ` (+${inv.items.length - 1})` : ''}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[var(--color-text-primary)] whitespace-nowrap">
                        {formatRupiah(inv.grandTotal)}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div
                          className="flex items-center justify-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {/* View Preview */}
                          <button
                            type="button"
                            onClick={() => onSelectInvoice(inv)}
                            className="p-1.5 rounded-lg text-neutral-500 hover:text-red-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                            title="Buka Pratinjau Lembar Faktur"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* Delete */}
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmModal({
                                open: true,
                                type: 'single',
                                count: 1,
                                targetId: inv.id,
                                targetNum: inv.invoiceNumber,
                              })
                            }
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/60 cursor-pointer"
                            title="Hapus Faktur dari Database"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CONFIRMATION MODAL */}
      {confirmModal.open && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-md w-full p-5 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950/80 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-neutral-900 dark:text-white">
                  {confirmModal.type === 'all'
                    ? 'Hapus Semua Riwayat Faktur?'
                    : confirmModal.type === 'single'
                    ? `Hapus Faktur ${confirmModal.targetNum}?`
                    : `Hapus ${confirmModal.count} Faktur Terpilih?`}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  {confirmModal.type === 'all'
                    ? `Apakah Anda yakin ingin menghapus seluruh ${confirmModal.count} data faktur di database? Semua riwayat transaksi akan dihapus permanen.`
                    : confirmModal.type === 'single'
                    ? `Apakah Anda yakin ingin menghapus faktur ${confirmModal.targetNum} dari database?`
                    : `Apakah Anda yakin ingin menghapus ${confirmModal.count} faktur yang dipilih dari database? Tindakan ini tidak dapat dibatalkan.`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setConfirmModal({ open: false, type: 'multiple', count: 0 })}
                disabled={isProcessingDelete}
                className="px-4 py-2 rounded-xl text-xs font-bold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleExecuteDelete}
                disabled={isProcessingDelete}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white shadow-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                {isProcessingDelete ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Ya, Hapus Sekarang</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
