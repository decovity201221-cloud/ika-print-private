import React from 'react';
import {
  FileText,
  Clock,
  BookOpen,
  Camera,
  Sun,
  Moon,
  Check,
  Printer,
  Lock,
  ShieldCheck,
  LogOut,
  Palette,
} from 'lucide-react';
import { Invoice } from '../types/invoice';
import { formatRupiah } from '../data/priceCatalog';
import { IkaPrintLogo } from './IkaPrintLogo';

interface InvoiceTopBarProps {
  activeTab: 'editor' | 'history' | 'catalog';
  onTabChange: (tab: 'editor' | 'history' | 'catalog') => void;
  activeInvoice: Invoice;
  invoiceCount: number;
  materialCount?: number;
  isDark: boolean;
  onToggleTheme: () => void;
  onCopyScreenshot: () => void;
  isCapturingScreenshot: boolean;
  screenshotCopied: boolean;
  onPrint: () => void;
  onOpenTutorial: () => void;
  onOpenMaterialDb: () => void;
  onOpenDesignHumanizer?: () => void;
  isAdminLoggedIn?: boolean;
  onAdminLogout?: () => void;
}

export const InvoiceTopBar: React.FC<InvoiceTopBarProps> = ({
  activeTab,
  onTabChange,
  activeInvoice,
  invoiceCount,
  materialCount,
  isDark,
  onToggleTheme,
  onCopyScreenshot,
  isCapturingScreenshot,
  screenshotCopied,
  onPrint,
  onOpenTutorial,
  onOpenMaterialDb,
  onOpenDesignHumanizer,
  isAdminLoggedIn = false,
  onAdminLogout,
}) => {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-[var(--color-border)] bg-[var(--color-surface)] transition-colors duration-150 shrink-0">
      <div className="w-full px-3 sm:px-4 py-2">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
          {/* ZONE 1: BRAND & PRIMARY NAVIGATION */}
          <div className="flex flex-wrap items-center gap-4 min-w-0">
            <div className="flex items-center gap-2.5 shrink-0">
              <IkaPrintLogo
                className="h-8 w-auto"
                showTagline={false}
                variant={isDark ? 'dark' : 'light'}
              />
              <div className="hidden sm:block">
                <h1 className="text-sm font-extrabold text-[var(--color-text-primary)] tracking-tight leading-none whitespace-nowrap">
                  Ika Print
                  <span className="font-normal text-[var(--color-text-muted)]"> · Invoice Sheet</span>
                </h1>
              </div>
            </div>

            {/* Primary Navigation Tabs */}
            <nav
              aria-label="Navigasi utama"
              className="flex items-center gap-1 overflow-x-auto custom-scrollbar text-xs"
            >
              <button
                type="button"
                onClick={() => onTabChange('editor')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'editor'
                    ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                    : 'text-[var(--color-text-secondary)] hover:bg-neutral-100 dark:hover:bg-neutral-800/70'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Lembar Faktur</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('history')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'history'
                    ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                    : 'text-[var(--color-text-secondary)] hover:bg-neutral-100 dark:hover:bg-neutral-800/70'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>
                  Riwayat{invoiceCount > 0 ? ` (${invoiceCount})` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('catalog')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'catalog'
                    ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                    : 'text-[var(--color-text-secondary)] hover:bg-neutral-100 dark:hover:bg-neutral-800/70'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Tabel Harga ({materialCount || 0})</span>
              </button>

              <button
                type="button"
                onClick={onOpenMaterialDb}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                  isAdminLoggedIn
                    ? 'text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40'
                    : 'text-[var(--color-text-secondary)] border-[var(--color-border)] hover:bg-neutral-100 dark:hover:bg-neutral-800/70'
                }`}
                title={
                  isAdminLoggedIn
                    ? 'Akses Admin Terbuka - Klik untuk kelola Database Bahan & Harga'
                    : 'Database Bahan & Harga (Memerlukan Login Admin)'
                }
              >
                {isAdminLoggedIn ? (
                  <ShieldCheck className="w-3.5 h-3.5" />
                ) : (
                  <Lock className="w-3.5 h-3.5" />
                )}
                <span>Database Bahan</span>
              </button>

              {isAdminLoggedIn && onAdminLogout && (
                <button
                  type="button"
                  onClick={onAdminLogout}
                  className="p-1.5 rounded-md text-[var(--color-text-muted)] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors cursor-pointer shrink-0"
                  title="Kunci Akses Admin (Logout)"
                  aria-label="Kunci Akses Admin"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </nav>
          </div>

          {/* ZONE 2: SUMMARY & PRIMARY ACTIONS */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 px-2 text-xs whitespace-nowrap">
              <span className="text-[var(--color-text-muted)] font-medium">Total</span>
              <span className="font-mono tabular-nums font-bold text-[var(--color-accent)]">
                {formatRupiah(activeInvoice.grandTotal)}
              </span>
            </div>

            <button
              type="button"
              onClick={onCopyScreenshot}
              disabled={isCapturingScreenshot}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer bg-emerald-700 hover:bg-emerald-800 text-white whitespace-nowrap shrink-0 disabled:opacity-60"
              title="Ambil screenshot faktur dan salin langsung ke clipboard untuk WhatsApp customer"
            >
              {screenshotCopied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Tersalin</span>
                </>
              ) : isCapturingScreenshot ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Menyalin...</span>
                </>
              ) : (
                <>
                  <Camera className="w-3.5 h-3.5" />
                  <span>Salin Screenshot WA</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onPrint}
              className="p-1.5 text-[var(--color-text-secondary)] hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-md border border-[var(--color-border)] cursor-pointer shrink-0 transition-colors"
              title="Cetak Faktur"
              aria-label="Cetak Faktur"
            >
              <Printer className="w-4 h-4" />
            </button>

            {onOpenDesignHumanizer && (
              <button
                type="button"
                onClick={onOpenDesignHumanizer}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[var(--color-text-secondary)] hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-md border border-[var(--color-border)] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                title="Buka AI Design Humanizer Studio (Token, Kepribadian, Audit & Quality Gate)"
                aria-label="Buka AI Design Humanizer Studio"
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Desain</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenTutorial}
              className="p-1.5 text-[var(--color-text-secondary)] hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-md border border-[var(--color-border)] cursor-pointer shrink-0 transition-colors"
              title="Panduan Penggunaan"
              aria-label="Panduan Penggunaan"
            >
              <BookOpen className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="p-1.5 text-[var(--color-text-secondary)] hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-md border border-[var(--color-border)] cursor-pointer shrink-0 transition-colors"
              title={isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
              aria-label={isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
            >
              {isDark ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

