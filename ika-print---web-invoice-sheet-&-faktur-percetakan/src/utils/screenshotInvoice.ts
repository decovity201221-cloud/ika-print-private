import { toPng } from 'html-to-image';
import html2canvas from 'html2canvas';
import { Invoice } from '../types/invoice';
import { formatRupiah, detectFixedStandingBannerSize } from '../data/priceCatalog';

export interface ScreenshotResult {
  success: boolean;
  blob?: Blob;
  dataUrl?: string;
  clipboardBlocked?: boolean;
  error?: string;
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(';base64,');
  const contentType = parts[0].split(':')[1] || 'image/png';
  const raw = window.atob(parts[1]);
  const uInt8Array = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) {
    uInt8Array[i] = raw.charCodeAt(i);
  }
  return new Blob([uInt8Array], { type: contentType });
}

export async function captureInvoiceSheet(
  element: HTMLElement
): Promise<{ blob: Blob; dataUrl: string }> {
  const exactWidth = Math.round(
    element.offsetWidth || parseFloat(element.style.width) || 794
  );
  const exactHeight = Math.round(
    element.offsetHeight || parseFloat(element.style.minHeight) || 1123
  );
  const pixelRatio = 2;

  const offscreenContainer = document.createElement('div');
  offscreenContainer.style.position = 'fixed';
  offscreenContainer.style.top = '0px';
  offscreenContainer.style.left = '0px';
  offscreenContainer.style.width = `${exactWidth}px`;
  offscreenContainer.style.height = `${exactHeight}px`;
  offscreenContainer.style.margin = '0px';
  offscreenContainer.style.padding = '0px';
  offscreenContainer.style.border = 'none';
  offscreenContainer.style.overflow = 'hidden';
  offscreenContainer.style.transform = 'none';
  offscreenContainer.style.zIndex = '-9999';
  offscreenContainer.style.pointerEvents = 'none';
  offscreenContainer.style.backgroundColor = '#ffffff';

  const clonedSheet = element.cloneNode(true) as HTMLElement;
  clonedSheet.style.width = `${exactWidth}px`;
  clonedSheet.style.height = `${exactHeight}px`;
  clonedSheet.style.minWidth = `${exactWidth}px`;
  clonedSheet.style.maxWidth = `${exactWidth}px`;
  clonedSheet.style.minHeight = `${exactHeight}px`;
  clonedSheet.style.maxHeight = `${exactHeight}px`;
  clonedSheet.style.margin = '0px';
  clonedSheet.style.transform = 'none';
  clonedSheet.style.transition = 'none';
  clonedSheet.style.position = 'relative';
  clonedSheet.style.top = '0px';
  clonedSheet.style.left = '0px';
  clonedSheet.style.right = 'auto';
  clonedSheet.style.bottom = 'auto';
  clonedSheet.style.boxSizing = 'border-box';
  clonedSheet.style.borderRadius = '0px';
  clonedSheet.style.boxShadow = 'none';

  offscreenContainer.appendChild(clonedSheet);
  document.body.appendChild(offscreenContainer);

  try {
    let dataUrl: string = '';

    try {
      dataUrl = await toPng(clonedSheet, {
        width: exactWidth,
        height: exactHeight,
        canvasWidth: exactWidth * pixelRatio,
        canvasHeight: exactHeight * pixelRatio,
        pixelRatio,
        backgroundColor: '#ffffff',
        skipFonts: true,
        fontEmbedCSS: '',
        cacheBust: true,
        style: {
          margin: '0px',
          transform: 'none',
          transition: 'none',
          position: 'relative',
          top: '0px',
          left: '0px',
          width: `${exactWidth}px`,
          height: `${exactHeight}px`,
          minWidth: `${exactWidth}px`,
          maxWidth: `${exactWidth}px`,
          minHeight: `${exactHeight}px`,
          maxHeight: `${exactHeight}px`,
          boxSizing: 'border-box',
          borderRadius: '0px',
          boxShadow: 'none',
        },
      });
    } catch (primaryErr) {
      console.warn('html-to-image error, trying html2canvas fallback:', primaryErr);
      const canvas = await html2canvas(clonedSheet, {
        scale: pixelRatio,
        width: exactWidth,
        height: exactHeight,
        windowWidth: exactWidth,
        windowHeight: exactHeight,
        x: 0,
        y: 0,
        scrollX: 0,
        scrollY: 0,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
      });
      dataUrl = canvas.toDataURL('image/png');
    }

    if (!dataUrl) {
      throw new Error('Gagal menghasilkan gambar faktur.');
    }

    const blob = dataUrlToBlob(dataUrl);
    return { blob, dataUrl };
  } finally {
    if (offscreenContainer.parentNode) {
      offscreenContainer.parentNode.removeChild(offscreenContainer);
    }
  }
}

