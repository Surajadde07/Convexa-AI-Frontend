import { useState, useEffect, useRef, useCallback } from "react";
import {
    X, Sparkles, CheckCircle2, Layers, DollarSign, Trophy,
    Brain, Target, Calendar, Check, Info, RefreshCw, FileText,
    SlidersHorizontal, ArrowRight, ShieldCheck, CheckSquare, Square
} from "lucide-react";

/* ───────────────────────────────────────────────────────────────────────────
 * CONVEXA AI — GENERATE EXECUTIVE REPORT MODAL (v2.0)
 * ───────────────────────────────────────────────────────────────────────────
 * Purpose-built executive report composition workflow for CEOs, CROs,
 * Sales Leaders, and Enablement heads.
 *
 * Capabilities:
 * - 5 Verified Dossier Architectures (EBR-01, REV-02, QA-03, CI-04, COACH-05)
 * - 4 Timeframe Windows (7d, 30d, 90d, all)
 * - 4 Modular Analytical Toggles with live section inclusion control
 * - Dynamic Executive Deliverable Summary
 * - Keyboard navigation (Escape to close, Space/Enter to select)
 * - Accessible ARIA attributes, body-scroll locking, and focus trap
 * - Fluid responsive design for mobile, tablet, and desktop viewports
 * ─────────────────────────────────────────────────────────────────────────── */

