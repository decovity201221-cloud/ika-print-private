import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Palette,
  SlidersHorizontal,
  ShieldCheck,
  BarChart3,
  Copy,
  Check,
  Download,
  RotateCcw,
  Play,
  AlertTriangle,
  CheckCircle2,
  Circle,
  RefreshCw,
} from 'lucide-react';
import {
  BeforeAfterComparison,
  DesignAuditReport,
  DesignMode,
  DesignPersonalityId,
  DensityScale,
  ElevationStyle,
  HumanizerSettings,
  RadiusScale,
  RefinementStep,
} from '../design-humanizer/types';
import {
  DEFAULT_HUMANIZER_SETTINGS,
  DESIGN_PERSONALITIES,
  FONT_OPTIONS,
  IKA_PRINT_CONTEXT,
  PERSONALITY_LIST,
} from '../design-humanizer/personalities';
import { generateCssTokenExport } from '../design-humanizer/applyTokens';
import {
  calculateContrastRatio,
  compareAudits,
  createRefinementPipelineSteps,
  getScoreBandLabelId,
  runDesignAudit,
} from '../design-humanizer/analyzer';

interface DesignHumanizerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  settings: HumanizerSettings;
  onChangeSettings: (next: HumanizerSettings) => void;
  isDark: boolean;
}

type DrawerTab = 'personality' | 'tokens' | 'antitemplate' | 'audit';