export async function copyInvoiceScreenshotToClipboard(
  element: HTMLElement
): Promise<ScreenshotResult> {
  try {
    const { blob, dataUrl } = await captureInvoiceSheet(element);
    let clipboardSuccess = false;
    let clipboardBlocked = false;

    if (
      navigator.clipboard &&
      typeof navigator.clipboard.write === 'function' &&
      typeof ClipboardItem !== 'undefined'
    ) {
      try {
        await navigator.clipboard.write([
          new ClipboardItem({
            'image/png': blob,
          }),
        ]);
        clipboardSuccess = true;
      } catch (clipErr) {
        clipboardBlocked = true;
      }
    } else {
      clipboardBlocked = true;
    }

    return {
      success: clipboardSuccess,
      clipboardBlocked,
      blob,
      dataUrl,
    };
  } catch (err: any) {
    console.error('Error in copyInvoiceScreenshotToClipboard:', err);
    return {
      success: false,
      error: err?.message || 'Gagal memproses screenshot faktur',
    };
  }
}

export async function downloadInvoicePng(
  element: HTMLElement,
  fileName: string = 'Faktur_Ika_Print.png'
): Promise<boolean> {
  try {
    const { dataUrl, blob } = await captureInvoiceSheet(element);
    downloadScreenshotFile(blob || dataUrl, fileName);
    return true;
  } catch (err) {
    console.error('Error downloading invoice PNG:', err);
    return false;
  }
}

export function downloadScreenshotFile(
  dataUrlOrBlob: string | Blob,
  fileName: string = 'Faktur_Ika_Print.png'
): void {
  let url = '';
  if (typeof dataUrlOrBlob === 'string') {
    url = dataUrlOrBlob;
  } else {
    url = URL.createObjectURL(dataUrlOrBlob);
  }
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (typeof dataUrlOrBlob !== 'string') {
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}

export function generateWhatsAppInvoiceText(invoice: Invoice): string {
  let itemsList = '';
  invoice.items.forEach((item, idx) => {
    let sizeInfo = '';
    const fixedBannerSize = detectFixedStandingBannerSize(
      item.name,
      item.fixedSizeLabel,
      item.isFixedSizeProduct
    );
    if (fixedBannerSize) {
      sizeInfo = ` [Ukuran Fix: ${fixedBannerSize}]`;
    } else if (item.isIndoorFixedRoll && item.fixedDimensionCm && item.variableDimensionCm) {
      sizeInfo = ` [Roll Fix: ${item.fixedDimensionCm}cm x Pjg: ${item.variableDimensionCm}cm (${item.variableDimensionCm / 100}m lari)]`;
    } else if (
      (item.category === 'Outdoor' || item.category === 'Indoor') &&
      item.widthMeter &&
      item.heightMeter
    ) {
      sizeInfo = ` (${item.widthMeter}x${item.heightMeter}m)`;
    }
    itemsList += `${idx + 1}. *${item.name}*${sizeInfo}\n`;
    itemsList += `   ${item.qty} ${item.unit} @ ${formatRupiah(item.unitPrice)} = *${formatRupiah(item.subtotal)}*\n`;
    if (item.notes) {
      itemsList += `   _Ket: ${item.notes}_\n`;
    }
  });

  const hasSub1mBanner = invoice.items.some(
    (item) =>
      (item.category === 'Outdoor' ||
        item.name.toLowerCase().includes('banner') ||
        item.name.toLowerCase().includes('spanduk') ||
        item.name.toLowerCase().includes('baliho')) &&
      item.widthMeter &&
      item.heightMeter &&
      (item.widthMeter < 1 || item.heightMeter < 1)
  );

  const bannerNote = hasSub1mBanner
    ? `\n_*Catatan:* Untuk Ukuran banner dibawah 1m kami kenakan harga minim 1m._\n`
    : '';

  return `*FAKTUR PENJUALAN IKA PRINT*
================================
*Tanggal:* ${invoice.date}

*Rincian Pesanan:*
${itemsList}================================
*Subtotal:* ${formatRupiah(invoice.subtotal)}
${invoice.discountTotal > 0 ? `*Diskon:* -${formatRupiah(invoice.discountTotal)}\n` : ''}${invoice.taxAmount > 0 ? `*PPN (${invoice.taxPercent}%):* +${formatRupiah(invoice.taxAmount)}\n` : ''}*TOTAL:* *${formatRupiah(invoice.grandTotal)}*
${bannerNote}
*Pembayaran Ika Print :*
Rekening a.n. *PURWATI SPD* :
- BNI : 1922-3129-82
- BRI : 7320-0100-2938-505
- BCA : 6280-6438-30
- MANDIRI : 1290-0202-93128
${invoice.notes ? `\n*${invoice.notes}*\n` : ''}
_CETAK CEPAT TEPAT HEMAT KUALITAS HEBAT_
_Barang yang sudah dicetak tidak dapat dibatalkan._`;
}
