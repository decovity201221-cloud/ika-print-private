import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  Camera,
  Check,
  Download,
  Printer,
  Share2,
  Maximize2,
  ZoomIn,
  ZoomOut,
  RectangleVertical,
  RectangleHorizontal,
  Lock,
  RotateCcw,
  Keyboard,
  Move,
} from 'lucide-react';
import { Invoice } from '../types/invoice';
import { formatRupiah, detectFixedStandingBannerSize } from '../data/priceCatalog';
import { IkaPrintLogo } from './IkaPrintLogo';
import {
  copyInvoiceScreenshotToClipboard,
  downloadScreenshotFile,
  downloadInvoicePng,
  generateWhatsAppInvoiceText,
} from '../utils/screenshotInvoice';

interface InvoiceSheetPreviewProps {
  invoice: Invoice;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  orientation?: 'vertical' | 'horizontal';
  onChangeOrientation?: (orientation: 'vertical' | 'horizontal') => void;
}

export const InvoiceSheetPreview: React.FC<InvoiceSheetPreviewProps> = ({
  invoice,
  isExpanded,
  onToggleExpand,
  orientation,
  onChangeOrientation,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const [internalOrientation, setInternalOrientation] = useState<'vertical' | 'horizontal'>('vertical');
  const currentOrientation = orientation || internalOrientation;
  const isHorizontal = currentOrientation === 'horizontal';

  const sheetNaturalWidth = isHorizontal ? 1123 : 794;
  const sheetMinHeight = isHorizontal ? 794 : 1123;

  const [zoom, setZoom] = useState<number>(0.65);
  const [sheetHeight, setSheetHeight] = useState<number>(sheetMinHeight);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const panStartRef = useRef<{ x: number; y: number; originX: number; originY: number }>({
    x: 0,
    y: 0,
    originX: 0,
    originY: 0,
  });

  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [copiedScreenshot, setCopiedScreenshot] = useState<boolean>(false);
  const [copiedText, setCopiedText] = useState<boolean>(false);
  const [showShortcutHint, setShowShortcutHint] = useState<boolean>(false);

  // Clamp zoom helper
  const clampZoom = (val: number) => Math.min(2.0, Math.max(0.2, Math.round(val * 1000) / 1000));

  // Dynamic height tracker for physical sheet
  useEffect(() => {
    if (!sheetRef.current) return;
    const updateHeight = () => {
      if (sheetRef.current) {
        setSheetHeight(sheetRef.current.offsetHeight || sheetMinHeight);
      }
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(sheetRef.current);
    return () => observer.disconnect();
  }, [invoice, currentOrientation, sheetMinHeight]);

  // Fit Width calculation
  const handleFitWidth = useCallback(() => {
    if (!containerRef.current) return;
    const cWidth = Math.max(200, containerRef.current.clientWidth - 32);
    const fitZoom = clampZoom(cWidth / sheetNaturalWidth);
    setZoom(fitZoom);
    setPanOffset({ x: 0, y: 0 });
  }, [sheetNaturalWidth]);

  // Fit Full Page calculation (default for fixed preview canvas so whole sheet is visible)
  const handleFitPage = useCallback(() => {
    if (!containerRef.current) return;
    const cWidth = Math.max(200, containerRef.current.clientWidth - 32);
    const cHeight = Math.max(200, containerRef.current.clientHeight - 32);
    const sheetW = sheetNaturalWidth;
    const sheetH = Math.max(sheetHeight, sheetMinHeight);
    const scaleW = cWidth / sheetW;
    const scaleH = cHeight / sheetH;
    const fitZoom = clampZoom(Math.min(scaleW, scaleH));
    setZoom(fitZoom);
    setPanOffset({ x: 0, y: 0 });
  }, [sheetNaturalWidth, sheetHeight, sheetMinHeight]);

  const handleToggleOrientation = (newOrientation: 'vertical' | 'horizontal') => {
    if (onChangeOrientation) {
      onChangeOrientation(newOrientation);
    }
    setInternalOrientation(newOrientation);
    setPanOffset({ x: 0, y: 0 });
  };

  // Auto-fit entire page whenever container resizes or orientation changes
  useEffect(() => {
    if (!containerRef.current) return;
    const timer = setTimeout(() => {
      handleFitPage();
    }, 50);
    return () => clearTimeout(timer);
  }, [currentOrientation, isExpanded, handleFitPage]);

  useEffect(() => {
    if (!containerRef.current) return;
    handleFitPage();
    const observer = new ResizeObserver(() => {
      handleFitPage();
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [isExpanded, sheetNaturalWidth, handleFitPage]);

  // Smooth Wheel / Trackpad Pinch Zoom (blocks vertical swipe/scroll on canvas)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      // Prevent vertical/horizontal scrolling on the fixed preview canvas
      e.preventDefault();
      e.stopPropagation();

      // Smooth zoom factor based on wheel delta
      const sensitivity = e.ctrlKey || e.metaKey ? 0.0045 : 0.0018;
      const delta = -e.deltaY * sensitivity;
      setZoom((prevZoom) => {
        const nextZoom = clampZoom(prevZoom * (1 + delta));
        return nextZoom;
      });
    };

    // Prevent touch swipe up & down on fixed canvas
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        e.preventDefault();
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('touchmove', handleTouchMove);
    };
  }, []);

  // Global Keyboard Shortcuts for Smooth Zoom In / Out / Reset
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      // Ctrl/Cmd + (+ / = / - / 0) works anywhere
      if (e.ctrlKey || e.metaKey) {
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          setZoom((z) => clampZoom(z + 0.1));
          return;
        }
        if (e.key === '-') {
          e.preventDefault();
          setZoom((z) => clampZoom(z - 0.1));
          return;
        }
        if (e.key === '0') {
          e.preventDefault();
          handleFitPage();
          return;
        }
        if (e.key === '1') {
          e.preventDefault();
          setZoom(1.0);
          setPanOffset({ x: 0, y: 0 });
          return;
        }
      }

      // Single-key shortcuts when not typing in an input field
      if (!isInputFocused && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          setZoom((z) => clampZoom(z + 0.08));
        } else if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          setZoom((z) => clampZoom(z - 0.08));
        } else if (e.key === '0') {
          e.preventDefault();
          handleFitPage();
        } else if (e.key.toLowerCase() === 'f') {
          e.preventDefault();
          handleFitPage();
        } else if (e.key.toLowerCase() === 'w') {
          e.preventDefault();
          handleFitWidth();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleFitPage, handleFitWidth]);

  // Double-click canvas to toggle between Fit Page and 100%
  const handleDoubleClickCanvas = () => {
    if (Math.abs(zoom - 1.0) < 0.08) {
      handleFitPage();
    } else {
      setZoom(1.0);
      setPanOffset({ x: 0, y: 0 });
    }
  };

  // Optional click-and-drag pan when zoomed in (without allowing vertical scrollbar swipe)
  const handleMouseDownCanvas = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      originX: panOffset.x,
      originY: panOffset.y,
    };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.clientX - panStartRef.current.x;
      const dy = moveEvent.clientY - panStartRef.current.y;
      setPanOffset({
        x: panStartRef.current.originX + dx,
        y: panStartRef.current.originY + dy,
      });
    };

    const handleMouseUp = () => {
      setIsPanning(false);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleCopyScreenshot = async () => {
    if (!sheetRef.current) return;
    setIsCapturing(true);
    try {
      const res = await copyInvoiceScreenshotToClipboard(sheetRef.current);
      if (res.success) {
        setCopiedScreenshot(true);
        setTimeout(() => setCopiedScreenshot(false), 3000);
      } else if (res.dataUrl || res.blob) {
        downloadScreenshotFile(
          res.blob || res.dataUrl!,
          `Faktur_Ika_Print_${invoice.date}.png`
        );
        setCopiedScreenshot(true);
        setTimeout(() => setCopiedScreenshot(false), 3000);
      }
    } catch (err) {
      console.error('Screenshot copy error:', err);
    } finally {
      setIsCapturing(false);
    }
  };

  const handleDownloadPng = async () => {
    if (!sheetRef.current) return;
    setIsCapturing(true);
    try {
      const success = await downloadInvoicePng(
        sheetRef.current,
        `Faktur_Ika_Print_${invoice.date}.png`
      );
      if (success) {
        setCopiedScreenshot(true);
        setTimeout(() => setCopiedScreenshot(false), 2500);
      }
    } catch (err) {
      console.error('Download PNG error:', err);
    } finally {
      setIsCapturing(false);
    }
  };

  const handleCopyWhatsAppText = () => {
    const text = generateWhatsAppInvoiceText(invoice);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2500);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const itemCount = invoice.items.length;
  const isCompact = itemCount >= 4;
  const isUltraCompact = itemCount >= 7;

  const anyBannerSub1m = invoice.items.some(
    (item) =>
      (item.category === 'Outdoor' ||
        item.name.toLowerCase().includes('banner') ||
        item.name.toLowerCase().includes('spanduk') ||
        item.name.toLowerCase().includes('baliho')) &&
      item.widthMeter &&
      item.heightMeter &&
      (item.widthMeter < 1 || item.heightMeter < 1)
  );

  const anyIndoorFixedRoll = invoice.items.some(
    (item) => item.isIndoorFixedRoll
  );

  return (
    <div className="flex flex-col h-full bg-neutral-200/70 dark:bg-neutral-950 rounded-2xl border border-neutral-300 dark:border-neutral-800 overflow-hidden shadow-xs min-h-0 select-none">
      {/* PREVIEW TOOLBAR */}
      <div className="px-3 py-2 bg-neutral-900 text-white flex flex-wrap items-center justify-between gap-2 shrink-0 border-b border-neutral-800 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-extrabold text-white text-xs tracking-tight flex items-center gap-1.5 truncate">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="truncate">Pratinjau Lembar Faktur (Fix Canvas)</span>
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Smooth Zoom Controls + Slider */}
          <div className="flex items-center bg-neutral-800 rounded-lg border border-neutral-700 p-0.5 text-neutral-300 gap-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => clampZoom(z - 0.08))}
              className="p-1 hover:text-white cursor-pointer"
              title="Zoom Out (Shortcut: - atau Ctrl + -)"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>

            <input
              type="range"
              min="0.25"
              max="1.6"
              step="0.01"
              value={Math.min(1.6, Math.max(0.25, zoom))}
              onChange={(e) => setZoom(clampZoom(parseFloat(e.target.value)))}
              className="w-14 sm:w-20 h-1 bg-neutral-700 rounded-lg appearance-none cursor-pointer accent-red-500 hidden sm:block"
              title="Geser untuk Zoom Mulus (atau gunakan Scroll Mouse di atas Canvas)"
            />

            <span className="font-mono text-[11px] font-bold px-1.5 text-neutral-200 min-w-11 text-center">
              {Math.round(zoom * 100)}%
            </span>

            <button
              type="button"
              onClick={() => setZoom((z) => clampZoom(z + 0.08))}
              className="p-1 hover:text-white cursor-pointer"
              title="Zoom In (Shortcut: + atau Ctrl + +)"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleFitPage}
              className="px-1.5 py-0.5 text-[10.5px] font-bold hover:text-white cursor-pointer border-l border-neutral-700 text-red-400"
              title="Paskan Seluruh Halaman (Shortcut: 0 / F / Ctrl+0)"
            >
              Fit Hal
            </button>

            <button
              type="button"
              onClick={handleFitWidth}
              className="px-1.5 py-0.5 text-[10.5px] font-bold hover:text-white cursor-pointer border-l border-neutral-700"
              title="Paskan Lebar (Shortcut: W)"
            >
              Fit Lebar
            </button>

            <button
              type="button"
              onClick={() => {
                setZoom(1.0);
                setPanOffset({ x: 0, y: 0 });
              }}
              className="px-1.5 py-0.5 text-[10.5px] font-mono hover:text-white cursor-pointer border-l border-neutral-700"
              title="Ukuran Asli 100% (Shortcut: Ctrl+1 / Klik 2x Canvas)"
            >
              100%
            </button>

            {(panOffset.x !== 0 || panOffset.y !== 0) && (
              <button
                type="button"
                onClick={() => setPanOffset({ x: 0, y: 0 })}
                className="p-1 text-amber-400 hover:text-amber-300 border-l border-neutral-700 cursor-pointer"
                title="Tengahkan Posisi Canvas"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Button Horizontal dan Vertikal untuk Mengubah Orientasi Kertas Lembar Faktur */}
          <div className="flex items-center bg-neutral-800 rounded-lg border border-neutral-700 p-0.5 text-neutral-300">
            <button
              type="button"
              onClick={() => handleToggleOrientation('vertical')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                !isHorizontal
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'text-neutral-400 hover:text-white'
              }`}
              title="Posisi Kertas Lembar Vertikal (Portrait A4)"
            >
              <RectangleVertical className="w-3.5 h-3.5" />
              <span>Vertikal</span>
            </button>
            <button
              type="button"
              onClick={() => handleToggleOrientation('horizontal')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                isHorizontal
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'text-neutral-400 hover:text-white'
              }`}
              title="Posisi Kertas Lembar Horizontal (Landscape A4)"
            >
              <RectangleHorizontal className="w-3.5 h-3.5" />
              <span>Horizontal</span>
            </button>
          </div>

          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              className={`p-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                isExpanded
                  ? 'bg-red-600 text-white border-red-500'
                  : 'bg-neutral-800 text-neutral-300 hover:text-white border-neutral-700'
              }`}
              title={isExpanded ? 'Kembali ke Tampilan Split' : 'Perbesar Pratinjau Faktur'}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Copy Screenshot PNG button */}
          <button
            type="button"
            onClick={handleCopyScreenshot}
            disabled={isCapturing}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-bold text-xs transition-all shadow-xs cursor-pointer ${
              copiedScreenshot
                ? 'bg-emerald-600 text-white'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
            title="Ambil screenshot faktur dan salin langsung ke clipboard untuk WhatsApp (Ctrl+V)"
          >
            {copiedScreenshot ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Tersalin!</span>
              </>
            ) : isCapturing ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Proses...</span>
              </>
            ) : (
              <>
                <Camera className="w-3.5 h-3.5" />
                <span>Salin Screenshot WA</span>
              </>
            )}
          </button>

          {/* Download PNG file */}
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={isCapturing}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 hover:text-white border border-neutral-700 text-xs font-semibold cursor-pointer transition-colors"
            title="Download file gambar PNG faktur"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">PNG</span>
          </button>

          {/* Salin Teks WA */}
          <button
            type="button"
            onClick={handleCopyWhatsAppText}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 hover:text-white border border-neutral-700 text-xs font-semibold cursor-pointer transition-colors"
            title="Salin ringkasan pesanan format teks chat WhatsApp"
          >
            {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{copiedText ? 'Tersalin!' : 'WA'}</span>
          </button>

          {/* Print PDF */}
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
            title="Cetak faktur ke printer atau simpan PDF"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      {/* FIXED NON-SCROLLABLE CANVAS VIEWPORT (NO SWIPE UP & DOWN, SMOOTH ZOOM & PAN) */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDownCanvas}
        onDoubleClick={handleDoubleClickCanvas}
        className={`flex-1 relative overflow-hidden min-h-0 bg-neutral-200/90 dark:bg-neutral-950/90 flex items-center justify-center touch-none ${
          isPanning ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* CENTERED TRANSFORM STAGE WITH SMOOTH ZOOM & PAN */}
        <div
          style={{
            width: `${sheetNaturalWidth}px`,
            minHeight: `${sheetMinHeight}px`,
            transform: `translate3d(${panOffset.x}px, ${panOffset.y}px, 0) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: isPanning
              ? 'none'
              : 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
            willChange: 'transform',
          }}
          className="shrink-0 shadow-2xl rounded-sm pointer-events-auto"
        >
          {/* THE PHYSICAL INVOICE SHEET ELEMENT (1:1 UN-SCALED INTERNALLY FOR CRISP SCREENSHOT) */}
          <div
            id="print-invoice-sheet"
            ref={sheetRef}
            style={{
              width: `${sheetNaturalWidth}px`,
              minHeight: `${sheetMinHeight}px`,
              boxSizing: 'border-box',
              margin: 0,
            }}
            className="bg-white text-neutral-900 p-8 sm:p-10 border border-neutral-300 relative flex flex-col justify-between select-text font-sans overflow-hidden"
          >
            {/* Top decorative stripe */}
            <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-red-600 via-rose-600 to-amber-500" />

            <div>
              {/* HEADER SECTION - IKA PRINT OFFICIAL BRANDING */}
              <div className="flex items-start justify-between pb-5 mb-5 border-b-2 border-neutral-800 gap-4">
                {/* Brand / Logo */}
                <div className="space-y-1">
                  <IkaPrintLogo
                    className="h-12 w-auto"
                    showTagline={true}
                    variant="light"
                    taglineClassName="text-[10.5px] font-black text-neutral-900 tracking-wider"
                  />
                </div>

                {/* Invoice Title & Meta: FAKTUR PENJUALAN with Date */}
                <div className="text-right space-y-1 shrink-0">
                  <div className="inline-block bg-neutral-950 text-white px-4 py-1.5 rounded-md font-black text-base tracking-wider uppercase">
                    FAKTUR PENJUALAN
                  </div>
                  <div className="text-[11px] text-neutral-600 font-medium pt-1">
                    Tanggal: <span className="font-bold text-neutral-900">{invoice.date}</span>
                  </div>
                </div>
              </div>

              {/* ITEMS TABLE */}
              <div className="border border-neutral-300 rounded-xl overflow-hidden mb-4">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-neutral-900 text-white font-extrabold uppercase text-[10.5px] tracking-wider">
                      <th className="py-2.5 px-3 w-8 text-center border-r border-neutral-800">No</th>
                      <th className="py-2.5 px-3 border-r border-neutral-800">
                        Item &amp; Deskripsi Pesanan
                      </th>
                      <th className="py-2.5 px-2.5 text-center border-r border-neutral-800">Mode</th>
                      <th className="py-2.5 px-3 text-right border-r border-neutral-800">Qty</th>
                      <th className="py-2.5 px-3 text-right border-r border-neutral-800">
                        Harga Satuan
                      </th>
                      <th className="py-2.5 px-3 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 text-neutral-800 font-normal">
                    {invoice.items.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-neutral-400 italic">
                          Belum ada item pesanan yang ditambahkan.
                        </td>
                      </tr>
                    ) : (
                      invoice.items.map((item, idx) => {
                        const isEven = idx % 2 === 1;
                        const fixedBannerSize = detectFixedStandingBannerSize(
                          item.name,
                          item.fixedSizeLabel,
                          item.isFixedSizeProduct
                        );
                        const isOutdoorBanner =
                          !fixedBannerSize &&
                          (item.category === 'Outdoor' ||
                            item.name.toLowerCase().includes('banner') ||
                            item.name.toLowerCase().includes('spanduk') ||
                            item.name.toLowerCase().includes('baliho'));
                        const hasSub1m =
                          isOutdoorBanner &&
                          item.widthMeter &&
                          item.heightMeter &&
                          (item.widthMeter < 1 || item.heightMeter < 1);

                        const isIndoorFixed = !fixedBannerSize && !!item.isIndoorFixedRoll;
                        const fixedCm = item.fixedDimensionCm || 120;
                        const varCm = item.variableDimensionCm !== undefined ? item.variableDimensionCm : 100;
                        const varMeter = varCm / 100;

                        return (
                          <tr
                            key={item.id}
                            className={isEven ? 'bg-neutral-50/70' : 'bg-white'}
                          >
                            <td
                              className={`text-center font-mono font-bold text-neutral-500 border-r border-neutral-200 ${
                                isUltraCompact
                                  ? 'py-1.5 px-1.5 text-[10px]'
                                  : isCompact
                                  ? 'py-2 px-2 text-[11px]'
                                  : 'py-2.5 px-3 text-xs'
                              }`}
                            >
                              {idx + 1}
                            </td>
                            <td
                              className={`border-r border-neutral-200 ${
                                isUltraCompact
                                  ? 'py-1.5 px-2'
                                  : isCompact
                                  ? 'py-2 px-2.5'
                                  : 'py-2.5 px-3'
                              }`}
                            >
                              <div
                                className={`font-bold text-neutral-950 ${
                                  isUltraCompact ? 'text-[11px] leading-snug' : 'text-xs sm:text-sm'
                                }`}
                              >
                                {item.name}
                              </div>

                              {/* FIXED STANDING BANNER / INDOOR ROLL / OUTDOOR DISPLAY */}
                              {fixedBannerSize ? (
                                <div
                                  className={`text-amber-900 font-mono mt-0.5 ${
                                    isUltraCompact ? 'text-[9px]' : 'text-[10.5px]'
                                  }`}
                                >
                                  <span className="font-bold bg-amber-100 text-amber-950 px-1.5 py-0.5 rounded border border-amber-300 inline-flex items-center gap-1">
                                    <Lock className="w-2.5 h-2.5 text-amber-700" />
                                    Ukuran Fix: {fixedBannerSize}
                                  </span>
                                </div>
                              ) : isIndoorFixed ? (
                                <div
                                  className={`text-amber-900 font-mono mt-0.5 ${
                                    isUltraCompact ? 'text-[9px]' : 'text-[10.5px]'
                                  }`}
                                >
                                  <span className="font-bold bg-amber-100 text-amber-950 px-1 rounded border border-amber-300 inline-flex items-center gap-1 mr-1">
                                    <Lock className="w-2.5 h-2.5 text-amber-700" />
                                    Ukuran Fix: {fixedCm} cm
                                  </span>
                                  <span>&times; Panjang Variabel: <strong>{varCm} cm ({varMeter} m lari)</strong></span>
                                  <span className="text-amber-800 block text-[9.5px] font-sans font-semibold mt-0.5">
                                    &bull; Harga otomatis mengikuti sisi variabel {varCm} cm ({varMeter} m) &times; {formatRupiah(item.unitPrice)}
                                  </span>
                                </div>
                              ) : (item.category === 'Outdoor' || item.category === 'Indoor') &&
                                item.widthMeter &&
                                item.heightMeter ? (
                                <div
                                  className={`text-blue-700 font-mono mt-0.5 ${
                                    isUltraCompact ? 'text-[9px]' : 'text-[10.5px]'
                                  }`}
                                >
                                  Ukuran: {item.widthMeter} &times; {item.heightMeter} m
                                  {hasSub1m ? (
                                    <span className="text-amber-800 font-semibold">
                                      {' '}(Dihitung minim: {Math.max(1, item.widthMeter)} &times; {Math.max(1, item.heightMeter)} m = {Math.max(1, item.widthMeter) * Math.max(1, item.heightMeter)} m&sup2;)
                                    </span>
                                  ) : (
                                    <span> ({Math.round(item.widthMeter * item.heightMeter * 100) / 100} m&sup2;)</span>
                                  )}
                                </div>
                              ) : null}

                              {hasSub1m && (
                                <div
                                  className={`text-amber-700 font-bold bg-amber-50 rounded border border-amber-200 inline-block mt-0.5 ${
                                    isUltraCompact
                                      ? 'text-[8.5px] px-1 py-0.2'
                                      : 'text-[9.5px] px-1.5 py-0.5'
                                  }`}
                                >
                                  * Untuk Ukuran banner dibawah 1m kami kenakan harga minim 1m.
                                </div>
                              )}

                              {item.notes && (
                                <div
                                  className={`text-neutral-500 italic mt-0.5 ${
                                    isUltraCompact ? 'text-[9px]' : 'text-[10.5px]'
                                  }`}
                                >
                                  &bull; {item.notes}
                                </div>
                              )}
                            </td>
                            <td
                              className={`text-center font-mono text-neutral-600 border-r border-neutral-200 ${
                                isUltraCompact
                                  ? 'py-1.5 px-1 text-[9.5px]'
                                  : isCompact
                                  ? 'py-2 px-2 text-[10.5px]'
                                  : 'py-2.5 px-2.5 text-[11px]'
                              }`}
                            >
                              {item.printMode || '-'}
                            </td>
                            <td
                              className={`text-right font-mono font-bold text-neutral-950 border-r border-neutral-200 whitespace-nowrap ${
                                isUltraCompact
                                  ? 'py-1.5 px-2 text-[10.5px]'
                                  : isCompact
                                  ? 'py-2 px-2 text-xs'
                                  : 'py-2.5 px-3 text-xs'
                              }`}
                            >
                              {item.qty}{' '}
                              <span className="text-[10px] text-neutral-500 font-normal font-sans">
                                {item.unit}
                              </span>
                            </td>
                            <td
                              className={`text-right font-mono text-neutral-700 border-r border-neutral-200 whitespace-nowrap ${
                                isUltraCompact
                                  ? 'py-1.5 px-2 text-[10.5px]'
                                  : isCompact
                                  ? 'py-2 px-2 text-xs'
                                  : 'py-2.5 px-3 text-xs'
                              }`}
                            >
                              {formatRupiah(item.unitPrice)}
                            </td>
                            <td
                              className={`text-right font-mono font-bold text-neutral-950 whitespace-nowrap ${
                                isUltraCompact
                                  ? 'py-1.5 px-2 text-[10.5px]'
                                  : isCompact
                                  ? 'py-2 px-2 text-xs'
                                  : 'py-2.5 px-3 text-xs'
                              }`}
                            >
                              {formatRupiah(item.subtotal)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* NOTES FOR BANNER AND INDOOR RULES */}
              {anyIndoorFixedRoll && (
                <div className="mb-3 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-[10.5px] text-amber-900 font-semibold flex items-center gap-1.5">
                  <span className="font-bold">Ketentuan Cetak Roll Fix (Indoor / DTF):</span>
                  <span>Sisi lebar roll bersifat tetap (120 cm / 100 cm / 35 cm). Perhitungan harga secara otomatis mengikuti panjang sisi variabel yang dicetak.</span>
                </div>
              )}

              {anyBannerSub1m && (
                <div className="mb-4 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-semibold flex items-center gap-1.5">
                  <span className="font-bold">Ketentuan Banner:</span>
                  <span>Untuk Ukuran banner dibawah 1m kami kenakan harga minim 1m.</span>
                </div>
              )}

              {/* TOTALS & RECAP SUMMARY */}
              <div
                className={`grid grid-cols-1 sm:grid-cols-2 ${
                  isUltraCompact ? 'gap-2.5' : isCompact ? 'gap-3.5' : 'gap-5'
                } items-start`}
              >
                {/* Left Column: Bank Details & Notes */}
                <div className={isUltraCompact ? 'space-y-1.5' : isCompact ? 'space-y-2' : 'space-y-3'}>
                  {/* Kotak Pembayaran Ika Print */}
                  <div
                    className={`rounded-xl bg-blue-50/80 border border-blue-200/90 text-neutral-900 ${
                      isUltraCompact
                        ? 'p-2 space-y-1'
                        : isCompact
                        ? 'p-2.5 space-y-1.5'
                        : 'p-3.5 space-y-2'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between pb-1.5 border-b border-blue-200/80 gap-1.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-black text-blue-900 uppercase tracking-wide leading-tight ${
                            isUltraCompact ? 'text-[9.5px]' : isCompact ? 'text-[10px]' : 'text-[11.5px]'
                          }`}
                        >
                          PEMBAYARAN IKA PRINT
                        </span>
                        <span className="text-blue-400 font-bold">&bull;</span>
                        <span
                          className={`text-blue-950 font-bold leading-tight ${
                            isUltraCompact ? 'text-[9px]' : isCompact ? 'text-[9.5px]' : 'text-[10.5px]'
                          }`}
                        >
                          Rekening a.n. <strong className="font-black text-blue-900">PURWATI SPD :</strong>
                        </span>
                      </div>
                    </div>

                    {/* 4 Kolom Bank */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-0.5">
                      {/* Bank 1: BNI */}
                      <div
                        className={`bg-white/95 rounded-lg border border-blue-100/90 flex flex-col justify-center text-center ${
                          isUltraCompact ? 'p-1' : isCompact ? 'p-1.5' : 'p-2'
                        }`}
                      >
                        <span
                          className={`font-black text-neutral-800 uppercase leading-none ${
                            isUltraCompact ? 'text-[9px]' : 'text-[10px]'
                          }`}
                        >
                          BNI
                        </span>
                        <strong
                          className={`font-mono font-black text-neutral-900 tracking-tight leading-tight mt-0.5 ${
                            isUltraCompact ? 'text-[9.5px]' : isCompact ? 'text-[10px]' : 'text-[11px]'
                          }`}
                        >
                          1922-3129-82
                        </strong>
                      </div>

                      {/* Bank 2: BRI */}
                      <div
                        className={`bg-white/95 rounded-lg border border-blue-100/90 flex flex-col justify-center text-center ${
                          isUltraCompact ? 'p-1' : isCompact ? 'p-1.5' : 'p-2'
                        }`}
                      >
                        <span
                          className={`font-black text-neutral-800 uppercase leading-none ${
                            isUltraCompact ? 'text-[9px]' : 'text-[10px]'
                          }`}
                        >
                          BRI
                        </span>
                        <strong
                          className={`font-mono font-black text-neutral-900 tracking-tight leading-tight mt-0.5 ${
                            isUltraCompact ? 'text-[8.5px]' : isCompact ? 'text-[9.5px]' : 'text-[10px]'
                          }`}
                        >
                          7320-0100-2938-505
                        </strong>
                      </div>

                      {/* Bank 3: BCA */}
                      <div
                        className={`bg-white/95 rounded-lg border border-blue-100/90 flex flex-col justify-center text-center ${
                          isUltraCompact ? 'p-1' : isCompact ? 'p-1.5' : 'p-2'
                        }`}
                      >
                        <span
                          className={`font-black text-neutral-800 uppercase leading-none ${
                            isUltraCompact ? 'text-[9px]' : 'text-[10px]'
                          }`}
                        >
                          BCA
                        </span>
                        <strong
                          className={`font-mono font-black text-neutral-900 tracking-tight leading-tight mt-0.5 ${
                            isUltraCompact ? 'text-[9.5px]' : isCompact ? 'text-[10px]' : 'text-[11px]'
                          }`}
                        >
                          6280-6438-30
                        </strong>
                      </div>

                      {/* Bank 4: MANDIRI */}
                      <div
                        className={`bg-white/95 rounded-lg border border-blue-100/90 flex flex-col justify-center text-center ${
                          isUltraCompact ? 'p-1' : isCompact ? 'p-1.5' : 'p-2'
                        }`}
                      >
                        <span
                          className={`font-black text-neutral-800 uppercase leading-none ${
                            isUltraCompact ? 'text-[9px]' : 'text-[10px]'
                          }`}
                        >
                          MANDIRI
                        </span>
                        <strong
                          className={`font-mono font-black text-neutral-900 tracking-tight leading-tight mt-0.5 ${
                            isUltraCompact ? 'text-[9.5px]' : isCompact ? 'text-[10px]' : 'text-[11px]'
                          }`}
                        >
                          1290-0202-93128
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Catatan Tambahan untuk Pelanggan (Font Bold) */}
                  {invoice.notes && (
                    <div
                      className={`rounded-xl bg-amber-50/80 border border-amber-300/80 shadow-2xs ${
                        isUltraCompact ? 'p-1.5' : isCompact ? 'p-2' : 'p-2.5'
                      }`}
                    >
                      <p
                        className={`font-bold text-neutral-950 leading-snug whitespace-pre-line ${
                          isUltraCompact ? 'text-[9px]' : isCompact ? 'text-[9.5px]' : 'text-[10px] sm:text-[10.5px]'
                        }`}
                      >
                        {invoice.notes}
                      </p>
                    </div>
                  )}
                </div>

                {/* Right Column: Calculation Totals */}
                <div
                  className={`rounded-xl bg-neutral-50 border border-neutral-200 font-medium ${
                    isUltraCompact
                      ? 'p-2.5 space-y-1 text-[11px]'
                      : isCompact
                      ? 'p-3 space-y-1 text-[11px]'
                      : 'p-4 space-y-1.5 text-xs'
                  }`}
                >
                  <div className="flex justify-between items-center text-neutral-600 pb-0.5">
                    <span>Subtotal Barang:</span>
                    <span className="font-mono font-bold text-neutral-900">
                      {formatRupiah(invoice.subtotal)}
                    </span>
                  </div>

                  {invoice.discountTotal > 0 && (
                    <div className="flex justify-between items-center text-red-600 pb-0.5">
                      <span>Potongan Diskon:</span>
                      <span className="font-mono font-bold">
                        -{formatRupiah(invoice.discountTotal)}
                      </span>
                    </div>
                  )}

                  {invoice.taxAmount > 0 && (
                    <div className="flex justify-between items-center text-neutral-600 pb-0.5">
                      <span>PPN ({invoice.taxPercent}%):</span>
                      <span className="font-mono font-bold text-neutral-900">
                        +{formatRupiah(invoice.taxAmount)}
                      </span>
                    </div>
                  )}

                  {/* Grand Total */}
                  <div
                    className={`flex justify-between items-center pt-2 mt-1 border-t-2 border-neutral-800 font-black text-neutral-950 ${
                      isUltraCompact ? 'text-xs' : 'text-sm'
                    }`}
                  >
                    <span className="uppercase tracking-wider">TOTAL TAGIHAN:</span>
                    <span
                      className={`font-mono text-red-600 font-black ${
                        isUltraCompact ? 'text-base' : isCompact ? 'text-lg' : 'text-lg sm:text-xl'
                      }`}
                    >
                      {formatRupiah(invoice.grandTotal)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* FOOTER SECTION: TERMS & PRINT TIMESTAMP */}
            <div
              className={`border-t border-neutral-200 ${
                isUltraCompact ? 'pt-3 mt-3' : isCompact ? 'pt-4 mt-4' : 'pt-5 mt-5'
              }`}
            >
              <div className="text-[10.5px] text-neutral-500 flex items-center justify-between">
                <span>
                  Ketentuan: {invoice.terms || 'Barang yang sudah dicetak tidak dapat dibatalkan.'}
                </span>
                <span className="font-mono text-neutral-400">
                  Dicetak via Ika Print &bull; {new Date().toLocaleDateString('id-ID')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* FLOATING SHORTCUT BAR AT BOTTOM OF FIXED CANVAS */}
        <div
          className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between pointer-events-none z-20 gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-900/85 text-neutral-200 backdrop-blur-xs border border-neutral-700/80 text-[10px] font-medium shadow-md">
            <Keyboard className="w-3 h-3 text-red-400 shrink-0" />
            <span className="hidden sm:inline">
              <strong>Shortcut Zoom:</strong> Scroll Mouse / Pinch &bull; <kbd className="px-1 py-0.2 bg-neutral-800 rounded border border-neutral-600 font-mono">+</kbd> / <kbd className="px-1 py-0.2 bg-neutral-800 rounded border border-neutral-600 font-mono">-</kbd> &bull; <kbd className="px-1 py-0.2 bg-neutral-800 rounded border border-neutral-600 font-mono">0</kbd> (Fit) &bull; Klik 2x Canvas
            </span>
            <span className="sm:hidden">Scroll / Pinch Zoom &bull; Klik 2x Reset</span>
          </div>

          <button
            type="button"
            onClick={() => setShowShortcutHint((p) => !p)}
            className="pointer-events-auto flex items-center gap-1 px-2 py-1 rounded-lg bg-neutral-900/85 hover:bg-neutral-800 text-neutral-200 border border-neutral-700/80 text-[10px] font-bold cursor-pointer shadow-md"
            title="Lihat Daftar Shortcut Zoom & Geser"
          >
            <Move className="w-3 h-3 text-amber-400" />
            <span>{Math.round(zoom * 100)}%</span>
          </button>
        </div>

        {showShortcutHint && (
          <div
            className="absolute bottom-11 right-2.5 z-30 p-3 rounded-xl bg-neutral-900/95 text-white border border-neutral-700 shadow-2xl text-[11px] space-y-1.5 max-w-xs"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="font-extrabold text-red-400 uppercase tracking-wider text-[10px]">
              Daftar Shortcut Zoom Pratinjau Faktur
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10.5px]">
              <span className="text-neutral-400">Scroll Mouse / Pinch:</span>
              <span className="font-mono font-bold">Zoom Mulus</span>
              <span className="text-neutral-400">Ctrl + (+) / (+):</span>
              <span className="font-mono font-bold">Zoom In</span>
              <span className="text-neutral-400">Ctrl + (-) / (-):</span>
              <span className="font-mono font-bold">Zoom Out</span>
              <span className="text-neutral-400">Ctrl + 0 / (F):</span>
              <span className="font-mono font-bold">Fit Halaman</span>
              <span className="text-neutral-400">Tombol (W):</span>
              <span className="font-mono font-bold">Fit Lebar</span>
              <span className="text-neutral-400">Klik 2x Canvas:</span>
              <span className="font-mono font-bold">Toggle 100% / Fit</span>
              <span className="text-neutral-400">Klik &amp; Tahan:</span>
              <span className="font-mono font-bold">Geser Posisi (Pan)</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
