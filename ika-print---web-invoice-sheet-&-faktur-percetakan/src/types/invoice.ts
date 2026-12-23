export type InvoiceStatus = 'LUNAS' | 'DP' | 'BELUM_DIBAYAR' | 'BELUM_LUNAS';

export function formatInvoiceStatus(status: InvoiceStatus | string): string {
  if (status === 'LUNAS') return 'LUNAS';
  if (status === 'DP') return 'DP / SEBAGIAN';
  return 'BELUM DIBAYAR';
}

export type PaymentMethod =
  | 'TUNAI'
  | 'TRANSFER_BCA'
  | 'TRANSFER_MANDIRI'
  | 'TRANSFER_BRI'
  | 'TRANSFER_BNI'
  | 'QRIS'
  | 'TEMPO';

export type ProductCategory =
  | 'Document'
  | 'Outdoor'
  | 'Indoor'
  | 'Finishing'
  | 'Lain-Lain'
  | 'Custom';

export interface InvoiceItem {
  id: string;
  category: ProductCategory;
  name: string;
  printMode?: string;
  unit: 'lembar' | 'meter' | 'pcs' | 'buku' | 'set' | 'rim' | 'box';
  widthMeter?: number;
  heightMeter?: number;
  // Fixed Non-Editable Size Product (e.g., X-Banner Flexy/Albatros, Roll Banner Flexy/Albatros):
  isFixedSizeProduct?: boolean;
  fixedSizeLabel?: string; // e.g., '60 x 160 cm' or '80 x 200 cm'
  // Indoor / Fixed Roll Dimension Properties:
  isIndoorFixedRoll?: boolean;
  fixedDimensionSide?: 'width' | 'height'; // which dimension is locked (usually width = roll width)
  fixedDimensionCm?: number; // e.g., 120 cm (1.2m), 100 cm (1.0m), 150 cm (1.5m), or 35 cm (DTF)
  variableDimensionCm?: number; // e.g., 100 cm, 150 cm, 200 cm (variable running length)
  dimensionUnit?: 'cm' | 'm';
  qty: number;
  unitPrice: number;
  discountPercent?: number;
  subtotal: number;
  notes?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  date: string;
  dueDate?: string;
  customerName?: string;
  customerPhone?: string;
  customerCompany?: string;
  customerAddress?: string;
  status: InvoiceStatus;
  paymentMethod: PaymentMethod;
  cashierName?: string;
  items: InvoiceItem[];
  subtotal: number;
  discountTotal: number;
  taxPercent: number;
  taxAmount: number;
  grandTotal: number;
  paidAmount: number;
  remainingAmount: number;
  notes?: string;
  terms?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomPriceTier {
  label: string;
  minQty: number;
  maxQty?: number;
  price: number;
}

export interface CatalogItem {
  id: string;
  category: ProductCategory;
  name: string;
  printMode?: string;
  defaultUnit: 'lembar' | 'meter' | 'pcs' | 'buku' | 'set' | 'rim' | 'box';
  tiers?: {
    t1_20: number;
    t21_50: number;
    t51_100: number;
    t101_250: number;
    t250plus: number;
  };
  customTiers?: CustomPriceTier[];
  minOrderQty?: number;
  basePrice: number;
  unitLabel?: string;
  description?: string;
  // Catalog metadata for indoor/fixed roll materials
  fixedRollWidthCm?: number; // e.g. 120 for 1.2m, 100 for 1.0m, 150 for 1.5m, 35 for 35cm DTF
  // Catalog metadata for fixed size standing banners (X-Banner, Roll Banner)
  isFixedSizeProduct?: boolean;
  fixedSizeLabel?: string; // e.g. '60 x 160 cm' or '80 x 200 cm'
}

export interface InvoiceStats {
  totalInvoices: number;
  totalRevenue: number;
  totalPaid: number;
  totalUnpaid: number;
  countLunas: number;
  countBelumLunas: number;
  countDP: number;
  countDibatalkan: number;
}