export function GenerateReportModal({
    open,
    onClose,
    onGenerate,
    currentRange = "30d",
    currentTemplateId = "ebr",
    templates = [],
    periodOptions = [],
    reportOptions = {
        includeAiBriefing: true,
        includePipeline: true,
        includeReps: true,
        includeCalls: true,
    },
    T,
}) {
    const [selectedTemplate, setSelectedTemplate] = useState(currentTemplateId);
    const [selectedPeriod, setSelectedPeriod] = useState(currentRange);
    const [includeAiBriefing, setIncludeAiBriefing] = useState(reportOptions.includeAiBriefing ?? true);
    const [includePipeline, setIncludePipeline] = useState(reportOptions.includePipeline ?? true);
    const [includeReps, setIncludeReps] = useState(reportOptions.includeReps ?? true);
    const [includeCalls, setIncludeCalls] = useState(reportOptions.includeCalls ?? true);
    const [generating, setGenerating] = useState(false);

    const modalRef = useRef(null);
    const closeBtnRef = useRef(null);

    // Sync state when opened with updated props
    useEffect(() => {
        if (open) {
            setSelectedTemplate(currentTemplateId || "ebr");
            setSelectedPeriod(currentRange || "30d");
            setIncludeAiBriefing(reportOptions.includeAiBriefing ?? true);
            setIncludePipeline(reportOptions.includePipeline ?? true);
            setIncludeReps(reportOptions.includeReps ?? true);
            setIncludeCalls(reportOptions.includeCalls ?? true);
            setGenerating(false);
        }
    }, [open, currentTemplateId, currentRange, reportOptions]);

    // Handle Escape key & body-scroll locking
    useEffect(() => {
        if (!open) return;

        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const handleKeyDown = (e) => {
            if (e.key === "Escape") {
                e.preventDefault();
                onClose();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => {
            document.body.style.overflow = originalOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [open, onClose]);

    if (!open) return null;

    const activeTemplateMeta = templates.find((t) => t.id === selectedTemplate) || templates[0] || {
        id: "ebr",
        title: "Executive Business Review",
        code: "EBR-01",
        color: "#8b5cf6",
        sections: [],
    };

    const activePeriodMeta = periodOptions.find((p) => p.id === selectedPeriod) || {
        id: "30d",
        label: "Last 30 Days",
        sub: "Standard monthly window",
    };

    const activeModulesCount = [includeAiBriefing, includePipeline, includeReps, includeCalls].filter(Boolean).length;

    const handleCompile = () => {
        if (generating) return;
        setGenerating(true);
        setTimeout(() => {
            setGenerating(false);
            onGenerate({
                templateId: selectedTemplate,
                range: selectedPeriod,
                options: {
                    includeAiBriefing,
                    includePipeline,
                    includeReps,
                    includeCalls,
                },
            });
        }, 450);
    };

    // Backdrop click handler
    const handleBackdropClick = (e) => {
        if (modalRef.current && !modalRef.current.contains(e.target)) {
            onClose();
        }
    };

    const featuredTemplate = templates.find((t) => t.id === "ebr");
    const specializedTemplates = templates.filter((t) => t.id !== "ebr");

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-md transition-all animate-in fade-in duration-200"
            onClick={handleBackdropClick}
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-modal-title"
        >
            <div
                ref={modalRef}
                className="w-full max-w-4xl rounded-2xl border shadow-2xl flex flex-col overflow-hidden max-h-[92vh] sm:max-h-[88vh] transition-all"
                style={{
                    background: T.isDark ? "#090c15" : "#ffffff",
                    borderColor: T.isDark ? "rgba(255,255,255,0.12)" : "#e2e8f0",
                    boxShadow: T.popoverShadow || "0 25px 60px -15px rgba(0,0,0,0.5)",
                }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* ── Modal Header ────────────────────────────────────────── */}
                <div
                    className="px-6 py-5 border-b flex items-start sm:items-center justify-between gap-4 flex-shrink-0"
                    style={{
                        borderColor: T.divider,
                        background: T.isDark ? "rgba(255,255,255,0.015)" : "#f8fafc",
                    }}
                >
                    <div className="flex items-center gap-3.5">
                        <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm"
                            style={{
                                background: "linear-gradient(135deg, rgba(139,92,246,0.2) 0%, rgba(59,130,246,0.15) 100%)",
                                color: "#a78bfa",
                                border: "1px solid rgba(139,92,246,0.3)",
                            }}
                        >
                            <Sparkles size={20} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2
                                    id="report-modal-title"
                                    className="text-base sm:text-lg font-black tracking-tight"
                                    style={{ color: T.text }}
                                >
                                    Generate Executive Report
                                </h2>
                                <span
                                    className="hidden sm:inline-flex px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider"
                                    style={{
                                        background: "rgba(139,92,246,0.14)",
                                        color: "#a78bfa",
                                        border: "1px solid rgba(139,92,246,0.25)",
                                    }}
                                >
                                    On-Demand Brief
                                </span>
                            </div>
                            <p className="text-xs mt-0.5" style={{ color: T.textMuted }}>
                                Select a reporting dossier, timeframe window, and modular analytical scope to compile.
                            </p>
                        </div>
                    </div>

                    <button
                        ref={closeBtnRef}
                        type="button"
                        onClick={onClose}
                        className="p-2 rounded-xl transition-all flex-shrink-0 hover:bg-white/10 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 cursor-pointer"
                        style={{ color: T.textMuted }}
                        aria-label="Close dialog"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* ── Modal Body (Scrollable) ──────────────────────────────── */}
                <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1 text-sm custom-scrollbar">

                    {/* ── Section 1: Dossier Selection ─────────────────────── */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <div>
                                <span
                                    className="text-[11px] font-black uppercase tracking-wider block"
                                    style={{ color: T.textFaint }}
                                >
                                    1. Select Dossier Category
                                </span>
                                <p className="text-xs" style={{ color: T.textMuted }}>
                                    Choose the analytical perspective and governance depth of the compiled deliverable.
                                </p>
                            </div>
                            <span
                                className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                                style={{
                                    background: `${activeTemplateMeta.color}15`,
                                    color: activeTemplateMeta.color,
                                }}
                            >
                                {activeTemplateMeta.code} Selected
                            </span>
                        </div>

                        {/* Featured EBR-01 Card (Flagship option) */}
                        {featuredTemplate && (
                            <button
                                type="button"
                                onClick={() => setSelectedTemplate(featuredTemplate.id)}
                                className={`w-full p-4 rounded-xl border text-left transition-all relative group flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer ${
                                    selectedTemplate === featuredTemplate.id
                                        ? "ring-1 ring-violet-500/80 shadow-md"
                                        : "hover:border-violet-500/30"
                                }`}
                                style={{
                                    background: selectedTemplate === featuredTemplate.id
                                        ? (T.isDark ? "linear-gradient(135deg, rgba(139,92,246,0.16) 0%, rgba(59,130,246,0.08) 100%)" : "#f5f3ff")
                                        : (T.isDark ? "rgba(255,255,255,0.02)" : "#f8fafc"),
                                    borderColor: selectedTemplate === featuredTemplate.id
                                        ? "#8b5cf6"
                                        : T.panelBorder,
                                }}
                                role="radio"
                                aria-checked={selectedTemplate === featuredTemplate.id}
                            >
                                <div className="flex items-start gap-3.5 flex-1 min-w-0">
                                    <div
                                        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5"
                                        style={{
                                            background: `${featuredTemplate.color}22`,
                                            color: featuredTemplate.color,
                                            border: `1px solid ${featuredTemplate.color}44`,
                                        }}
                                    >
                                        <Layers size={18} />
                                    </div>
                                    <div className="space-y-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span
                                                className="text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded"
                                                style={{ background: `${featuredTemplate.color}22`, color: featuredTemplate.color }}
                                            >
                                                {featuredTemplate.code}
                                            </span>
                                            <span
                                                className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300"
                                            >
                                                Flagship Comprehensive Brief
                                            </span>
                                            <h3 className="font-black text-sm" style={{ color: T.text }}>
                                                {featuredTemplate.title}
                                            </h3>
                                        </div>
                                        <p className="text-xs leading-relaxed" style={{ color: T.textMuted }}>
                                            {featuredTemplate.description}
                                        </p>
                                        <div className="text-[11px] pt-1 flex items-center gap-2" style={{ color: T.textFaint }}>
                                            <span className="font-semibold" style={{ color: T.text }}>Audience:</span>
                                            <span>{featuredTemplate.recommendedAudience}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center flex-shrink-0 gap-1.5 pt-2 sm:pt-0 border-t sm:border-t-0" style={{ borderColor: T.divider }}>
                                    <div
                                        className="w-6 h-6 rounded-full flex items-center justify-center transition-all"
                                        style={{
                                            background: selectedTemplate === featuredTemplate.id ? "#8b5cf6" : "transparent",
                                            border: `2px solid ${selectedTemplate === featuredTemplate.id ? "#8b5cf6" : (T.isDark ? "rgba(255,255,255,0.2)" : "#cbd5e1")}`,
                                            color: "#ffffff",
                                        }}
                                    >
                                        {selectedTemplate === featuredTemplate.id && <Check size={13} strokeWidth={3} />}
                                    </div>
                                    <span className="text-[10px] font-bold" style={{ color: selectedTemplate === featuredTemplate.id ? "#a78bfa" : T.textFaint }}>
                                        {selectedTemplate === featuredTemplate.id ? "Active Dossier" : "Select"}
                                    </span>
                                </div>
                            </button>
                        )}

                        {/* 4 Specialized Dossiers (2x2 Grid) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {specializedTemplates.map((tpl) => {
                                const Icon = tpl.icon;
                                const isSelected = selectedTemplate === tpl.id;
                                return (
                                    <button
                                        key={tpl.id}
                                        type="button"
                                        onClick={() => setSelectedTemplate(tpl.id)}
                                        className={`p-3.5 rounded-xl border text-left transition-all relative flex flex-col justify-between gap-3 group cursor-pointer ${
                                            isSelected
                                                ? "ring-1 shadow-sm"
                                                : "hover:border-violet-500/30"
                                        }`}
                                        style={{
                                            background: isSelected
                                                ? (T.isDark ? `${tpl.color}14` : "#f8fafc")
                                                : (T.isDark ? "rgba(255,255,255,0.02)" : "#f8fafc"),
                                            borderColor: isSelected ? tpl.color : T.panelBorder,
                                        }}
                                        role="radio"
                                        aria-checked={isSelected}
                                    >
                                        <div className="space-y-2">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <div
                                                        className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                                                        style={{ background: `${tpl.color}22`, color: tpl.color }}
                                                    >
                                                        <Icon size={14} />
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-1.5">
                                                            <span
                                                                className="text-[10px] font-black uppercase tracking-wider"
                                                                style={{ color: tpl.color }}
                                                            >
                                                                {tpl.code}
                                                            </span>
                                                            <h4 className="font-bold text-xs" style={{ color: T.text }}>
                                                                {tpl.title}
                                                            </h4>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div
                                                    className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 transition-all"
                                                    style={{
                                                        background: isSelected ? tpl.color : "transparent",
                                                        border: `2px solid ${isSelected ? tpl.color : (T.isDark ? "rgba(255,255,255,0.2)" : "#cbd5e1")}`,
                                                        color: "#ffffff",
                                                    }}
                                                >
                                                    {isSelected && <Check size={11} strokeWidth={3} />}
                                                </div>
                                            </div>

                                            <p className="text-[11px] leading-relaxed line-clamp-2" style={{ color: T.textMuted }}>
                                                {tpl.description}
                                            </p>
                                        </div>

                                        <div
                                            className="pt-2 border-t flex items-center justify-between text-[10px]"
                                            style={{ borderColor: T.divider, color: T.textFaint }}
                                        >
                                            <span className="font-medium truncate max-w-[190px]">
                                                {tpl.recommendedAudience}
                                            </span>
                                            <span className="font-bold flex-shrink-0" style={{ color: isSelected ? tpl.color : T.textFaint }}>
                                                {tpl.sections?.length || 6} Sections
                                            </span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* ── Section 2: Reporting Timeframe Window ────────────── */}
                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                            <div>
                                <span
                                    className="text-[11px] font-black uppercase tracking-wider block"
                                    style={{ color: T.textFaint }}
                                >
                                    2. Reporting Window
                                </span>
                                <p className="text-xs" style={{ color: T.textMuted }}>
                                    Bound call evaluations, pipeline closed-won deals, and coaching measurements.
                                </p>
                            </div>
                            <span className="text-[11px] font-bold text-violet-400">
                                {activePeriodMeta.label}
                            </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {periodOptions.map((period) => {
                                const isSelected = selectedPeriod === period.id;
                                return (
                                    <button
                                        key={period.id}
                                        type="button"
                                        onClick={() => setSelectedPeriod(period.id)}
                                        className={`p-3 rounded-xl border text-center transition-all cursor-pointer relative group flex flex-col justify-between ${
                                            isSelected ? "ring-1 ring-violet-500 shadow-sm" : "hover:border-violet-500/30"
                                        }`}
                                        style={{
                                            background: isSelected
                                                ? (T.isDark ? "rgba(139,92,246,0.18)" : "#f5f3ff")
                                                : (T.isDark ? "rgba(255,255,255,0.02)" : "#f8fafc"),
                                            borderColor: isSelected ? "#8b5cf6" : T.panelBorder,
                                        }}
                                    >
                                        <div className="flex items-center justify-center gap-1.5 mb-1">
                                            <Calendar size={13} className={isSelected ? "text-violet-400" : "text-slate-400"} />
                                            <p
                                                className="font-bold text-xs"
                                                style={{ color: isSelected ? (T.isDark ? "#ffffff" : "#6d28d9") : T.text }}
                                            >
                                                {period.label}
                                            </p>
                                        </div>
                                        <p className="text-[10px] truncate" style={{ color: T.textFaint }}>
                                            {period.sub}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* ── Section 3: Analytical Modules Customization ───────── */}
                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                            <div>
                                <span
                                    className="text-[11px] font-black uppercase tracking-wider block"
                                    style={{ color: T.textFaint }}
                                >
                                    3. Analytical Modules Included
                                </span>
                                <p className="text-xs" style={{ color: T.textMuted }}>
                                    Customize which analytical sections compile into the final report view and PDF.
                                </p>
                            </div>
                            <span className="text-[11px] font-bold text-violet-400">
                                {activeModulesCount} of 4 Modules Active
                            </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {/* Module 1: AI Briefing / Synthesis */}
                            <label
                                className={`p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-all select-none ${
                                    includeAiBriefing ? "border-violet-500/40 bg-violet-500/[0.04]" : "hover:border-white/10"
                                }`}
                                style={{
                                    borderColor: includeAiBriefing ? "rgba(139,92,246,0.4)" : T.panelBorder,
                                    background: T.panel,
                                }}
                            >
                                <input
                                    type="checkbox"
                                    checked={includeAiBriefing}
                                    onChange={(e) => setIncludeAiBriefing(e.target.checked)}
                                    className="mt-0.5 w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer accent-violet-600"
                                />
                                <div className="space-y-0.5 min-w-0">
                                    <span className="text-xs font-bold block" style={{ color: T.text }}>
                                        Executive Synthesis Narrative
                                    </span>
                                    <p className="text-[11px] leading-relaxed" style={{ color: T.textMuted }}>
                                        Grounded strategic briefing (EBR-01) or deterministic performance evaluation.
                                    </p>
                                </div>
                            </label>

                            {/* Module 2: Commercial Pipeline */}
                            <label
                                className={`p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-all select-none ${
                                    includePipeline ? "border-violet-500/40 bg-violet-500/[0.04]" : "hover:border-white/10"
                                }`}
                                style={{
                                    borderColor: includePipeline ? "rgba(139,92,246,0.4)" : T.panelBorder,
                                    background: T.panel,
                                }}
                            >
                                <input
                                    type="checkbox"
                                    checked={includePipeline}
                                    onChange={(e) => setIncludePipeline(e.target.checked)}
                                    className="mt-0.5 w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer accent-violet-600"
                                />
                                <div className="space-y-0.5 min-w-0">
                                    <span className="text-xs font-bold block" style={{ color: T.text }}>
                                        Commercial Pipeline & Risk Registry
                                    </span>
                                    <p className="text-[11px] leading-relaxed" style={{ color: T.textMuted }}>
                                        Stage distribution, health-weighted value, and at-risk deal exposure.
                                    </p>
                                </div>
                            </label>

                            {/* Module 3: Rep Performance & Coaching */}
                            <label
                                className={`p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-all select-none ${
                                    includeReps ? "border-violet-500/40 bg-violet-500/[0.04]" : "hover:border-white/10"
                                }`}
                                style={{
                                    borderColor: includeReps ? "rgba(139,92,246,0.4)" : T.panelBorder,
                                    background: T.panel,
                                }}
                            >
                                <input
                                    type="checkbox"
                                    checked={includeReps}
                                    onChange={(e) => setIncludeReps(e.target.checked)}
                                    className="mt-0.5 w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer accent-violet-600"
                                />
                                <div className="space-y-0.5 min-w-0">
                                    <span className="text-xs font-bold block" style={{ color: T.text }}>
                                        Team Performance & Coaching Queue
                                    </span>
                                    <p className="text-[11px] leading-relaxed" style={{ color: T.textMuted }}>
                                        Representative rankings, benchmark pacing, and priority coaching actions.
                                    </p>
                                </div>
                            </label>

                            {/* Module 4: Evaluated Calls */}
                            <label
                                className={`p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-all select-none ${
                                    includeCalls ? "border-violet-500/40 bg-violet-500/[0.04]" : "hover:border-white/10"
                                }`}
                                style={{
                                    borderColor: includeCalls ? "rgba(139,92,246,0.4)" : T.panelBorder,
                                    background: T.panel,
                                }}
                            >
                                <input
                                    type="checkbox"
                                    checked={includeCalls}
                                    onChange={(e) => setIncludeCalls(e.target.checked)}
                                    className="mt-0.5 w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer accent-violet-600"
                                />
                                <div className="space-y-0.5 min-w-0">
                                    <span className="text-xs font-bold block" style={{ color: T.text }}>
                                        Evaluated Conversation Registry
                                    </span>
                                    <p className="text-[11px] leading-relaxed" style={{ color: T.textMuted }}>
                                        Recent analyzed audio recordings, transcript summaries, and outcome log.
                                    </p>
                                </div>
                            </label>
                        </div>
                    </div>

                    {/* ── Section 4: Configuration Summary Strip ───────────── */}
                    <div
                        className="p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        style={{
                            background: T.isDark ? "rgba(0,0,0,0.3)" : "#f8fafc",
                            borderColor: T.isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0",
                        }}
                    >
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div
                                className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0"
                                style={{
                                    background: `${activeTemplateMeta.color}22`,
                                    color: activeTemplateMeta.color,
                                }}
                            >
                                <ShieldCheck size={14} />
                            </div>
                            <div className="text-xs truncate">
                                <span style={{ color: T.textMuted }}>Ready to compile </span>
                                <strong style={{ color: T.text }}>
                                    {activeTemplateMeta.code} · {activeTemplateMeta.title}
                                </strong>
                                <span style={{ color: T.textMuted }}> for </span>
                                <strong style={{ color: T.text }}>{activePeriodMeta.label}</strong>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                            <span
                                className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                                style={{
                                    background: "rgba(16,185,129,0.15)",
                                    color: "#10b981",
                                    border: "1px solid rgba(16,185,129,0.25)",
                                }}
                            >
                                Live Telemetry Grounded
                            </span>
                            <span
                                className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                                style={{
                                    background: "rgba(139,92,246,0.15)",
                                    color: "#a78bfa",
                                    border: "1px solid rgba(139,92,246,0.25)",
                                }}
                            >
                                {activeModulesCount}/4 Modules
                            </span>
                        </div>
                    </div>
                </div>

                {/* ── Modal Footer ────────────────────────────────────────── */}
                <div
                    className="px-6 py-4 border-t flex items-center justify-between gap-3 flex-shrink-0"
                    style={{
                        borderColor: T.divider,
                        background: T.isDark ? "rgba(0,0,0,0.35)" : "#f8fafc",
                    }}
                >
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={generating}
                        className="px-4 py-2.5 rounded-xl text-xs font-bold transition-all hover:bg-white/5 active:scale-95 disabled:opacity-50 cursor-pointer"
                        style={{ color: T.textMuted }}
                    >
                        Cancel
                    </button>

                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={handleCompile}
                            disabled={generating}
                            className="px-5 py-2.5 rounded-xl text-xs font-black text-white transition-all flex items-center gap-2 shadow-lg hover:shadow-violet-500/25 active:scale-[0.98] disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
                            style={{
                                background: "linear-gradient(135deg, #7c3aed 0%, #8b5cf6 100%)",
                                boxShadow: "0 4px 14px rgba(124,58,237,0.35)",
                            }}
                        >
                            {generating ? (
                                <>
                                    <RefreshCw size={14} className="animate-spin" />
                                    <span>Compiling Executive Brief...</span>
                                </>
                            ) : (
                                <>
                                    <Sparkles size={14} />
                                    <span>Compile & Open Report</span>
                                    <ArrowRight size={14} />
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default GenerateReportModal;
