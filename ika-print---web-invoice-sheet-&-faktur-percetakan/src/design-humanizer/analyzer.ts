import {
  AuditCategoryScore,
  BeforeAfterComparison,
  DesignAuditReport,
  DetectedIssue,
  HumanizerSettings,
  LiveDomMetrics,
  QualityGateCheck,
  RefinementStep,
  ScoreBand,
} from './types';
import { DESIGN_PERSONALITIES } from './personalities';

// ============================================================
// WCAG 2.2 AA Contrast Ratio Utility
// ============================================================
function parseHexColor(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return [r, g, b];
  }
  return null;
}

function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function calculateContrastRatio(hexA: string, hexB: string): number {
  const rgbA = parseHexColor(hexA);
  const rgbB = parseHexColor(hexB);
  if (!rgbA || !rgbB) return 1;
  const lumA = relativeLuminance(rgbA);
  const lumB = relativeLuminance(rgbB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export function getScoreBand(score: number): ScoreBand {
  if (score >= 90) return 'Excellent';
  if (score >= 75) return 'Professional';
  if (score >= 60) return 'Acceptable';
  if (score >= 40) return 'Needs Improvement';
  return 'Poor';
}

export function getScoreBandLabelId(band: ScoreBand): string {
  switch (band) {
    case 'Excellent':
      return 'Sangat Baik (90–100)';
    case 'Professional':
      return 'Profesional (75–89)';
    case 'Acceptable':
      return 'Layak (60–74)';
    case 'Needs Improvement':
      return 'Perlu Perbaikan (40–59)';
    default:
      return 'Lemah (0–39)';
  }
}

// ============================================================
// Real Live DOM Scanner (skips the humanizer drawer & print sheet)
// ============================================================
function shouldIgnoreElement(el: Element): boolean {
  if (el.closest('[data-humanizer-drawer="true"]')) return true;
  if (el.closest('#print-invoice-sheet')) return true;
  return false;
}

function hasVisibleBorder(style: CSSStyleDeclaration): boolean {
  const bw =
    parseFloat(style.borderTopWidth) +
    parseFloat(style.borderRightWidth) +
    parseFloat(style.borderBottomWidth) +
    parseFloat(style.borderLeftWidth);
  return bw >= 4 && !style.borderTopColor.includes('rgba(0, 0, 0, 0)');
}

export function scanLiveDom(
  settings: HumanizerSettings,
  isDark: boolean
): LiveDomMetrics {
  const personality =
    DESIGN_PERSONALITIES[settings.personalityId] || DESIGN_PERSONALITIES['corporate-modern'];
  const palette = isDark ? personality.dark : personality.light;
  const effectiveAccent =
    settings.mode === 'brand-guided' && settings.brandOverrides.accentColor
      ? settings.brandOverrides.accentColor
      : palette.accent;

  const textBgContrastRatio = calculateContrastRatio(palette.textPrimary, palette.surface);
  const accentBgContrastRatio = calculateContrastRatio(effectiveAccent, palette.surface);

  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return {
      totalElements: 0,
      cardLikeCount: 0,
      nestedBorderCount: 0,
      heavyShadowCount: 0,
      gradientCount: 0,
      roundedFullStaticCount: 0,
      pulsingDotCount: 0,
      thickLeftBorderCount: 0,
      buttonCount: 0,
      singleLineButtonRatio: 1,
      numericTextCount: 0,
      tabularNumRatio: 1,
      headingCount: 0,
      h1Count: 0,
      activeFontFamilies: [personality.fontDisplay, personality.fontMono],
      hasHorizontalOverflow: false,
      viewportWidth: 1440,
      textBgContrastRatio,
      accentBgContrastRatio,
      unlabeledButtonCount: 0,
    };
  }

  const allNodes = Array.from(document.body.querySelectorAll('*')).filter(
    (el) => !shouldIgnoreElement(el)
  );

  let cardLikeCount = 0;
  let nestedBorderCount = 0;
  let heavyShadowCount = 0;
  let gradientCount = 0;
  let roundedFullStaticCount = 0;
  let pulsingDotCount = 0;
  let thickLeftBorderCount = 0;
  let numericTextCount = 0;
  let tabularNumCount = 0;
  let singleLineButtons = 0;
  let buttonCount = 0;
  let unlabeledButtonCount = 0;
  let headingCount = 0;
  let h1Count = 0;
  const fontSet = new Set<string>();

  for (const el of allNodes) {
    const tag = el.tagName.toLowerCase();
    if (tag === 'script' || tag === 'style' || tag === 'svg' || tag === 'path') continue;

    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;

    const rect = el.getBoundingClientRect();
    const className = typeof el.className === 'string' ? el.className : '';

    // Track headings
    if (/^h[1-6]$/.test(tag)) {
      headingCount += 1;
      if (tag === 'h1') h1Count += 1;
    }

    // Track font family usage (top family name only)
    const primaryFont = style.fontFamily.split(',')[0]?.replace(/['"]/g, '').trim();
    if (primaryFont && primaryFont !== 'inherit' && rect.width > 0) {
      fontSet.add(primaryFont);
    }

    // Card-like boxes & nested bordered containers
    const isBordered = hasVisibleBorder(style);
    const radiusPx = parseFloat(style.borderTopLeftRadius) || 0;
    const isCardLike =
      isBordered && radiusPx >= 6 && rect.width >= 120 && rect.height >= 48;
    if (isCardLike) {
      cardLikeCount += 1;
      const parent = el.parentElement;
      if (parent && !shouldIgnoreElement(parent)) {
        const parentStyle = window.getComputedStyle(parent);
        if (hasVisibleBorder(parentStyle) && (parseFloat(parentStyle.borderTopLeftRadius) || 0) >= 6) {
          nestedBorderCount += 1;
        }
      }
    }

    // Heavy shadows (blur >= 16px)
    if (style.boxShadow && style.boxShadow !== 'none') {
      const blurMatch = style.boxShadow.match(/(\d+(\.\d+)?)px\s+(\d+(\.\d+)?)px\s+(\d+(\.\d+)?)px/);
      if (blurMatch && parseFloat(blurMatch[5]) >= 16) {
        heavyShadowCount += 1;
      }
    }

    // Gradients
    if (style.backgroundImage && style.backgroundImage.includes('gradient(')) {
      gradientCount += 1;
    }

    // Static rounded-full pills (non-button / non-input / non-spinner)
    if (
      tag !== 'button' &&
      tag !== 'input' &&
      radiusPx >= 999 &&
      rect.width >= 20 &&
      rect.height >= 14 &&
      rect.height <= 34 &&
      (el.textContent || '').trim().length > 0
    ) {
      roundedFullStaticCount += 1;
    }

    // Decorative pulsing dots
    if (
      className.includes('animate-pulse') &&
      radiusPx >= 999 &&
      rect.width <= 14 &&
      rect.height <= 14
    ) {
      pulsingDotCount += 1;
    }

    // Thick left accent borders
    const bLeft = parseFloat(style.borderLeftWidth) || 0;
    const bTop = parseFloat(style.borderTopWidth) || 0;
    if (bLeft >= 3 && bLeft > bTop * 2) {
      thickLeftBorderCount += 1;
    }

    // Interactive button checks
    if (tag === 'button') {
      buttonCount += 1;
      if (rect.height > 0 && rect.height <= 46) {
        singleLineButtons += 1;
      }
      const text = (el.textContent || '').trim();
      const aria = el.getAttribute('aria-label') || el.getAttribute('title') || '';
      if (!text && !aria) {
        unlabeledButtonCount += 1;
      }
    }

    // Numeric / financial text checks
    if (el.children.length === 0) {
      const txt = (el.textContent || '').trim();
      if (txt && (txt.includes('Rp') || /\d{1,3}(\.\d{3})+/.test(txt) || /^\d+%$/.test(txt))) {
        numericTextCount += 1;
        const fvn = style.fontVariantNumeric || '';
        const isMono = style.fontFamily.toLowerCase().includes('mono');
        if (fvn.includes('tabular-nums') || isMono) {
          tabularNumCount += 1;
        }
      }
    }
  }

  const singleLineButtonRatio =
    buttonCount > 0 ? Math.round((singleLineButtons / buttonCount) * 100) / 100 : 1;
  const tabularNumRatio =
    numericTextCount > 0 ? Math.round((tabularNumCount / numericTextCount) * 100) / 100 : 1;

  const hasHorizontalOverflow =
    document.documentElement.scrollWidth > window.innerWidth + 2;

  return {
    totalElements: allNodes.length,
    cardLikeCount,
    nestedBorderCount,
    heavyShadowCount,
    gradientCount,
    roundedFullStaticCount,
    pulsingDotCount,
    thickLeftBorderCount,
    buttonCount,
    singleLineButtonRatio,
    numericTextCount,
    tabularNumRatio,
    headingCount,
    h1Count,
    activeFontFamilies: Array.from(fontSet).slice(0, 6),
    hasHorizontalOverflow,
    viewportWidth: window.innerWidth,
    textBgContrastRatio,
    accentBgContrastRatio,
    unlabeledButtonCount,
  };
}

// ============================================================
// Weighted Visual Quality Analyzer (PRD §8.1 exact weights)
// ============================================================
function clampScore(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function runDesignAudit(
  settings: HumanizerSettings,
  isDark: boolean
): DesignAuditReport {
  const m = scanLiveDom(settings, isDark);
  const issues: DetectedIssue[] = [];

  // 1. Layout & Composition (20%)
  let layoutScore = 94;
  if (m.nestedBorderCount > 0) {
    const penalty = Math.min(28, m.nestedBorderCount * 3);
    layoutScore -= penalty;
    issues.push({
      id: 'nested-cards',
      category: 'layout',
      title: 'Tumpukan kotak berbingkai bersarang (cards within cards)',
      severity: m.nestedBorderCount >= 6 ? 'High' : 'Medium',
      count: m.nestedBorderCount,
      recommendation:
        'Kurangi border berlapis dan pisahkan konten menggunakan ruang putih atau garis tipis horizontal.',
      autoFixable: true,
    });
  }
  if (m.cardLikeCount > 45) {
    layoutScore -= Math.min(14, Math.floor((m.cardLikeCount - 45) / 5));
    issues.push({
      id: 'card-overuse',
      category: 'layout',
      title: 'Penggunaan kontainer kartu terlalu sering',
      severity: 'Medium',
      count: m.cardLikeCount,
      recommendation:
        'Gunakan card hanya bila membutuhkan pengelompokan yang jelas; gunakan tabel/divider untuk daftar padat.',
      autoFixable: true,
    });
  }
  if (m.thickLeftBorderCount > 0) {
    layoutScore -= Math.min(10, m.thickLeftBorderCount * 3);
    issues.push({
      id: 'thick-left-border',
      category: 'layout',
      title: 'Aksen garis kiri tebal bergaya template generik',
      severity: 'Low',
      count: m.thickLeftBorderCount,
      recommendation:
        'Ganti garis aksen kiri tebal dengan border tipis merata atau kontras latar yang halus.',
      autoFixable: true,
    });
  }
  layoutScore = clampScore(layoutScore + (settings.antiTemplate.reduceCardNesting ? 6 : 0));

  // 2. Typography (15%)
  let typoScore = 92;
  if (m.activeFontFamilies.length > 3) {
    typoScore -= Math.min(18, (m.activeFontFamilies.length - 3) * 6);
    issues.push({
      id: 'too-many-fonts',
      category: 'typography',
      title: 'Jumlah jenis huruf melebihi aturan 2+1',
      severity: 'Medium',
      count: m.activeFontFamilies.length,
      recommendation:
        'Batasi maksimal 2 keluarga huruf utama (Display + Body) dan 1 monospace untuk angka.',
      autoFixable: true,
    });
  }
  if (m.tabularNumRatio < 0.85 && m.numericTextCount > 0) {
    const missing = Math.round(m.numericTextCount * (1 - m.tabularNumRatio));
    typoScore -= Math.min(20, Math.round((1 - m.tabularNumRatio) * 28));
    issues.push({
      id: 'tabular-nums',
      category: 'typography',
      title: 'Angka finansial belum seluruhnya memakai tabular numerals',
      severity: 'High',
      count: missing,
      recommendation:
        'Aktifkan font-variant-numeric: tabular-nums pada seluruh nominal Rupiah, kuantitas, dan metrik.',
      autoFixable: true,
    });
  }
  typoScore = clampScore(
    typoScore + (settings.antiTemplate.enforceTabularNums ? 5 : 0) + (settings.antiTemplate.balanceHeadings ? 3 : 0)
  );

  // 3. Color System (10%)
  let colorScore = 94;
  if (m.textBgContrastRatio < 4.5) {
    colorScore -= 35;
    issues.push({
      id: 'low-text-contrast',
      category: 'color',
      title: 'Kontras teks utama terhadap latar di bawah standar WCAG AA',
      severity: 'Critical',
      count: 1,
      recommendation: `Naikkan rasio kontras teks menjadi ≥ 4.5:1 (saat ini ${m.textBgContrastRatio}:1).`,
      autoFixable: false,
    });
  }
  if (m.accentBgContrastRatio < 3.0) {
    colorScore -= 14;
    issues.push({
      id: 'low-accent-contrast',
      category: 'color',
      title: 'Kontras warna aksen terlalu rendah terhadap permukaan',
      severity: 'High',
      count: 1,
      recommendation: `Sesuaikan aksen agar minimal ≥ 3:1 untuk elemen UI (saat ini ${m.accentBgContrastRatio}:1).`,
      autoFixable: false,
    });
  }
  if (m.gradientCount > 2) {
    colorScore -= Math.min(18, (m.gradientCount - 2) * 5);
    issues.push({
      id: 'excessive-gradients',
      category: 'color',
      title: 'Penggunaan gradien latar tidak esensial',
      severity: 'Medium',
      count: m.gradientCount,
      recommendation:
        'Gunakan warna solid bersih dengan hierarki permukaan halus agar tampilan lebih profesional.',
      autoFixable: true,
    });
  }
  colorScore = clampScore(colorScore + (settings.antiTemplate.simplifyGradients ? 5 : 0));

  // 4. Component Quality (15%)
  let compScore = 93;
  if (m.heavyShadowCount > 2) {
    compScore -= Math.min(20, (m.heavyShadowCount - 2) * 4);
    issues.push({
      id: 'heavy-shadows',
      category: 'components',
      title: 'Bayangan komponen terlalu tebal atau menumpuk',
      severity: 'Medium',
      count: m.heavyShadowCount,
      recommendation:
        'Gunakan gaya elevasi flat-hairline (border 1px halus) dan simpan shadow hanya untuk modal/popover.',
      autoFixable: true,
    });
  }
  if (m.unlabeledButtonCount > 0) {
    compScore -= Math.min(16, m.unlabeledButtonCount * 4);
    issues.push({
      id: 'unlabeled-buttons',
      category: 'components',
      title: 'Tombol ikon tanpa label aksesibilitas (aria-label / title)',
      severity: 'High',
      count: m.unlabeledButtonCount,
      recommendation: 'Tambahkan title atau aria-label yang jelas pada seluruh tombol ikon.',
      autoFixable: false,
    });
  }
  if (m.singleLineButtonRatio < 0.9) {
    compScore -= Math.round((1 - m.singleLineButtonRatio) * 20);
    issues.push({
      id: 'wrapped-buttons',
      category: 'components',
      title: 'Beberapa tombol membungkus ke dua baris',
      severity: 'Low',
      count: Math.round(m.buttonCount * (1 - m.singleLineButtonRatio)),
      recommendation: 'Tambahkan whitespace-nowrap dan rapikan panjang label kontrol.',
      autoFixable: true,
    });
  }
  compScore = clampScore(
    compScore + (settings.antiTemplate.flattenShadows ? 4 : 0) + (settings.antiTemplate.refineFocusRings ? 3 : 0)
  );

  // 5. Visual Hierarchy (15%)
  let hierarchyScore = 91;
  if (m.roundedFullStaticCount > 3) {
    hierarchyScore -= Math.min(22, (m.roundedFullStaticCount - 3) * 3);
    issues.push({
      id: 'static-pills',
      category: 'hierarchy',
      title: 'Metadata statis terlalu banyak dibungkus pill/kapsul',
      severity: m.roundedFullStaticCount >= 8 ? 'High' : 'Medium',
      count: m.roundedFullStaticCount,
      recommendation:
        'Ubah label metadata statis menjadi teks bersih dengan pemisah tipografis (· atau /).',
      autoFixable: true,
    });
  }
  if (m.pulsingDotCount > 0) {
    hierarchyScore -= Math.min(12, m.pulsingDotCount * 4);
    issues.push({
      id: 'pulsing-dots',
      category: 'hierarchy',
      title: 'Titik status dekoratif berkedip (pulsing dot)',
      severity: 'Low',
      count: m.pulsingDotCount,
      recommendation: 'Hapus pulsing dot dekoratif; gunakan hanya untuk telemetry real-time.',
      autoFixable: true,
    });
  }
  if (m.h1Count === 0) {
    hierarchyScore -= 6;
    issues.push({
      id: 'missing-h1',
      category: 'hierarchy',
      title: 'Struktur heading utama (h1) belum terdeteksi di area aktif',
      severity: 'Low',
      count: 1,
      recommendation: 'Pastikan setiap tampilan utama memiliki satu heading h1 yang jelas.',
      autoFixable: false,
    });
  }
  hierarchyScore = clampScore(hierarchyScore + (settings.antiTemplate.cleanStaticPills ? 6 : 0));

  // 6. Spacing (10%)
  let spacingScore = 88;
  if (settings.spacingBase === 4 || settings.spacingBase === 8) spacingScore += 6;
  if (settings.isRefined) spacingScore += 3;
  spacingScore = clampScore(spacingScore);

  // 7. Brand Consistency (10%)
  let brandScore = 88;
  if (settings.isRefined) brandScore += 6;
  if (settings.mode === 'contextual-professional' && settings.personalityId === 'corporate-modern') {
    brandScore += 4;
  } else if (settings.mode === 'brand-guided') {
    brandScore += 3;
  }
  brandScore = clampScore(brandScore);

  // 8. Responsive Quality (5%)
  let responsiveScore = 96;
  if (m.hasHorizontalOverflow) {
    responsiveScore -= 45;
    issues.push({
      id: 'horizontal-overflow',
      category: 'responsive',
      title: 'Terdeteksi overflow horizontal pada viewport aktif',
      severity: 'Critical',
      count: 1,
      recommendation: 'Tambahkan min-w-0 pada flex child atau overflow-x-auto pada tabel lebar.',
      autoFixable: false,
    });
  }
  responsiveScore = clampScore(responsiveScore);

  // Build exact PRD §8.1 weighted table
  const rawCategories: Array<{
    id: AuditCategoryScore['id'];
    label: string;
    weight: number;
    score: number;
    summary: string;
    measuredValue: string;
  }> = [
    {
      id: 'layout',
      label: 'Layout & Composition',
      weight: 20,
      score: layoutScore,
      summary: `${m.cardLikeCount} kontainer · ${m.nestedBorderCount} bersarang`,
      measuredValue: m.nestedBorderCount === 0 ? 'Bersih' : `${m.nestedBorderCount} nested`,
    },
    {
      id: 'typography',
      label: 'Typography',
      weight: 15,
      score: typoScore,
      summary: `${m.activeFontFamilies.length} font · ${Math.round(m.tabularNumRatio * 100)}% tabular`,
      measuredValue: `${m.activeFontFamilies.length} family`,
    },
    {
      id: 'color',
      label: 'Color System',
      weight: 10,
      score: colorScore,
      summary: `Kontras teks ${m.textBgContrastRatio}:1 · ${m.gradientCount} gradien`,
      measuredValue: `${m.textBgContrastRatio}:1`,
    },
    {
      id: 'components',
      label: 'Component Quality',
      weight: 15,
      score: compScore,
      summary: `${m.buttonCount} tombol · ${m.heavyShadowCount} shadow berat`,
      measuredValue: `${Math.round(m.singleLineButtonRatio * 100)}% 1-baris`,
    },
    {
      id: 'hierarchy',
      label: 'Visual Hierarchy',
      weight: 15,
      score: hierarchyScore,
      summary: `${m.roundedFullStaticCount} pill statis · ${m.headingCount} heading`,
      measuredValue: `${m.roundedFullStaticCount} pill`,
    },
    {
      id: 'spacing',
      label: 'Spacing',
      weight: 10,
      score: spacingScore,
      summary: `Skala dasar ${settings.spacingBase}px (${settings.densityScale})`,
      measuredValue: `${settings.spacingBase}px grid`,
    },
    {
      id: 'brand',
      label: 'Brand Consistency',
      weight: 10,
      score: brandScore,
      summary: `Kepribadian: ${DESIGN_PERSONALITIES[settings.personalityId]?.name}`,
      measuredValue: settings.isRefined ? 'Tersinkron' : 'Belum aktif',
    },
    {
      id: 'responsive',
      label: 'Responsive Quality',
      weight: 5,
      score: responsiveScore,
      summary: m.hasHorizontalOverflow ? 'Ada overflow horizontal' : 'Tidak ada overflow horizontal',
      measuredValue: `${m.viewportWidth}px`,
    },
  ];

  const categories: AuditCategoryScore[] = rawCategories.map((c) => ({
    ...c,
    weightedContribution: Math.round((c.score * c.weight) / 100 * 10) / 10,
  }));

  const overallScore = clampScore(
    categories.reduce((acc, c) => acc + (c.score * c.weight) / 100, 0)
  );

  // Quality Gate release conditions (PRD §10)
  const criticalIssues = issues.filter((i) => i.severity === 'Critical');
  const gateChecks: QualityGateCheck[] = [
    {
      id: 'no-critical',
      label: 'Tidak ada masalah visual kritis (Critical)',
      passed: criticalIssues.length === 0,
      detail:
        criticalIssues.length === 0
          ? '0 isu kritis terdeteksi'
          : `${criticalIssues.length} isu kritis perlu ditangani`,
      critical: true,
    },
    {
      id: 'no-overflow',
      label: 'Nol horizontal overflow pada viewport aktif',
      passed: !m.hasHorizontalOverflow,
      detail: m.hasHorizontalOverflow
        ? `Melebar melebihi ${m.viewportWidth}px`
        : `Aman pada ${m.viewportWidth}px`,
      critical: true,
    },
    {
      id: 'contrast-aa',
      label: 'Kontras teks memenuhi WCAG 2.2 AA (≥ 4.5:1)',
      passed: m.textBgContrastRatio >= 4.5,
      detail: `Rasio terukur ${m.textBgContrastRatio}:1`,
      critical: true,
    },
    {
      id: 'tokens-active',
      label: 'Design tokens terpusat aktif dan konsisten',
      passed: settings.isRefined,
      detail: settings.isRefined
        ? `Token ${DESIGN_PERSONALITIES[settings.personalityId]?.name} aktif`
        : 'Jalankan refinement untuk mengaktifkan token',
      critical: true,
    },
    {
      id: 'font-rule',
      label: 'Aturan tipografi 2+1 font terpenuhi',
      passed: m.activeFontFamilies.length <= 3,
      detail: `${m.activeFontFamilies.length} keluarga font terdeteksi`,
      critical: false,
    },
    {
      id: 'tabular-figures',
      label: 'Angka finansial memakai tabular numerals (≥ 85%)',
      passed: m.numericTextCount === 0 || m.tabularNumRatio >= 0.85,
      detail: `${Math.round(m.tabularNumRatio * 100)}% angka sejajar vertikal`,
      critical: false,
    },
    {
      id: 'accessible-buttons',
      label: 'Semua tombol ikon memiliki label aksesibel',
      passed: m.unlabeledButtonCount === 0,
      detail:
        m.unlabeledButtonCount === 0
          ? `${m.buttonCount} tombol memiliki label`
          : `${m.unlabeledButtonCount} tombol ikon tanpa title/aria-label`,
      critical: false,
    },
  ];

  const gatePassed = gateChecks
    .filter((g) => g.critical)
    .every((g) => g.passed);

  return {
    timestamp: new Date().toISOString(),
    overallScore,
    band: getScoreBand(overallScore),
    categories,
    issues: issues.sort((a, b) => {
      const rank = { Critical: 0, High: 1, Medium: 2, Low: 3 };
      return rank[a.severity] - rank[b.severity];
    }),
    metrics: m,
    gateChecks,
    gatePassed,
  };
}

// ============================================================
// Before & After Snapshot Comparator (PRD §8.4)
// ============================================================
export function compareAudits(
  before: DesignAuditReport,
  after: DesignAuditReport
): BeforeAfterComparison {
  const afterIssueIds = new Set(after.issues.map((i) => i.id));
  const beforeIssueIds = new Set(before.issues.map((i) => i.id));

  const fixedIssues = before.issues.filter((i) => !afterIssueIds.has(i.id));
  const remainingIssues = after.issues.filter((i) => beforeIssueIds.has(i.id));
  const regressions = after.issues.filter((i) => !beforeIssueIds.has(i.id));

  const categoryDeltas = before.categories.map((bc) => {
    const ac = after.categories.find((c) => c.id === bc.id) || bc;
    return {
      id: bc.id,
      label: bc.label,
      beforeScore: bc.score,
      afterScore: ac.score,
      delta: ac.score - bc.score,
    };
  });

  return {
    before,
    after,
    scoreDelta: after.overallScore - before.overallScore,
    fixedIssues,
    remainingIssues,
    regressions,
    categoryDeltas,
  };
}

// ============================================================
// 14-Step Automated Refinement Pipeline (PRD §9)
// ============================================================
export function createRefinementPipelineSteps(): RefinementStep[] {
  const labels = [
    'Inspeksi struktur proyek & DOM aktif',
    'Identifikasi sistem desain yang ada',
    'Analisis konteks produk percetakan Ika Print',
    'Deteksi pola visual generik (Anti-Template)',
    'Tentukan kepribadian desain optimal',
    'Bangkitkan design tokens terpusat',
    'Sempurnakan hirarki tipografi & tabular numerals',
    'Sempurnakan komposisi & tata letak ruang',
    'Optimalkan sistem warna & rasio kontras WCAG AA',
    'Ratakan kedalaman bayangan & border komponen',
    'Validasi perilaku responsif & overflow',
    'Jalankan validasi visual & audit skor',
    'Verifikasi seluruh fitur bisnis tetap utuh',
    'Susun laporan akhir & cek Quality Gate',
  ];

  return labels.map((label, idx) => ({
    id: `step_${idx + 1}`,
    stepNumber: idx + 1,
    label,
    status: 'pending',
  }));
}
