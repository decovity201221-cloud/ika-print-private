import {
  ColorPalette,
  DesignPersonality,
  HumanizerSettings,
  RadiusScale,
  DensityScale,
} from './types';
import {
  DEFAULT_HUMANIZER_SETTINGS,
  DESIGN_PERSONALITIES,
} from './personalities';

export const HUMANIZER_STORAGE_KEY = 'ikaprint_design_humanizer_v2';
export const HUMANIZER_SNAPSHOT_KEY = 'ikaprint_design_humanizer_snapshots_v2';

const RADIUS_TOKENS: Record<RadiusScale, { sm: string; md: string; lg: string; xl: string }> = {
  sharp: { sm: '2px', md: '4px', lg: '6px', xl: '8px' },
  balanced: { sm: '4px', md: '6px', lg: '8px', xl: '12px' },
  refined: { sm: '6px', md: '8px', lg: '12px', xl: '16px' },
};

const DENSITY_SPACING: Record<
  DensityScale,
  { xs: string; sm: string; md: string; lg: string; xl: string; xxl: string }
> = {
  compact: { xs: '4px', sm: '6px', md: '10px', lg: '14px', xl: '18px', xxl: '24px' },
  comfortable: { xs: '4px', sm: '8px', md: '12px', lg: '16px', xl: '24px', xxl: '32px' },
  spacious: { xs: '6px', sm: '10px', md: '16px', lg: '22px', xl: '32px', xxl: '44px' },
};

const LOADED_FONT_URLS = new Set<string>();

