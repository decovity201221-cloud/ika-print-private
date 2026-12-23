/**
 * AI Design Humanizer v2.0 — Core Type Definitions
 * Covers all 6 core engines specified in the PRD:
 * 1. Design Personality Engine
 * 2. Design Token Intelligence
 * 3. Anti-Template Engine
 * 4. Layout Intelligence Engine
 * 5. Component Intelligence Engine
 * 6. Visual Quality Analyzer & Automated Refinement
 */

export type DesignPersonalityId =
  | 'corporate-modern'
  | 'swiss-minimalist'
  | 'editorial'
  | 'brutalist'
  | 'luxury-minimal'
  | 'technical-dev'
  | 'contemporary-product';

export type DesignMode =
  | 'contextual-professional'
  | 'brand-guided'
  | 'creative-exploration';

export type ElevationStyle = 'flat-hairline' | 'subtle-surface' | 'soft-shadow';

export type RadiusScale = 'sharp' | 'balanced' | 'refined';

export type DensityScale = 'compact' | 'comfortable' | 'spacious';

export interface ColorPalette {
  brandPrimary: string;
  brandSecondary: string;
  accent: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
}

export interface DesignPersonality {
  id: DesignPersonalityId;
  name: string;
  shortLabel: string;
  description: string;
  bestFor: string[];
  characteristics: string[];
  fontDisplay: string;
  fontBody: string;
  fontMono: string;
  googleFontsUrl?: string;
  defaultRadius: RadiusScale;
  defaultElevation: ElevationStyle;
  defaultDensity: DensityScale;
  light: ColorPalette;
  dark: ColorPalette;
  layoutNotes: string;
  antiTemplateNotes: string;
}

export interface ContextProfile {
  productCategory: string;
  industry: string;
  targetAudience: string;
  brandPositioning: string;
  primaryGoal: string;
  contentType: string;
  complexity: 'Tinggi' | 'Menengah' | 'Ringan';
  platform: string;
  recommendedPersonality: DesignPersonalityId;
  rationale: string;
}

export interface BrandOverrides {
  primaryColor?: string;
  accentColor?: string;
  fontDisplay?: string;
  fontBody?: string;
}

export interface AntiTemplateOptions {
  reduceCardNesting: boolean;
  simplifyGradients: boolean;
  flattenShadows: boolean;
  cleanStaticPills: boolean;
  enforceTabularNums: boolean;
  refineFocusRings: boolean;
  respectReducedMotion: boolean;
  balanceHeadings: boolean;
}

export interface HumanizerSettings {
  mode: DesignMode;
  personalityId: DesignPersonalityId;
  radiusScale: RadiusScale;
  elevationStyle: ElevationStyle;
  densityScale: DensityScale;
  spacingBase: 4 | 6 | 8;
  brandOverrides: BrandOverrides;
  antiTemplate: AntiTemplateOptions;
  isRefined: boolean;
  lastRefinedAt?: string;
}

export type AuditCategoryId =
  | 'layout'
  | 'typography'
  | 'color'
  | 'components'
  | 'hierarchy'
  | 'spacing'
  | 'brand'
  | 'responsive';

export interface AuditCategoryScore {
  id: AuditCategoryId;
  label: string;
  weight: number; // percentage, sums to 100
  score: number; // 0..100
  weightedContribution: number;
  summary: string;
  measuredValue: string;
}

export type IssueSeverity = 'Critical' | 'High' | 'Medium' | 'Low';

export interface DetectedIssue {
  id: string;
  category: AuditCategoryId;
  title: string;
  severity: IssueSeverity;
  count: number;
  recommendation: string;
  autoFixable: boolean;
}

export interface LiveDomMetrics {
  totalElements: number;
  cardLikeCount: number;
  nestedBorderCount: number;
  heavyShadowCount: number;
  gradientCount: number;
  roundedFullStaticCount: number;
  pulsingDotCount: number;
  thickLeftBorderCount: number;
  buttonCount: number;
  singleLineButtonRatio: number;
  numericTextCount: number;
  tabularNumRatio: number;
  headingCount: number;
  h1Count: number;
  activeFontFamilies: string[];
  hasHorizontalOverflow: boolean;
  viewportWidth: number;
  textBgContrastRatio: number;
  accentBgContrastRatio: number;
  unlabeledButtonCount: number;
}

export interface QualityGateCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
  critical: boolean;
}

export type ScoreBand =
  | 'Poor'
  | 'Needs Improvement'
  | 'Acceptable'
  | 'Professional'
  | 'Excellent';

export interface DesignAuditReport {
  timestamp: string;
  overallScore: number;
  band: ScoreBand;
  categories: AuditCategoryScore[];
  issues: DetectedIssue[];
  metrics: LiveDomMetrics;
  gateChecks: QualityGateCheck[];
  gatePassed: boolean;
}

export interface BeforeAfterComparison {
  before: DesignAuditReport;
  after: DesignAuditReport;
  scoreDelta: number;
  fixedIssues: DetectedIssue[];
  remainingIssues: DetectedIssue[];
  regressions: DetectedIssue[];
  categoryDeltas: Array<{
    id: AuditCategoryId;
    label: string;
    beforeScore: number;
    afterScore: number;
    delta: number;
  }>;
}

export interface RefinementStep {
  id: string;
  stepNumber: number;
  label: string;
  status: 'pending' | 'running' | 'done';
  detail?: string;
}