export const DesignHumanizerDrawer: React.FC<DesignHumanizerDrawerProps> = ({
  isOpen,
  onClose,
  settings,
  onChangeSettings,
  isDark,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('audit');
  const [auditReport, setAuditReport] = useState<DesignAuditReport | null>(null);
  const [beforeSnapshot, setBeforeSnapshot] = useState<DesignAuditReport | null>(null);
  const [comparison, setComparison] = useState<BeforeAfterComparison | null>(null);
  const [copiedCss, setCopiedCss] = useState<boolean>(false);
  const [isRefining, setIsRefining] = useState<boolean>(false);
  const [pipelineSteps, setPipelineSteps] = useState<RefinementStep[]>(
    createRefinementPipelineSteps
  );

  const refreshAudit = useCallback(
    (targetSettings: HumanizerSettings = settings) => {
      // Allow DOM styles/vars to settle before scanning
      setTimeout(() => {
        const report = runDesignAudit(targetSettings, isDark);
        setAuditReport(report);
        if (beforeSnapshot) {
          setComparison(compareAudits(beforeSnapshot, report));
        }
      }, 60);
    },
    [settings, isDark, beforeSnapshot]
  );

  useEffect(() => {
    if (isOpen) {
      const report = runDesignAudit(settings, isDark);
      setAuditReport(report);
    }
  }, [isOpen, settings, isDark]);

  if (!isOpen) return null;

  const activePersonality =
    DESIGN_PERSONALITIES[settings.personalityId] || DESIGN_PERSONALITIES['corporate-modern'];
  const effectivePalette = isDark ? activePersonality.dark : activePersonality.light;
  const effectiveAccent =
    settings.mode === 'brand-guided' && settings.brandOverrides.accentColor
      ? settings.brandOverrides.accentColor
      : effectivePalette.accent;
  const effectivePrimary =
    settings.mode === 'brand-guided' && settings.brandOverrides.primaryColor
      ? settings.brandOverrides.primaryColor
      : effectivePalette.brandPrimary;

  const textContrast = calculateContrastRatio(
    effectivePalette.textPrimary,
    effectivePalette.surface
  );
  const accentContrast = calculateContrastRatio(effectiveAccent, effectivePalette.surface);

  const updateSettings = (partial: Partial<HumanizerSettings>) => {
    const next = { ...settings, ...partial };
    onChangeSettings(next);
  };

  const handleSelectPersonality = (id: DesignPersonalityId) => {
    const p = DESIGN_PERSONALITIES[id];
    const next: HumanizerSettings = {
      ...settings,
      personalityId: id,
      radiusScale: p.defaultRadius,
      elevationStyle: p.defaultElevation,
      densityScale: p.defaultDensity,
      isRefined: true,
    };
    onChangeSettings(next);
  };

  const handleCopyCss = async () => {
    const css = generateCssTokenExport(settings);
    try {
      await navigator.clipboard.writeText(css);
      setCopiedCss(true);
      setTimeout(() => setCopiedCss(false), 2000);
    } catch {
      // silent fallback
    }
  };

  const handleDownloadCss = () => {
    const css = generateCssTokenExport(settings);
    const blob = new Blob([css], { type: 'text/css;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `design-tokens-${settings.personalityId}.css`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCaptureBefore = () => {
    const snap = runDesignAudit(settings, isDark);
    setBeforeSnapshot(snap);
    setComparison(null);
  };

  const handleRunAutomatedRefinement = async () => {
    if (isRefining) return;
    setIsRefining(true);
    setActiveTab('audit');

    // Capture true baseline before refinement
    const baseline = beforeSnapshot || runDesignAudit(settings, isDark);
    setBeforeSnapshot(baseline);

    const steps = createRefinementPipelineSteps();
    setPipelineSteps(steps);

    for (let i = 0; i < steps.length; i++) {
      setPipelineSteps((prev) =>
        prev.map((s, idx) =>
          idx === i ? { ...s, status: 'running' } : s
        )
      );
      await new Promise((r) => setTimeout(r, 70));

      if (i === 5) {
        // Apply optimal refined settings for the current mode
        const optimalId =
          settings.mode === 'contextual-professional'
            ? IKA_PRINT_CONTEXT.recommendedPersonality
            : settings.personalityId;
        const p = DESIGN_PERSONALITIES[optimalId];
        const refined: HumanizerSettings = {
          ...settings,
          personalityId: optimalId,
          radiusScale: p.defaultRadius,
          elevationStyle: 'flat-hairline',
          spacingBase: 4,
          antiTemplate: {
            reduceCardNesting: true,
            simplifyGradients: true,
            flattenShadows: true,
            cleanStaticPills: true,
            enforceTabularNums: true,
            refineFocusRings: true,
            respectReducedMotion: true,
            balanceHeadings: true,
          },
          isRefined: true,
          lastRefinedAt: new Date().toISOString(),
        };
        onChangeSettings(refined);
      }

      setPipelineSteps((prev) =>
        prev.map((s, idx) => (idx === i ? { ...s, status: 'done' } : s))
      );
    }

    // Re-audit after live tokens settled
    setTimeout(() => {
      const optimalId =
        settings.mode === 'contextual-professional'
          ? IKA_PRINT_CONTEXT.recommendedPersonality
          : settings.personalityId;
      const p = DESIGN_PERSONALITIES[optimalId];
      const latestSettings: HumanizerSettings = {
        ...settings,
        personalityId: optimalId,
        radiusScale: p.defaultRadius,
        elevationStyle: 'flat-hairline',
        spacingBase: 4,
        antiTemplate: {
          reduceCardNesting: true,
          simplifyGradients: true,
          flattenShadows: true,
          cleanStaticPills: true,
          enforceTabularNums: true,
          refineFocusRings: true,
          respectReducedMotion: true,
          balanceHeadings: true,
        },
        isRefined: true,
        lastRefinedAt: new Date().toISOString(),
      };
      const afterReport = runDesignAudit(latestSettings, isDark);
      setAuditReport(afterReport);
      setComparison(compareAudits(baseline, afterReport));
      setIsRefining(false);
    }, 100);
  };

  const handleReset = () => {
    onChangeSettings(DEFAULT_HUMANIZER_SETTINGS);
    setBeforeSnapshot(null);
    setComparison(null);
    setPipelineSteps(createRefinementPipelineSteps());
    refreshAudit(DEFAULT_HUMANIZER_SETTINGS);
  };

  const severityTone = (severity: string) => {
    if (severity === 'Critical') return 'text-red-700 dark:text-red-400';
    if (severity === 'High') return 'text-amber-700 dark:text-amber-400';
    if (severity === 'Medium') return 'text-sky-700 dark:text-sky-400';
    return 'text-neutral-600 dark:text-neutral-400';
  };

  const scoreTone = (score: number) => {
    if (score >= 90) return 'text-emerald-700 dark:text-emerald-400';
    if (score >= 75) return 'text-neutral-900 dark:text-white';
    if (score >= 60) return 'text-amber-700 dark:text-amber-400';
    return 'text-red-700 dark:text-red-400';
  };

  return (
    <div
      className="fixed inset-0 z-60 flex justify-end bg-black/45 no-print"
      onClick={onClose}
      data-humanizer-drawer="true"
    >
      <aside
        className="w-full max-w-2xl h-full bg-white dark:bg-neutral-950 border-l border-neutral-200 dark:border-neutral-800 flex flex-col text-neutral-900 dark:text-neutral-100"
        onClick={(e) => e.stopPropagation()}
        aria-label="Panel AI Design Humanizer"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-bold tracking-tight text-neutral-900 dark:text-white">
              Design Humanizer Studio
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
              {activePersonality.name} · {settings.mode.replace('-', ' ')} ·{' '}
              {auditReport ? `${auditReport.overallScore}/100` : 'Memindai...'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              className="px-2.5 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Kembalikan pengaturan desain bawaan Ika Print"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-neutral-500 hover:text-neutral-900 dark:hover:text-white rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
              aria-label="Tutup panel Design Humanizer"
              title="Tutup panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 border-b border-neutral-200 dark:border-neutral-800 flex items-center gap-1 overflow-x-auto shrink-0">
          {[
            { id: 'audit' as DrawerTab, label: 'Audit & Gate', icon: BarChart3 },
            { id: 'personality' as DrawerTab, label: 'Kepribadian', icon: Palette },
            { id: 'tokens' as DrawerTab, label: 'Design Tokens', icon: SlidersHorizontal },
            { id: 'antitemplate' as DrawerTab, label: 'Anti-Template', icon: ShieldCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2.5 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-red-600 text-red-700 dark:text-red-400'
                    : 'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-6">
          {/* ===================== TAB 1: AUDIT & QUALITY GATE (PHASE 5 & 6) ===================== */}
          {activeTab === 'audit' && auditReport && (
            <>
              {/* Score summary strip (clean single-elevation surface) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-neutral-200 dark:border-neutral-800">
                <div>
                  <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                    Skor Kualitas Visual Terukur
                  </p>
                  <div className="flex items-baseline gap-2.5 mt-1">
                    <span
                      className={`text-4xl font-bold font-mono tabular-nums tracking-tight ${scoreTone(
                        auditReport.overallScore
                      )}`}
                    >
                      {auditReport.overallScore}
                    </span>
                    <span className="text-sm font-mono text-neutral-400">/ 100</span>
                    <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                      · {getScoreBandLabelId(auditReport.band)}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                    Status Gate:{' '}
                    <span
                      className={
                        auditReport.gatePassed
                          ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                          : 'font-semibold text-red-700 dark:text-red-400'
                      }
                    >
                      {auditReport.gatePassed ? 'Lulus Rilis Produksi' : 'Perlu Perbaikan Kritis'}
                    </span>
                    {' · '}
                    <span>{auditReport.issues.length} temuan aktif</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCaptureBefore}
                    className="px-3 py-2 text-xs font-medium border border-neutral-300 dark:border-neutral-700 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Simpan Baseline
                  </button>
                  <button
                    type="button"
                    onClick={() => refreshAudit()}
                    className="p-2 border border-neutral-300 dark:border-neutral-700 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
                    title="Pindai ulang DOM aktif"
                    aria-label="Pindai ulang DOM aktif"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRunAutomatedRefinement}
                    disabled={isRefining}
                    className="px-3.5 py-2 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-md transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{isRefining ? 'Menjalankan...' : 'Jalankan Refinement'}</span>
                  </button>
                </div>
              </div>

              {/* Before & After Comparison */}
              {comparison && (
                <section className="space-y-3 pb-5 border-b border-neutral-200 dark:border-neutral-800">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                      Perbandingan Sebelum &amp; Sesudah
                    </h3>
                    <span
                      className={`text-xs font-mono tabular-nums font-bold ${
                        comparison.scoreDelta >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {comparison.before.overallScore} → {comparison.after.overallScore} (
                      {comparison.scoreDelta >= 0 ? '+' : ''}
                      {comparison.scoreDelta} poin)
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div className="py-2 border-t border-neutral-200 dark:border-neutral-800">
                      <span className="text-neutral-500 block">Diperbaiki</span>
                      <span className="font-mono tabular-nums font-bold text-base text-emerald-700 dark:text-emerald-400">
                        {comparison.fixedIssues.length}
                      </span>
                    </div>
                    <div className="py-2 border-t border-neutral-200 dark:border-neutral-800">
                      <span className="text-neutral-500 block">Tersisa</span>
                      <span className="font-mono tabular-nums font-bold text-base text-neutral-900 dark:text-white">
                        {comparison.remainingIssues.length}
                      </span>
                    </div>
                    <div className="py-2 border-t border-neutral-200 dark:border-neutral-800">
                      <span className="text-neutral-500 block">Regresi</span>
                      <span
                        className={`font-mono tabular-nums font-bold text-base ${
                          comparison.regressions.length === 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {comparison.regressions.length}
                      </span>
                    </div>
                  </div>
                </section>
              )}

              {/* Weighted Audit Breakdown (PRD §8.1 exact weights) */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                  Evaluasi Berbobot per Kategori
                </h3>
                <div className="border-t border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-200 dark:divide-neutral-800">
                  {auditReport.categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="py-2.5 flex items-center justify-between gap-4 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-neutral-900 dark:text-white">
                            {cat.label}
                          </span>
                          <span className="text-neutral-400 font-mono tabular-nums">
                            {cat.weight}%
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                          {cat.summary}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="w-20 h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden hidden sm:block">
                          <div
                            className={`h-full transition-all duration-200 ${
                              cat.score >= 85
                                ? 'bg-emerald-600'
                                : cat.score >= 70
                                ? 'bg-amber-500'
                                : 'bg-red-600'
                            }`}
                            style={{ width: `${cat.score}%` }}
                          />
                        </div>
                        <span
                          className={`w-8 text-right font-mono tabular-nums font-bold ${scoreTone(
                            cat.score
                          )}`}
                        >
                          {cat.score}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Detected Issues Table */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                  Temuan &amp; Rekomendasi Visual ({auditReport.issues.length})
                </h3>
                {auditReport.issues.length === 0 ? (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 py-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Tidak ada isu visual terdeteksi pada tampilan saat ini.</span>
                  </p>
                ) : (
                  <div className="border-t border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-200 dark:divide-neutral-800">
                    {auditReport.issues.map((issue) => (
                      <div key={issue.id} className="py-3 space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-neutral-900 dark:text-white">
                            {issue.title}
                          </span>
                          <span
                            className={`font-mono text-[11px] font-bold shrink-0 ${severityTone(
                              issue.severity
                            )}`}
                          >
                            {issue.severity} · {issue.count}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
                          {issue.recommendation}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Design Quality Gate Checklist (PRD §10) */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                  Design Quality Gate
                </h3>
                <div className="border-t border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-200 dark:divide-neutral-800">
                  {auditReport.gateChecks.map((check) => (
                    <div
                      key={check.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        {check.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              check.critical ? 'text-red-600' : 'text-amber-500'
                            }`}
                          />
                        )}
                        <div className="min-w-0">
                          <span className="font-medium text-neutral-900 dark:text-white block">
                            {check.label}
                          </span>
                          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                            {check.detail}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          check.passed
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : check.critical
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {check.passed ? 'Lulus' : check.critical ? 'Gagal' : 'Perhatian'}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* 14-Step Refinement Pipeline Progress */}
              {pipelineSteps.some((s) => s.status !== 'pending') && (
                <section className="space-y-2.5 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                    Pipeline Otomatis 14 Tahap
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                    {pipelineSteps.map((step) => (
                      <div key={step.id} className="flex items-center gap-2 py-0.5">
                        {step.status === 'done' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : step.status === 'running' ? (
                          <RefreshCw className="w-3.5 h-3.5 text-red-600 animate-spin shrink-0" />
                        ) : (
                          <Circle className="w-3.5 h-3.5 text-neutral-300 dark:text-neutral-700 shrink-0" />
                        )}
                        <span
                          className={
                            step.status === 'done'
                              ? 'text-neutral-700 dark:text-neutral-300'
                              : step.status === 'running'
                              ? 'font-semibold text-neutral-900 dark:text-white'
                              : 'text-neutral-400'
                          }
                        >
                          {step.stepNumber}. {step.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {/* ===================== TAB 2: PERSONALITY ENGINE (PHASE 2) ===================== */}
          {activeTab === 'personality' && (
            <>
              {/* Context Analysis Summary */}
              <section className="space-y-2 pb-5 border-b border-neutral-200 dark:border-neutral-800 text-xs">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                  Analisis Konteks Produk
                </h3>
                <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  {IKA_PRINT_CONTEXT.rationale}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 pt-2 text-[11px]">
                  <div>
                    <span className="text-neutral-400 block">Industri</span>
                    <span className="font-medium text-neutral-800 dark:text-neutral-200">
                      {IKA_PRINT_CONTEXT.industry}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block">Pengguna Utama</span>
                    <span className="font-medium text-neutral-800 dark:text-neutral-200">
                      {IKA_PRINT_CONTEXT.targetAudience}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block">Posisi Brand</span>
                    <span className="font-medium text-neutral-800 dark:text-neutral-200">
                      {IKA_PRINT_CONTEXT.brandPositioning}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block">Kompleksitas</span>
                    <span className="font-medium text-neutral-800 dark:text-neutral-200">
                      {IKA_PRINT_CONTEXT.complexity} · {IKA_PRINT_CONTEXT.platform}
                    </span>
                  </div>
                </div>
              </section>

              {/* Design Mode Selector (PRD §12) */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                  Mode Desain
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      {
                        id: 'contextual-professional',
                        title: 'Contextual Professional',
                        desc: 'Default optimal sesuai konteks produk.',
                      },
                      {
                        id: 'brand-guided',
                        title: 'Brand Guided',
                        desc: 'Sesuaikan warna & font brand Anda.',
                      },
                      {
                        id: 'creative-exploration',
                        title: 'Creative Exploration',
                        desc: 'Coba variasi arah visual berbeda.',
                      },
                    ] as Array<{ id: DesignMode; title: string; desc: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => updateSettings({ mode: m.id })}
                      className={`p-3 text-left rounded-lg border transition-colors cursor-pointer ${
                        settings.mode === m.id
                          ? 'border-red-600 bg-red-50/50 dark:bg-red-950/30'
                          : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                      }`}
                    >
                      <span className="text-xs font-bold block text-neutral-900 dark:text-white">
                        {m.title}
                      </span>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5 leading-snug">
                        {m.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {/* 7 Personalities Library */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                  Pustaka Kepribadian Desain (7 Arah Visual)
                </h3>
                <div className="border-t border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-200 dark:divide-neutral-800">
                  {PERSONALITY_LIST.map((p) => {
                    const isActive = settings.personalityId === p.id;
                    const palette = isDark ? p.dark : p.light;
                    const isRec = p.id === IKA_PRINT_CONTEXT.recommendedPersonality;
                    return (
                      <div
                        key={p.id}
                        className={`py-3.5 px-2 -mx-2 rounded-lg transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isActive ? 'bg-neutral-50 dark:bg-neutral-900/70' : ''
                        }`}
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-neutral-900 dark:text-white">
                              {p.name}
                            </span>
                            {isRec && (
                              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                · Rekomendasi
                              </span>
                            )}
                            <span className="text-[11px] text-neutral-400">
                              · {p.fontDisplay} / {p.fontMono}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
                            {p.description}
                          </p>
                          <div className="flex items-center gap-1.5 pt-1">
                            {[
                              palette.background,
                              palette.surface,
                              palette.border,
                              palette.brandPrimary,
                              palette.accent,
                            ].map((hex, idx) => (
                              <span
                                key={idx}
                                className="w-4 h-4 rounded-sm border border-black/15"
                                style={{ backgroundColor: hex }}
                                title={hex}
                              />
                            ))}
                            <span className="text-[10px] text-neutral-400 ml-1">
                              {p.defaultRadius} · {p.defaultElevation}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSelectPersonality(p.id)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-md shrink-0 cursor-pointer transition-colors whitespace-nowrap ${
                            isActive
                              ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900'
                              : 'border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                          }`}
                        >
                          {isActive ? 'Aktif' : 'Terapkan'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {/* ===================== TAB 3: DESIGN TOKENS (PHASE 1) ===================== */}
          {activeTab === 'tokens' && (
            <>
              {/* Brand Guided Overrides */}
              <section className="space-y-3 pb-5 border-b border-neutral-200 dark:border-neutral-800">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                    Warna &amp; Kontras WCAG 2.2 AA
                  </h3>
                  <span className="text-[11px] font-mono tabular-nums text-neutral-500">
                    Teks/Latar {textContrast}:1 · Aksen/Latar {accentContrast}:1
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-neutral-600 dark:text-neutral-400 font-medium block">
                      Warna Primer Brand
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={effectivePrimary}
                        onChange={(e) =>
                          updateSettings({
                            mode: 'brand-guided',
                            brandOverrides: {
                              ...settings.brandOverrides,
                              primaryColor: e.target.value,
                            },
                          })
                        }
                        className="w-8 h-8 rounded border border-neutral-300 dark:border-neutral-700 cursor-pointer bg-transparent"
                      />
                      <span className="font-mono text-xs text-neutral-700 dark:text-neutral-300">
                        {effectivePrimary}
                      </span>
                    </div>
                  </label>

                  <label className="space-y-1">
                    <span className="text-neutral-600 dark:text-neutral-400 font-medium block">
                      Warna Aksen Utama (10%)
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={effectiveAccent}
                        onChange={(e) =>
                          updateSettings({
                            mode: 'brand-guided',
                            brandOverrides: {
                              ...settings.brandOverrides,
                              accentColor: e.target.value,
                            },
                          })
                        }
                        className="w-8 h-8 rounded border border-neutral-300 dark:border-neutral-700 cursor-pointer bg-transparent"
                      />
                      <span className="font-mono text-xs text-neutral-700 dark:text-neutral-300">
                        {effectiveAccent}
                      </span>
                    </div>
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px] font-mono">
                  {[
                    { name: 'Background', value: effectivePalette.background },
                    { name: 'Surface', value: effectivePalette.surface },
                    { name: 'Border', value: effectivePalette.border },
                    { name: 'Success', value: effectivePalette.success },
                  ].map((tok) => (
                    <div
                      key={tok.name}
                      className="flex items-center gap-2 py-1.5 border-t border-neutral-200 dark:border-neutral-800"
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-xs border border-black/15 shrink-0"
                        style={{ backgroundColor: tok.value }}
                      />
                      <div className="min-w-0">
                        <span className="block font-sans text-neutral-500 text-[10px]">
                          {tok.name}
                        </span>
                        <span className="block truncate">{tok.value}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Typography Controls */}
              <section className="space-y-3 pb-5 border-b border-neutral-200 dark:border-neutral-800 text-xs">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                  Tipografi (Aturan 2+1 Font)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-neutral-500 block">Font Display (Heading)</span>
                    <select
                      value={settings.brandOverrides.fontDisplay || activePersonality.fontDisplay}
                      onChange={(e) =>
                        updateSettings({
                          mode: 'brand-guided',
                          brandOverrides: {
                            ...settings.brandOverrides,
                            fontDisplay: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                    >
                      {FONT_OPTIONS.display.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-neutral-500 block">Font Body (Isi)</span>
                    <select
                      value={settings.brandOverrides.fontBody || activePersonality.fontBody}
                      onChange={(e) =>
                        updateSettings({
                          mode: 'brand-guided',
                          brandOverrides: {
                            ...settings.brandOverrides,
                            fontBody: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                    >
                      {FONT_OPTIONS.body.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </section>

              {/* Spacing, Radius & Elevation */}
              <section className="space-y-4 pb-5 border-b border-neutral-200 dark:border-neutral-800 text-xs">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                  Spacing, Radius &amp; Elevasi
                </h3>

                <div className="space-y-1.5">
                  <span className="text-neutral-500 block">Skala Sudut (Radius)</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['sharp', 'balanced', 'refined'] as RadiusScale[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => updateSettings({ radiusScale: r })}
                        className={`py-2 px-3 rounded-md border font-medium capitalize cursor-pointer ${
                          settings.radiusScale === r
                            ? 'border-red-600 bg-red-50/50 dark:bg-red-950/30 text-red-700 dark:text-red-400'
                            : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-neutral-500 block">Gaya Elevasi</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'flat-hairline', label: 'Flat Hairline' },
                        { id: 'subtle-surface', label: 'Subtle Surface' },
                        { id: 'soft-shadow', label: 'Soft Shadow' },
                      ] as Array<{ id: ElevationStyle; label: string }>
                    ).map((el) => (
                      <button
                        key={el.id}
                        type="button"
                        onClick={() => updateSettings({ elevationStyle: el.id })}
                        className={`py-2 px-3 rounded-md border font-medium cursor-pointer whitespace-nowrap ${
                          settings.elevationStyle === el.id
                            ? 'border-red-600 bg-red-50/50 dark:bg-red-950/30 text-red-700 dark:text-red-400'
                            : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {el.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-neutral-500 block">Kepadatan Ruang (Density)</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['compact', 'comfortable', 'spacious'] as DensityScale[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => updateSettings({ densityScale: d })}
                        className={`py-2 px-3 rounded-md border font-medium capitalize cursor-pointer ${
                          settings.densityScale === d
                            ? 'border-red-600 bg-red-50/50 dark:bg-red-950/30 text-red-700 dark:text-red-400'
                            : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* CSS Token Export */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                    Ekspor CSS Design Tokens
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyCss}
                      className="px-2.5 py-1.5 text-xs font-medium border border-neutral-300 dark:border-neutral-700 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-900 flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedCss ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedCss ? 'Tersalin' : 'Salin CSS'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadCss}
                      className="px-2.5 py-1.5 text-xs font-medium bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 rounded-md flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh</span>
                    </button>
                  </div>
                </div>
                <pre className="p-3 rounded-lg bg-neutral-950 text-neutral-200 font-mono text-[11px] overflow-x-auto max-h-56 leading-relaxed custom-scrollbar">
                  {generateCssTokenExport(settings)}
                </pre>
              </section>
            </>
          )}

          {/* ===================== TAB 4: ANTI-TEMPLATE & COMPONENT RULES (PHASE 3 & 4) ===================== */}
          {activeTab === 'antitemplate' && auditReport && (
            <>
              <section className="space-y-2 pb-5 border-b border-neutral-200 dark:border-neutral-800">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                  Pemindaian Langsung Anti-Template
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs">
                  {[
                    { label: 'Kartu Berbingkai', value: auditReport.metrics.cardLikeCount },
                    { label: 'Border Bersarang', value: auditReport.metrics.nestedBorderCount },
                    { label: 'Shadow Berat', value: auditReport.metrics.heavyShadowCount },
                    { label: 'Gradien Latar', value: auditReport.metrics.gradientCount },
                    { label: 'Pill Statis', value: auditReport.metrics.roundedFullStaticCount },
                    { label: 'Pulsing Dot', value: auditReport.metrics.pulsingDotCount },
                    {
                      label: 'Tabular Nums',
                      value: `${Math.round(auditReport.metrics.tabularNumRatio * 100)}%`,
                    },
                    {
                      label: 'Tombol 1-Baris',
                      value: `${Math.round(auditReport.metrics.singleLineButtonRatio * 100)}%`,
                    },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="pt-2 border-t border-neutral-200 dark:border-neutral-800"
                    >
                      <span className="text-[11px] text-neutral-500 block">{stat.label}</span>
                      <span className="font-mono tabular-nums font-bold text-base text-neutral-900 dark:text-white">
                        {stat.value}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                  Aturan Pencegahan Pola Generik
                </h3>
                <div className="border-t border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-200 dark:divide-neutral-800 text-xs">
                  {(
                    [
                      {
                        key: 'flattenShadows',
                        title: 'Ratakan bayangan berlebih',
                        desc: 'Gunakan hairline border 1px bersih alih-alih shadow tebal berulang.',
                      },
                      {
                        key: 'simplifyGradients',
                        title: 'Sederhanakan gradien dekoratif',
                        desc: 'Hilangkan gradien latar tidak esensial pada panel kerja utama.',
                      },
                      {
                        key: 'enforceTabularNums',
                        title: 'Wajibkan tabular numerals',
                        desc: 'Sejajarkan seluruh angka Rupiah, ukuran, dan jumlah secara vertikal.',
                      },
                      {
                        key: 'reduceCardNesting',
                        title: 'Kurangi tumpukan kartu bersarang',
                        desc: 'Utamakan whitespace dan divider tipis untuk struktur informasi.',
                      },
                      {
                        key: 'cleanStaticPills',
                        title: 'Bersihkan metadata pill statis',
                        desc: 'Gunakan teks bersih dengan pemisah (·) untuk informasi non-interaktif.',
                      },
                      {
                        key: 'balanceHeadings',
                        title: 'Seimbangkan baris judul',
                        desc: 'Aktifkan text-wrap: balance agar tidak ada kata yatim di baris akhir.',
                      },
                      {
                        key: 'refineFocusRings',
                        title: 'Pertegas indikator fokus keyboard',
                        desc: 'Tampilkan outline kontras tinggi pada navigasi Tab (WCAG 2.2 AA).',
                      },
                      {
                        key: 'respectReducedMotion',
                        title: 'Hormati preferensi reduced motion',
                        desc: 'Nonaktifkan animasi panjang bila pengguna mengaktifkan mode hemat gerak.',
                      },
                    ] as const
                  ).map((rule) => {
                    const checked = settings.antiTemplate[rule.key];
                    return (
                      <label
                        key={rule.key}
                        className="py-3 flex items-start justify-between gap-4 cursor-pointer"
                      >
                        <div>
                          <span className="font-semibold text-neutral-900 dark:text-white block">
                            {rule.title}
                          </span>
                          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                            {rule.desc}
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            updateSettings({
                              antiTemplate: {
                                ...settings.antiTemplate,
                                [rule.key]: !checked,
                              },
                            })
                          }
                          className="w-4 h-4 mt-0.5 accent-red-600 cursor-pointer shrink-0"
                        />
                      </label>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
};