function ensureGoogleFontLoaded(url?: string) {
  if (!url || typeof document === 'undefined' || LOADED_FONT_URLS.has(url)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = url;
  link.setAttribute('data-humanizer-font', 'true');
  document.head.appendChild(link);
  LOADED_FONT_URLS.add(url);
}

function getEffectivePalette(
  personality: DesignPersonality,
  isDark: boolean,
  settings: HumanizerSettings
): ColorPalette {
  const base = isDark ? personality.dark : personality.light;
  if (settings.mode !== 'brand-guided') return base;
  return {
    ...base,
    brandPrimary: settings.brandOverrides.primaryColor || base.brandPrimary,
    accent: settings.brandOverrides.accentColor || base.accent,
  };
}

export function applyHumanizerSettings(
  settings: HumanizerSettings,
  isDark: boolean
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const personality =
    DESIGN_PERSONALITIES[settings.personalityId] || DESIGN_PERSONALITIES['corporate-modern'];

  ensureGoogleFontLoaded(personality.googleFontsUrl);

  const palette = getEffectivePalette(personality, isDark, settings);
  const radii = RADIUS_TOKENS[settings.radiusScale];
  const space = DENSITY_SPACING[settings.densityScale];

  const fontDisplay =
    (settings.mode === 'brand-guided' && settings.brandOverrides.fontDisplay) ||
    personality.fontDisplay;
  const fontBody =
    (settings.mode === 'brand-guided' && settings.brandOverrides.fontBody) ||
    personality.fontBody;

  // Root dataset flags for scoped styling
  root.setAttribute('data-personality', personality.id);
  root.setAttribute('data-design-mode', settings.mode);
  root.setAttribute('data-elevation', settings.elevationStyle);
  root.setAttribute('data-radius', settings.radiusScale);
  root.setAttribute('data-density', settings.densityScale);
  root.setAttribute('data-humanized', settings.isRefined ? 'on' : 'off');
  root.setAttribute(
    'data-anti-shadow',
    settings.antiTemplate.flattenShadows ? 'on' : 'off'
  );
  root.setAttribute(
    'data-anti-gradient',
    settings.antiTemplate.simplifyGradients ? 'on' : 'off'
  );
  root.setAttribute(
    'data-tabular-nums',
    settings.antiTemplate.enforceTabularNums ? 'on' : 'off'
  );

  // Typography tokens
  root.style.setProperty(
    '--font-display',
    `"${fontDisplay}", "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif`
  );
  root.style.setProperty(
    '--font-body',
    `"${fontBody}", "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif`
  );
  root.style.setProperty(
    '--font-mono',
    `"${personality.fontMono}", "JetBrains Mono", ui-monospace, monospace`
  );

  // Color tokens
  root.style.setProperty('--color-brand-primary', palette.brandPrimary);
  root.style.setProperty('--color-brand-secondary', palette.brandSecondary);
  root.style.setProperty('--color-accent', palette.accent);
  root.style.setProperty('--color-background', palette.background);
  root.style.setProperty('--color-surface', palette.surface);
  root.style.setProperty('--color-surface-elevated', palette.surfaceElevated);
  root.style.setProperty('--color-border', palette.border);
  root.style.setProperty('--color-text-primary', palette.textPrimary);
  root.style.setProperty('--color-text-secondary', palette.textSecondary);
  root.style.setProperty('--color-text-muted', palette.textMuted);
  root.style.setProperty('--color-success', palette.success);
  root.style.setProperty('--color-warning', palette.warning);
  root.style.setProperty('--color-danger', palette.danger);
  root.style.setProperty('--color-info', palette.info);

  // Spacing tokens (4, 8, 12, 16, 24, 32, 48, 64, 96 scale base)
  root.style.setProperty('--space-base', `${settings.spacingBase}px`);
  root.style.setProperty('--space-xs', space.xs);
  root.style.setProperty('--space-sm', space.sm);
  root.style.setProperty('--space-md', space.md);
  root.style.setProperty('--space-lg', space.lg);
  root.style.setProperty('--space-xl', space.xl);
  root.style.setProperty('--space-2xl', space.xxl);

  // Radius tokens
  root.style.setProperty('--radius-sm', radii.sm);
  root.style.setProperty('--radius-md', radii.md);
  root.style.setProperty('--radius-lg', radii.lg);
  root.style.setProperty('--radius-xl', radii.xl);

  // Elevation tokens
  if (settings.elevationStyle === 'flat-hairline') {
    root.style.setProperty('--elevation-card', 'none');
    root.style.setProperty('--elevation-popover', '0 4px 16px rgba(15, 23, 42, 0.08)');
  } else if (settings.elevationStyle === 'subtle-surface') {
    root.style.setProperty('--elevation-card', '0 1px 2px rgba(15, 23, 42, 0.04)');
    root.style.setProperty('--elevation-popover', '0 6px 20px rgba(15, 23, 42, 0.1)');
  } else {
    root.style.setProperty('--elevation-card', '0 2px 8px rgba(15, 23, 42, 0.07)');
    root.style.setProperty('--elevation-popover', '0 10px 28px rgba(15, 23, 42, 0.14)');
  }
}

export function generateCssTokenExport(settings: HumanizerSettings): string {
  const personality =
    DESIGN_PERSONALITIES[settings.personalityId] || DESIGN_PERSONALITIES['corporate-modern'];
  const radii = RADIUS_TOKENS[settings.radiusScale];
  const space = DENSITY_SPACING[settings.densityScale];
  const light = getEffectivePalette(personality, false, settings);
  const dark = getEffectivePalette(personality, true, settings);

  const fontDisplay =
    (settings.mode === 'brand-guided' && settings.brandOverrides.fontDisplay) ||
    personality.fontDisplay;
  const fontBody =
    (settings.mode === 'brand-guided' && settings.brandOverrides.fontBody) ||
    personality.fontBody;

  return `/* Design Tokens — ${personality.name} (${settings.mode}) */
:root {
  --font-display: "${fontDisplay}", sans-serif;
  --font-body: "${fontBody}", sans-serif;
  --font-mono: "${personality.fontMono}", monospace;

  --color-brand-primary: ${light.brandPrimary};
  --color-brand-secondary: ${light.brandSecondary};
  --color-accent: ${light.accent};
  --color-background: ${light.background};
  --color-surface: ${light.surface};
  --color-surface-elevated: ${light.surfaceElevated};
  --color-border: ${light.border};
  --color-text-primary: ${light.textPrimary};
  --color-text-secondary: ${light.textSecondary};
  --color-text-muted: ${light.textMuted};
  --color-success: ${light.success};
  --color-warning: ${light.warning};
  --color-danger: ${light.danger};
  --color-info: ${light.info};

  --space-xs: ${space.xs};
  --space-sm: ${space.sm};
  --space-md: ${space.md};
  --space-lg: ${space.lg};
  --space-xl: ${space.xl};
  --space-2xl: ${space.xxl};

  --radius-sm: ${radii.sm};
  --radius-md: ${radii.md};
  --radius-lg: ${radii.lg};
  --radius-xl: ${radii.xl};
}

.dark {
  --color-brand-primary: ${dark.brandPrimary};
  --color-brand-secondary: ${dark.brandSecondary};
  --color-accent: ${dark.accent};
  --color-background: ${dark.background};
  --color-surface: ${dark.surface};
  --color-surface-elevated: ${dark.surfaceElevated};
  --color-border: ${dark.border};
  --color-text-primary: ${dark.textPrimary};
  --color-text-secondary: ${dark.textSecondary};
  --color-text-muted: ${dark.textMuted};
  --color-success: ${dark.success};
  --color-warning: ${dark.warning};
  --color-danger: ${dark.danger};
  --color-info: ${dark.info};
}
`;
}

export function loadHumanizerSettings(): HumanizerSettings {
  if (typeof window === 'undefined') return DEFAULT_HUMANIZER_SETTINGS;
  try {
    const raw = localStorage.getItem(HUMANIZER_STORAGE_KEY);
    if (!raw) return DEFAULT_HUMANIZER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<HumanizerSettings>;
    return {
      ...DEFAULT_HUMANIZER_SETTINGS,
      ...parsed,
      brandOverrides: {
        ...DEFAULT_HUMANIZER_SETTINGS.brandOverrides,
        ...(parsed.brandOverrides || {}),
      },
      antiTemplate: {
        ...DEFAULT_HUMANIZER_SETTINGS.antiTemplate,
        ...(parsed.antiTemplate || {}),
      },
    };
  } catch {
    return DEFAULT_HUMANIZER_SETTINGS;
  }
}

export function saveHumanizerSettings(settings: HumanizerSettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(HUMANIZER_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}
