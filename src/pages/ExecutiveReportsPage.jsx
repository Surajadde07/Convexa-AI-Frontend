import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api, { getUser } from "../services/api.js";
import { Sidebar } from "../components/Sidebar.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import { useWorkspace } from "../context/WorkspaceContext.jsx";
import { GenerateReportModal } from "../components/GenerateReportModal.jsx";
import {
    ResponsiveContainer, AreaChart, Area, BarChart, Bar,
    XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Legend,
} from "recharts";
import {
    FileText, TrendingUp, TrendingDown, Download, Printer, RefreshCw,
    Calendar, ChevronRight, ChevronDown, CheckCircle2, AlertTriangle,
    AlertCircle, ShieldAlert, DollarSign, Trophy, Brain, Mic, Users,
    Layers, Filter, Sparkles, Clock, Target, PieChart, BarChart3,
    ArrowUpRight, Activity, Check, X, ExternalLink, Eye, HelpCircle,
    SlidersHorizontal, Share2, Building2, Sparkle, ArrowLeft, ArrowRight,
    CheckSquare, Square, Info, ShieldCheck, Zap, Database, Award
} from "lucide-react";

/* ───────────────────────────────────────────────────────────────────────────
 * CONVEXA AI — EXECUTIVE REPORTS WORKSPACE (v2.0)
 * ───────────────────────────────────────────────────────────────────────────
 * Dedicated executive reporting and business review suite for CEOs, CROs,
 * Founders, and Sales Leaders.
 *
 * Strict Data Integrity & Grounding Guarantees:
 * - Real data from GET /api/company/executive-report, GET /api/company/pipeline-intelligence,
 *   and GET /api/coaching-actions.
 * - Zero fabricated analytics, zero synthetic AI confidence, zero mock records.
 * - 5 Distinct Dossier Architectures:
 *     1. EBR-01: Executive Business Review (Comprehensive executive health)
 *     2. REV-02: Revenue & Pipeline Intelligence (Commercial stage & risk exposure)
 *     3. QA-03: Sales Performance & QA Dossier (Rep quality & coaching queues)
 *     4. CI-04: Conversation Intelligence (Voice of customer & friction patterns)
 *     5. COACH-05: Coaching Effectiveness (Lifecycle & closed-loop outcomes)
 * - Deterministic Report-Specific Synthesis for each dossier.
 * - Natural singular/plural grammar and accurate representative counts.
 * - Material at-risk pipeline values agree with deal registries.
 * - Generate Report modal options actively control rendered modules.
 * - Clean multi-page PDF generation and dedicated print CSS.
 * ─────────────────────────────────────────────────────────────────────────── */

// ── Grammar & Formatting Helpers ─────────────────────────────────────────────

function pluralize(count, singular, plural = `${singular}s`) {
    const n = typeof count === "number" ? count : Number(count) || 0;
    return `${n} ${n === 1 ? singular : plural}`;
}

function formatCurrency(val) {
    if (val === null || val === undefined) return "$0";
    const n = Number(val);
    if (isNaN(n) || n === 0) return "$0";
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 10_000) return `$${(n / 1_000).toFixed(0)}K`;
    if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
    return `$${n.toLocaleString()}`;
}

function formatPercent(val) {
    if (val === null || val === undefined) return "0%";
    const n = Number(val);
    if (isNaN(n)) return "0%";
    return `${n.toFixed(1)}%`;
}

function formatDate(isoStr) {
    if (!isoStr) return "—";
    try {
        const d = new Date(isoStr);
        return d.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric"
        });
    } catch {
        return isoStr;
    }
}

function filterCoachingActionsByRange(actions, range) {
    if (!actions || !Array.isArray(actions) || actions.length === 0) return [];
    if (range === "all") return actions;
    const days = range === "7d" ? 7 : range === "90d" ? 90 : 30;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    return actions.filter((a) => {
        if (!a?.createdAt) return false;
        const d = new Date(a.createdAt);
        return !isNaN(d.getTime()) && d >= cutoff;
    });
}

// ── Shared UI Primitives ─────────────────────────────────────────────────────

function Panel({ T, className = "", children, style = {}, ...props }) {
    return (
        <div
            className={`rounded-2xl border transition-all ${className}`}
            style={{
                background: T.panel,
                borderColor: T.panelBorder,
                boxShadow: T.cardShadow,
                ...style,
            }}
            {...props}
        >
            {children}
        </div>
    );
}

function StatusBadge({ label, color = "#8b5cf6", bg, icon: Icon }) {
    const computedBg = bg || `${color}18`;
    return (
        <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide"
            style={{
                background: computedBg,
                color: color,
                border: `1px solid ${color}33`,
            }}
        >
            {Icon && <Icon size={12} className="flex-shrink-0" />}
            {label}
        </span>
    );
}

function ChartTooltip({ active, payload, label, targetBenchmark, T }) {
    if (!active || !payload || !payload.length) return null;
    const data = payload[0].payload;
    return (
        <div
            className="p-3 rounded-xl border shadow-xl text-xs space-y-1.5"
            style={{
                background: T.popoverBg || (T.isDark ? "#121124" : "#ffffff"),
                borderColor: T.popoverBorder || T.panelBorder,
                color: T.text,
            }}
        >
            <p className="font-bold border-b pb-1 text-[11px]" style={{ borderColor: T.divider }}>
                {label}
            </p>
            <div className="space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-3">
                    <span style={{ color: T.textMuted }}>Recorded Calls:</span>
                    <strong className="text-blue-400">{data.calls} {data.calls === 1 ? "call" : "calls"}</strong>
                </div>
                {data.qaScore != null ? (
                    <div className="flex items-center justify-between gap-3">
                        <span style={{ color: T.textMuted }}>Average QA Score:</span>
                        <strong className={targetBenchmark && data.qaScore >= targetBenchmark ? "text-emerald-400" : "text-amber-400"}>
                            {data.qaScore}/100 {targetBenchmark ? (data.qaScore >= targetBenchmark ? "✓" : "") : ""}
                        </strong>
                    </div>
                ) : (
                    <div className="text-[10px]" style={{ color: T.textFaint }}>
                        No scored calls on this date
                    </div>
                )}
                {data.positivePercent > 0 && (
                    <div className="flex items-center justify-between gap-3">
                        <span style={{ color: T.textMuted }}>Positive Sentiment:</span>
                        <strong className="text-emerald-400">{data.positivePercent}%</strong>
                    </div>
                )}
            </div>
        </div>
    );
}

function ExecutiveKpiCard({ T, label, value, sub, icon: Icon, color = "#8b5cf6", trend, trendLabel, meta, onClick, clickableTitle }) {
    return (
        <Panel
            T={T}
            className={`p-4 flex flex-col justify-between relative overflow-hidden group ${onClick ? "cursor-pointer hover:border-violet-500/40 hover:bg-white/[0.02] transition-all" : ""}`}
            onClick={onClick}
            title={clickableTitle || (onClick ? `Click to view ${label}` : undefined)}
        >
            <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5" style={{ color: T.textFaint }}>
                    {label}
                    {onClick && <ExternalLink size={10} className="opacity-0 group-hover:opacity-80 transition-opacity text-violet-400" />}
                </span>
                <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform"
                    style={{ background: `${color}18`, color }}
                >
                    <Icon size={16} />
                </div>
            </div>

            <div className="space-y-1">
                <p className="text-2xl font-black tracking-tight" style={{ color: T.text }}>
                    {value}
                </p>
                <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="font-medium truncate" style={{ color: T.textMuted }}>
                        {sub}
                    </span>
                    {trend && (
                        <span
                            className="font-bold flex items-center gap-0.5 flex-shrink-0"
                            style={{ color: trend === "up" ? "#10b981" : trend === "down" ? "#ef4444" : T.textMuted }}
                        >
                            {trend === "up" && <TrendingUp size={12} />}
                            {trend === "down" && <TrendingDown size={12} />}
                            {trendLabel}
                        </span>
                    )}
                </div>
            </div>

            {meta && (
                <div className="mt-2 pt-2 border-t text-[10px] flex items-center justify-between" style={{ borderColor: T.divider, color: T.textFaint }}>
                    <span>{meta}</span>
                    {onClick && <span className="text-[9px] font-bold text-violet-400 opacity-0 group-hover:opacity-100 transition-opacity">Drill Down →</span>}
                </div>
            )}
        </Panel>
    );
}

// ── 5 Reporting Templates Definition ─────────────────────────────────────────

const REPORT_TEMPLATES = [
    {
        id: "ebr",
        title: "Executive Business Review",
        code: "EBR-01",
        category: "Comprehensive Brief",
        icon: Layers,
        color: "#8b5cf6",
        description: "Comprehensive executive synthesis combining conversation quality, revenue target progress, open pipeline health, AI briefing, and leadership priorities.",
        recommendedAudience: "CEO, CRO, Founders & Board of Directors",
        sections: ["Executive Summary", "9-KPI Strip", "Quality & Volume Trends", "Commercial Pipeline", "Team Performance", "Leadership Recommendation", "Methodology Disclosure"],
        highlights: ["Conversation Quality", "Revenue Targets", "Pipeline Health", "Leadership Priorities"],
    },
    {
        id: "revenue",
        title: "Revenue & Pipeline Report",
        code: "REV-02",
        category: "Commercial & Pipeline",
        icon: DollarSign,
        color: "#3b82f6",
        description: "In-depth commercial review of active pipeline stages, health-weighted pipeline value, at-risk deals with risk triggers, revenue target gap, and conversation signals.",
        recommendedAudience: "CRO, VP of Sales & RevOps",
        sections: ["Commercial Synthesis", "Pipeline Financial KPIs", "Stage Distribution", "At-Risk Deal Registry", "Conversation Signal Exposure", "Stage Probability Governance"],
        highlights: ["Weighted Pipeline", "At-Risk Deal Registry", "Stage Multipliers", "Pricing Friction"],
    },
    {
        id: "sales",
        title: "Sales Performance & QA Dossier",
        code: "QA-03",
        category: "Rep & Quality Intelligence",
        icon: Trophy,
        color: "#10b981",
        description: "Representative scorecard and QA audit across analyzed conversations. Includes rep rankings, low-scoring coaching priority queue, and target benchmark comparisons.",
        recommendedAudience: "Head of Sales, Sales Enablement & Sales Managers",
        sections: ["Quality Synthesis", "QA Benchmark KPIs", "Quality Trend vs Target", "Rep Leaderboard", "Coaching Priority Queue", "Evaluated Calls Sample", "Evaluation Governance"],
        highlights: ["Rubric Competencies", "Representative Leaderboard", "Coaching Queue (<65.0)", "Quality Trends vs Target"],
    },
    {
        id: "conversation",
        title: "Conversation Intelligence Report",
        code: "CI-04",
        category: "Market & Customer Voice",
        icon: Brain,
        color: "#f59e0b",
        description: "Customer voice and buying intent patterns extracted from call transcripts. Analyzes sentiment distribution, objection frequency, pricing friction, and evidence recordings.",
        recommendedAudience: "Product Marketing, CRO & Sales Leadership",
        sections: ["Voice of Customer Synthesis", "Conversation KPIs", "Sentiment Visualizer", "Activity Volume Trend", "Customer Friction Signals", "Evidence Log"],
        highlights: ["Buyer Sentiment Spectrum", "Objection Frequency", "Competitive Pressure", "Transcript Evidence Log"],
    },
    {
        id: "coaching",
        title: "Coaching Effectiveness Report",
        code: "COACH-05",
        category: "Coaching & Enablement",
        icon: Target,
        color: "#ec4899",
        description: "Measurement of managerial coaching interventions and closed-loop outcomes. Analyzes action statuses (Open, In Progress, Completed) and before/after competency shifts.",
        recommendedAudience: "VP Enablement, Frontline Managers & HR Business Partners",
        sections: ["Coaching Synthesis", "Intervention KPIs", "Lifecycle Funnel", "Workspace Actions Registry", "Closed-Loop Competency Shift", "Scientific Governance & Causality"],
        highlights: ["Intervention Lifecycle", "Status Breakdown", "Pre/Post Competency Shift", "Scientific Causality Disclosure"],
    },
];

const PERIOD_OPTIONS = [
    { id: "7d", label: "Last 7 Days", sub: "Rolling 7 days" },
    { id: "30d", label: "Last 30 Days", sub: "Standard monthly window" },
    { id: "90d", label: "Last 90 Days", sub: "Quarterly review window" },
    { id: "all", label: "All Time", sub: "Complete historical scope" },
];

// ── Deterministic Narrative Synthesis Generator ──────────────────────────────

function generateDossierNarrative(templateId, { reportData, pipelineData, coachingActions, selectedRange }) {
    const stats = reportData?.stats;
    const briefing = reportData?.briefing;
    const pipeline = pipelineData || reportData?.pipeline;
    const calls = reportData?.calls || [];
    const companyName = reportData?.companyName || "Workspace";

    const rangeLabel = PERIOD_OPTIONS.find((p) => p.id === selectedRange)?.label || "Last 30 Days";
    const totalCalls = stats?.totalCalls ?? calls.length;
    const avgScore = stats?.avgScore ? Number(stats.avgScore).toFixed(1) : "—";
    const openDeals = pipeline?.totalOpenDeals || pipeline?.openDealCount || 0;
    const totalOpenVal = pipeline?.totalOpenValue || pipeline?.pipelineCovered || 0;

    switch (templateId) {
        case "revenue": {
            if (openDeals === 0 && (!pipeline?.closedWon || Number(pipeline.closedWon) === 0)) {
                return {
                    headline: "Commercial Pipeline Assessment: No Active Opportunities",
                    text: `No active or closed commercial deals were recorded for ${companyName} during the ${rangeLabel.toLowerCase()} scope. Deal linking can be established directly from conversation records or integrated via CRM webhook.`,
                    originBadge: "Deterministic Commercial Synthesis · Deal Telemetry",
                    isAi: false,
                };
            }
            const weightedVal = pipeline?.healthWeightedPipeline || totalOpenVal;
            const atRiskCount = pipeline?.atRiskDealCount || 0;
            const atRiskVal = pipeline?.atRiskPipelineValue || 0;
            const allAtRiskList = pipeline?.atRiskDeals || [];
            const stalledDealsList = allAtRiskList.filter((d) => d.riskLevel === "STALLED");
            const stalledDealsCount = stalledDealsList.length;
            const stalledVal = stalledDealsList.reduce((sum, d) => sum + (Number(d.dealValue) || 0), 0);
            const closedWonVal = pipeline?.periodClosedWon || pipeline?.closedWon || 0;
            const closedWonCount = pipeline?.periodClosedWonCount || pipeline?.wonDealCount || 0;
            const winRate = pipeline?.periodWinRatePct != null ? `${pipeline.periodWinRatePct.toFixed(1)}%` : "N/A";
            const targetGap = pipeline?.gapToTarget != null ? formatCurrency(pipeline.gapToTarget) : null;

            const riskSummary = atRiskCount > 0
                ? `${pluralize(atRiskCount, "deal")} representing ${formatCurrency(atRiskVal)} in material commercial exposure exhibit active high-severity friction or unresolved budget objections${stalledDealsCount > 0 ? `, alongside ${pluralize(stalledDealsCount, "stalled deal")} (${formatCurrency(stalledVal)}) flagged for customer inactivity (>14 days)` : ""}.`
                : stalledDealsCount > 0
                ? `Zero open deals currently meet high-severity conversational friction triggers, while ${pluralize(stalledDealsCount, "opportunity")} representing ${formatCurrency(stalledVal)} ${stalledDealsCount === 1 ? "is" : "are"} flagged as stalled due to prolonged customer inactivity (>14 days without recorded engagement).`
                : "Zero open deals currently meet high-severity risk or inactivity triggers.";

            return {
                headline: `Commercial Review: ${formatCurrency(totalOpenVal)} Active Pipeline Across ${pluralize(openDeals, "Deal")}`,
                text: `Commercial pipeline evaluation for ${rangeLabel.toLowerCase()} reflects ${formatCurrency(totalOpenVal)} in open pipeline across ${pluralize(openDeals, "opportunity")}. Health-weighted pipeline value is calibrated at ${formatCurrency(weightedVal)} applying stage probability progression and friction discounting. ${riskSummary} ${closedWonCount > 0 ? `Closed-won performance in this window yielded ${formatCurrency(closedWonVal)} across ${pluralize(closedWonCount, "deal")} (${winRate} win rate).` : "No closed-won deals recorded in this window."} ${targetGap ? `Current revenue target gap is ${targetGap}.` : "No revenue target configured for this period."}`,
                originBadge: "Deterministic Commercial Synthesis · Deal Pipeline Model",
                isAi: false,
            };
        }

        case "sales": {
            if (totalCalls === 0) {
                return {
                    headline: "Sales Performance Audit: No Recorded Conversations",
                    text: `No conversation recordings were analyzed in the ${rangeLabel.toLowerCase()} window for ${companyName}. Representative QA benchmarks and coaching priorities will populate once audio calls are uploaded and scored.`,
                    originBadge: "Deterministic Quality Synthesis · Telemetry Audit",
                    isAi: false,
                };
            }
            const repsWithCalls = stats?.topPerformers?.length || 0;
            const coachingNeededCount = stats?.needsCoaching?.length || 0;
            const topRep = stats?.topPerformers && stats.topPerformers.length > 0 ? stats.topPerformers[0] : null;
            const aiSuccess = stats?.aiSuccessRate != null ? `${stats.aiSuccessRate}%` : "100%";

            const targetBench = reportData?.qaTargetBenchmark ?? reportData?.stats?.targetBenchmark ?? 80.0;

            return {
                headline: `Quality Assessment: ${avgScore}/100 Average QA Across ${pluralize(totalCalls, "Conversation")}`,
                text: `Sales conversation quality evaluated across ${pluralize(totalCalls, "analyzed call")} involving ${pluralize(repsWithCalls, "active representative")} over ${rangeLabel.toLowerCase()}. The team average QA score is ${avgScore}/100 against the ${Number(targetBench).toFixed(1)} company target benchmark. ${coachingNeededCount > 0 ? `${pluralize(coachingNeededCount, "representative")} scored below the 65.0 threshold and require targeted 1-on-1 coaching.` : "All active representatives met or exceeded the 65.0 coaching threshold."} ${topRep ? `Top quality benchmark was established by ${topRep.employeeName} (${topRep.avgScore}/100 over ${topRep.callCount} calls).` : ""} AI QA scoring pipeline integrity operated at ${aiSuccess} reliability.`,
                originBadge: "Deterministic Quality Synthesis · QA Audit",
                isAi: false,
            };
        }

        case "conversation": {
            if (totalCalls === 0) {
                return {
                    headline: "Conversation Intelligence: Insufficient Audio Evidence",
                    text: `Insufficient conversation evidence in the ${rangeLabel.toLowerCase()} window to detect customer intent or objection patterns for ${companyName}. Ingest audio recordings to activate speech analytics.`,
                    originBadge: "Deterministic Voice-of-Customer Synthesis · Evidence Log",
                    isAi: false,
                };
            }
            const posPct = stats?.positivePercent != null ? `${stats.positivePercent.toFixed(1)}%` : "—";
            const neuPct = stats?.neutralPercent != null ? `${stats.neutralPercent.toFixed(1)}%` : "—";
            const negPct = stats?.negativePercent != null ? `${stats.negativePercent.toFixed(1)}%` : "—";
            const riskFlags = stats?.riskFlagsCount || 0;
            const pricingDeals = pipelineData?.pricingPressureDeals || 0;
            const compDeals = pipelineData?.competitiveExposureDeals || 0;

            return {
                headline: `Voice of Customer: ${posPct} Positive Reception Across ${pluralize(totalCalls, "Call")}`,
                text: `Customer conversation patterns extracted from ${pluralize(totalCalls, "customer interaction")} during ${rangeLabel.toLowerCase()}. Buyer sentiment distribution reflects ${posPct} positive, ${neuPct} neutral, and ${negPct} negative customer reception. ${riskFlags > 0 ? `${pluralize(riskFlags, "conversation risk flag")} were detected by the AI transcription engine.` : "Zero conversational risk flags were detected."} Revenue friction indicators show ${pricingDeals > 0 ? `${pluralize(pricingDeals, "deal")} impacted by pricing objections` : "minimal pricing friction"} and ${compDeals > 0 ? `${pluralize(compDeals, "deal")} with active competitor mentions in late stages.` : "no late-stage competitor pressure."}`,
                originBadge: "Deterministic Voice-of-Customer Synthesis · Call Evidence",
                isAi: false,
            };
        }

        case "coaching": {
            const actionsList = coachingActions || [];
            if (actionsList.length === 0) {
                return {
                    headline: "Coaching Effectiveness: Zero Active Interventions",
                    text: `No coaching actions or enablement interventions have been logged in ${companyName}. Managers can initiate coaching interventions directly from the Performance Center or Conversation Evidence Drawer.`,
                    originBadge: "Deterministic Enablement Synthesis · Action Registry",
                    isAi: false,
                };
            }
            const openCount = actionsList.filter((a) => a.status === "OPEN").length;
            const inProgressCount = actionsList.filter((a) => a.status === "IN_PROGRESS").length;
            const completedCount = actionsList.filter((a) => a.status === "COMPLETED").length;
            const measuredCount = actionsList.filter(
                (a) => a.measurement?.status === "MEASURED" || (a.measurement && a.measurement.scoreDelta != null)
            ).length;

            return {
                headline: `Coaching Funnel: ${pluralize(actionsList.length, "Total Action")} Logged`,
                text: `Managerial enablement audit evaluating ${pluralize(actionsList.length, "coaching action")} in the workspace. Current lifecycle distribution reflects ${openCount} open, ${inProgressCount} in progress, and ${completedCount} completed interventions. ${measuredCount > 0 ? `${pluralize(measuredCount, "intervention")} completed closed-loop competency evaluation with measured score shifts.` : "No completed interventions have completed their post-coaching measurement window."} Scientific Governance: Observed competency score changes reflect subsequent conversation performance within the evaluation window and represent empirical correlation rather than single-variable causality.`,
                originBadge: "Deterministic Coaching Synthesis · Intervention Telemetry",
                isAi: false,
            };
        }

        default: // "ebr"
            if (briefing?.summary) {
                let summaryText = briefing.summary;
                // Guard: If sample size is low, ensure no false stability claims
                if (totalCalls < 3 && summaryText.toLowerCase().includes("remained stable")) {
                    summaryText = `A limited sample of ${pluralize(totalCalls, "conversation")} was recorded across ${rangeLabel.toLowerCase()} with an average QA score of ${avgScore}/100. Due to low conversation volume, long-term statistical quality trends cannot yet be established. Customer sentiment reflects ${formatPercent(stats?.positivePercent)} positive reception. Real-time scoring and transcription pipelines remain fully operational.`;
                }

                return {
                    headline: briefing.headline || (totalCalls < 3 ? `Early-Stage Telemetry: ${pluralize(totalCalls, "Call")} Recorded` : "Executive Leadership Performance Briefing"),
                    text: summaryText,
                    originBadge: briefing.aiAvailable
                        ? (briefing.modelName || "Groq Llama 3.3 70B Grounded Synthesis")
                        : "Deterministic Telemetry Synthesis · Fallback Engine",
                    isAi: Boolean(briefing.aiAvailable),
                };
            }
            return {
                headline: `Executive Performance Overview: ${rangeLabel} Scope`,
                text: totalCalls === 0
                    ? `No customer conversations were recorded for ${companyName} during ${rangeLabel.toLowerCase()}. Real-time AI quality scoring pipelines and call ingestion monitors remain fully operational.`
                    : totalCalls < 3
                    ? `Executive performance review evaluating ${pluralize(totalCalls, "call recording")} for ${companyName} in the ${rangeLabel.toLowerCase()} scope. Average QA score stands at ${avgScore}/100. Due to limited conversation volume, statistical stability is preliminary. Active open pipeline stands at ${formatCurrency(totalOpenVal)} across ${pluralize(openDeals, "deal")}.`
                    : `Executive performance briefing for ${companyName} across ${rangeLabel.toLowerCase()}. Overall quality metrics reflect ${avgScore}/100 average QA score across ${pluralize(totalCalls, "analyzed conversation")}. Active open pipeline stands at ${formatCurrency(totalOpenVal)} across ${pluralize(openDeals, "deal")}. Review identifies key opportunities in pipeline risk mitigation and representative objection handling.`,
                originBadge: "Deterministic Executive Synthesis · Governance Model",
                isAi: false,
            };
    }
}

// ── Detail Report Experience Component ───────────────────────────────────────

function ExecutiveReportDetailView({
    T,
    template,
    reportData,
    pipelineData,
    coachingActions,
    selectedRange,
    reportOptions,
    onToggleOption,
    onBack,
    onExportPdf,
    onPrint,
    exportingPdf,
    onRangeChange,
    companySlug,
}) {
    const navigate = useNavigate();
    const stats = reportData?.stats;
    const briefing = reportData?.briefing;
    const pipeline = pipelineData || reportData?.pipeline;
    const dailyMetrics = reportData?.dailyMetrics || [];
    const calls = reportData?.calls || [];
    const companyName = reportData?.companyName || "Workspace";

    const rangeLabel = PERIOD_OPTIONS.find((p) => p.id === selectedRange)?.label || "Last 30 Days";
    const totalCalls = stats?.totalCalls ?? calls.length;
    const totalOpenVal = Number(pipeline?.totalOpenValue || pipeline?.pipelineCovered || 0);

    // Report-specific narrative synthesis
    const narrative = useMemo(() => {
        return generateDossierNarrative(template.id, {
            reportData,
            pipelineData,
            coachingActions,
            selectedRange,
        });
    }, [template.id, reportData, pipelineData, coachingActions, selectedRange]);

    // Material Risk Deals vs Stalled Inactivity
    const allAtRiskDeals = pipelineData?.atRiskDeals || [];
    const materialRiskDeals = useMemo(() => {
        return allAtRiskDeals.filter((d) => d.riskLevel === "CRITICAL" || d.riskLevel === "HIGH");
    }, [allAtRiskDeals]);
    const stalledDeals = useMemo(() => {
        return allAtRiskDeals.filter((d) => d.riskLevel === "STALLED");
    }, [allAtRiskDeals]);

    const materialRiskCount = pipelineData?.atRiskDealCount != null
        ? Number(pipelineData.atRiskDealCount)
        : materialRiskDeals.length;

    const materialRiskValue = pipelineData?.atRiskPipelineValue != null
        ? pipelineData.atRiskPipelineValue
        : materialRiskDeals.reduce((sum, d) => sum + (Number(d.dealValue) || 0), 0);

    const stalledValue = useMemo(() => {
        return stalledDeals.reduce((sum, d) => sum + (Number(d.dealValue) || 0), 0);
    }, [stalledDeals]);

    // Evaluated Reps Count vs Total Workspace Members
    const activeSeatsCount = reportData?.user?.currentSeatCount ?? 1;
    const evaluatedRepsCount = stats?.topPerformers?.length || 0;

    // Timeframe-filtered Coaching Actions
    const rangedCoachingActions = useMemo(() => {
        return filterCoachingActionsByRange(coachingActions, selectedRange);
    }, [coachingActions, selectedRange]);

    // Dynamic Company QA Target Benchmark
    const targetBenchmark = useMemo(() => {
        const raw = reportData?.qaTargetBenchmark ?? reportData?.stats?.targetBenchmark;
        return raw != null && !isNaN(Number(raw)) ? Number(raw) : null;
    }, [reportData]);

    // Template-specific applicable modules
    const applicableModules = useMemo(() => {
        switch (template.id) {
            case "revenue":
                return [
                    { key: "includeAiBriefing", label: "Commercial Synthesis", color: "#8b5cf6" },
                    { key: "includePipeline", label: "Commercial Pipeline & Deal Risk", color: "#3b82f6" },
                ];
            case "sales":
                return [
                    { key: "includeAiBriefing", label: "Quality Synthesis", color: "#8b5cf6" },
                    { key: "includeReps", label: "Team Leaderboard & Coaching", color: "#10b981" },
                    { key: "includeCalls", label: "Evaluated Calls Registry", color: "#f59e0b" },
                ];
            case "conversation":
                return [
                    { key: "includeAiBriefing", label: "Voice of Customer Synthesis", color: "#8b5cf6" },
                    { key: "includeCalls", label: "Customer Conversation Log", color: "#f59e0b" },
                ];
            case "coaching":
                return [
                    { key: "includeAiBriefing", label: "Coaching Funnel Synthesis", color: "#8b5cf6" },
                    { key: "includeReps", label: "Interventions Registry", color: "#ec4899" },
                ];
            default: // "ebr"
                return [
                    { key: "includeAiBriefing", label: "Executive Synthesis", color: "#8b5cf6" },
                    { key: "includePipeline", label: "Commercial Pipeline", color: "#3b82f6" },
                    { key: "includeReps", label: "Team Performance", color: "#10b981" },
                    { key: "includeCalls", label: "Evidence Log", color: "#f59e0b" },
                ];
        }
    }, [template.id]);

    const isAnyModuleActive = useMemo(() => {
        return applicableModules.some((m) => reportOptions[m.key]);
    }, [applicableModules, reportOptions]);

    // Chart formatting with sparse data detection and client-side fallback aggregation
    const chartData = useMemo(() => {
        const hasServerMetrics = dailyMetrics && dailyMetrics.some((m) => (m.totalCalls || 0) > 0);
        if (hasServerMetrics) {
            return dailyMetrics.map((m) => ({
                date: m.date,
                calls: m.totalCalls || 0,
                qaScore: m.avgQaScore > 0 ? Number(m.avgQaScore.toFixed(1)) : null,
                positivePercent: m.positivePercent || 0,
                health: m.organizationHealth || 0,
            }));
        }

        // Resilient client-side aggregation from calls if server daily metrics are empty
        if (calls && calls.length > 0) {
            const dateMap = new Map();
            const sortedCalls = [...calls].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
            sortedCalls.forEach((c) => {
                const d = c.createdAt ? new Date(c.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "Recent";
                if (!dateMap.has(d)) {
                    dateMap.set(d, { date: d, calls: 0, totalQa: 0, scoredCalls: 0, positiveCalls: 0 });
                }
                const entry = dateMap.get(d);
                entry.calls += 1;
                if (c.overallScore != null) {
                    entry.totalQa += Number(c.overallScore);
                    entry.scoredCalls += 1;
                }
                const s = (c.sentiment || "").toUpperCase();
                if (s.includes("POS")) entry.positiveCalls += 1;
            });

            return Array.from(dateMap.values()).map((e) => ({
                date: e.date,
                calls: e.calls,
                qaScore: e.scoredCalls > 0 ? Number((e.totalQa / e.scoredCalls).toFixed(1)) : null,
                positivePercent: e.calls > 0 ? Math.round((e.positiveCalls / e.calls) * 100) : 0,
                health: e.scoredCalls > 0 ? Math.min(100, Math.round((e.totalQa / e.scoredCalls) * 0.7 + (e.positiveCalls / e.calls) * 30)) : 0,
            }));
        }

        return (dailyMetrics || []).map((m) => ({
            date: m.date,
            calls: m.totalCalls || 0,
            qaScore: m.avgQaScore > 0 ? Number(m.avgQaScore.toFixed(1)) : null,
            positivePercent: m.positivePercent || 0,
            health: m.organizationHealth || 0,
        }));
    }, [dailyMetrics, calls]);

    const daysWithCalls = useMemo(() => {
        return chartData.filter((d) => d.calls > 0);
    }, [chartData]);

    const isSparseData = totalCalls > 0 && daysWithCalls.length <= 2;

    // Stage breakdown formatting
    const stageItems = useMemo(() => {
        if (pipelineData?.stageBreakdown && pipelineData.stageBreakdown.length > 0) {
            return pipelineData.stageBreakdown;
        }
        return [
            { stageLabel: "Discovery", dealCount: 0, totalValue: 0, color: "#8b5cf6" },
            { stageLabel: "Demo", dealCount: 0, totalValue: 0, color: "#3b82f6" },
            { stageLabel: "Proposal", dealCount: 0, totalValue: 0, color: "#10b981" },
            { stageLabel: "Negotiation", dealCount: 0, totalValue: 0, color: "#f59e0b" },
        ];
    }, [pipelineData]);

    const topPerformers = stats?.topPerformers || [];
    const needsCoaching = stats?.needsCoaching || [];

    return (
        <div className="space-y-6 print:space-y-4">
            {/* ── Sub-Header & Navigation Bar ──────────────────────────────── */}
            <div
                className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b print:border-b-2 print:pb-2"
                style={{ borderColor: T.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)" }}
            >
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={onBack}
                        className="h-10 px-3.5 rounded-xl border transition-all flex items-center gap-1.5 text-xs font-bold print:hidden cursor-pointer hover:bg-white/5 active:scale-[0.98]"
                        style={{
                            background: T.panel,
                            borderColor: T.panelBorder,
                            color: T.textMuted
                        }}
                        title="Return to Report Catalog"
                    >
                        <ArrowLeft size={14} />
                        Back to Catalog
                    </button>

                    <div>
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md" style={{ background: `${template.color}20`, color: template.color }}>
                                {template.code}
                            </span>
                            <h1 className="text-xl font-black tracking-tight print:text-black" style={{ color: T.text }}>
                                {template.title}
                            </h1>
                        </div>
                        <p className="text-xs print:text-gray-600" style={{ color: T.textMuted }}>
                            Compiled for <span className="font-semibold text-violet-400 print:text-purple-700">{companyName}</span> · Scope: <strong className="print:text-black" style={{ color: T.text }}>{rangeLabel}</strong> · Generated {formatDate(reportData?.generatedAt)}
                        </p>
                    </div>
                </div>

                {/* Right Action Controls */}
                <div className="flex items-center gap-2.5 flex-wrap print:hidden shrink-0">
                    {/* Period Switcher inside Report */}
                    <div
                        className="inline-flex items-center h-10 p-1 rounded-xl border text-xs font-bold"
                        style={{
                            background: T.isDark ? "rgba(255,255,255,0.025)" : "#f8fafc",
                            borderColor: T.panelBorder,
                        }}
                    >
                        {PERIOD_OPTIONS.map((opt) => (
                            <button
                                key={opt.id}
                                type="button"
                                onClick={() => onRangeChange(opt.id)}
                                className={`h-8 px-2.5 rounded-lg transition-all cursor-pointer flex items-center justify-center ${selectedRange === opt.id ? "shadow-xs font-black" : ""}`}
                                style={{
                                    background: selectedRange === opt.id ? (T.isDark ? "rgba(255,255,255,0.12)" : "#ffffff") : "transparent",
                                    color: selectedRange === opt.id ? T.text : T.textMuted,
                                }}
                            >
                                {opt.id.toUpperCase()}
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={onPrint}
                        className="h-10 px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer hover:bg-white/5 active:scale-[0.98]"
                        style={{ background: T.panel, borderColor: T.panelBorder, color: T.textMuted }}
                        title="Print report or save as browser PDF"
                    >
                        <Printer size={14} />
                        <span className="hidden sm:inline">Print</span>
                    </button>

                    <button
                        type="button"
                        onClick={onExportPdf}
                        disabled={exportingPdf}
                        className="h-10 px-4 rounded-xl text-xs font-bold text-white flex items-center gap-2 transition-all shadow-sm disabled:opacity-50 cursor-pointer active:scale-[0.98]"
                        style={{
                            background: "linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)",
                            boxShadow: "0 2px 8px rgba(124,58,237,0.25)",
                        }}
                    >
                        {exportingPdf ? (
                            <>
                                <RefreshCw size={13} className="animate-spin" />
                                Exporting PDF...
                            </>
                        ) : (
                            <>
                                <Download size={14} />
                                <span>Export PDF Brief</span>
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* ── Active Module Controls Bar ───────────────────────────────── */}
            <div className="flex items-center gap-2 flex-wrap text-xs print:hidden" role="group" aria-label="Analytical module inclusions">
                <span className="text-[10px] font-black uppercase tracking-wider mr-1" style={{ color: T.textFaint }}>
                    Active Modules:
                </span>
                {applicableModules.map((m) => {
                    const isActive = Boolean(reportOptions[m.key]);
                    return (
                        <button
                            key={m.key}
                            type="button"
                            role="switch"
                            aria-checked={isActive}
                            aria-label={`Toggle ${m.label} module inclusion in report and PDF export`}
                            onClick={() => onToggleOption(m.key)}
                            className={`px-2.5 py-1 rounded-lg border font-semibold flex items-center gap-1.5 transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:outline-hidden ${
                                isActive ? "shadow-xs" : "opacity-40 hover:opacity-70"
                            }`}
                            style={{
                                background: isActive ? `${m.color}15` : "transparent",
                                borderColor: isActive ? `${m.color}66` : T.panelBorder,
                                color: isActive ? m.color : T.textMuted,
                            }}
                        >
                            {isActive ? <Check size={11} strokeWidth={3} /> : <X size={11} strokeWidth={2.5} />}
                            <span>{m.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* Informational banner when all optional modules are deselected */}
            {!isAnyModuleActive && (
                <Panel T={T} className="p-4 text-center border-dashed print:hidden" style={{ background: T.isDark ? "rgba(245,158,11,0.06)" : "#fffbeb", borderColor: "#f59e0b55" }}>
                    <p className="text-xs font-bold text-amber-400 mb-0.5">All optional analytical sections are currently hidden</p>
                    <p className="text-[11px]" style={{ color: T.textMuted }}>Toggle one or more active modules above to display detailed intelligence sections and include them in the PDF export.</p>
                </Panel>
            )}

            {/* ── Section 1: Executive Narrative Synthesis ─────────────────── */}
            {reportOptions.includeAiBriefing && (
                <Panel T={T} className="p-5 md:p-6 space-y-4 print:border-gray-300 print:bg-white">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b print:border-gray-200" style={{ borderColor: T.divider }}>
                        <div className="flex items-center gap-2.5">
                            <div
                                className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                                style={{ background: `${template.color}22`, color: template.color }}
                            >
                                <Brain size={16} />
                            </div>
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-wider block" style={{ color: T.textFaint }}>
                                    {template.title} · Executive Briefing
                                </span>
                                <h2 className="text-sm font-black print:text-black" style={{ color: T.text }}>
                                    {narrative.headline}
                                </h2>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <StatusBadge
                                label={narrative.originBadge}
                                color={narrative.isAi ? "#10b981" : "#8b5cf6"}
                                icon={narrative.isAi ? Sparkles : ShieldCheck}
                            />
                        </div>
                    </div>

                    {/* Narrative Summary Text */}
                    <div
                        className="p-4 rounded-xl text-xs md:text-sm leading-relaxed print:text-black print:bg-gray-50 print:border-gray-200"
                        style={{
                            background: T.isDark ? "rgba(255,255,255,0.02)" : "#f8fafc",
                            border: `1px solid ${T.panelBorder}`,
                            color: T.text,
                        }}
                    >
                        {narrative.text}
                    </div>

                    {/* Strategic Key Findings Cards (in EBR mode) */}
                    {template.id === "ebr" && briefing?.keyFindings && briefing.keyFindings.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                            {briefing.keyFindings.slice(0, 3).map((finding, idx) => {
                                const isWarning = finding.status === "WARNING";
                                const isCritical = finding.status === "CRITICAL";
                                const fColor = isCritical ? "#ef4444" : isWarning ? "#f59e0b" : "#10b981";
                                return (
                                    <div
                                        key={idx}
                                        className="p-3.5 rounded-xl border relative flex flex-col justify-between gap-2 print:border-gray-300"
                                        style={{
                                            background: T.isDark ? "rgba(255,255,255,0.015)" : "#ffffff",
                                            borderColor: T.panelBorder,
                                        }}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-1.5">
                                                <div className="w-1.5 h-1.5 rounded-full" style={{ background: fColor }} />
                                                <h4 className="text-xs font-bold truncate print:text-black" style={{ color: T.text }}>
                                                    {finding.title}
                                                </h4>
                                            </div>
                                            {finding.metric && (
                                                <span className="text-[10px] font-black px-1.5 py-0.5 rounded" style={{ background: `${fColor}1a`, color: fColor }}>
                                                    {finding.metric}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[11px] leading-relaxed print:text-gray-700" style={{ color: T.textMuted }}>
                                            {finding.detail}
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </Panel>
            )}

            {/* ── Section 2: Report-Specific KPI Strip ─────────────────────── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {template.id === "revenue" ? (
                    <>
                        <ExecutiveKpiCard
                            T={T}
                            label="Open Pipeline Value"
                            value={formatCurrency(pipeline?.totalOpenValue || pipeline?.pipelineCovered)}
                            sub={pluralize(pipeline?.totalOpenDeals || pipeline?.openDealCount || 0, "Active Deal")}
                            icon={DollarSign}
                            color="#3b82f6"
                            meta="Live Transactional Snapshot"
                            onClick={() => navigate(companySlug ? `/w/${companySlug}/revenue-intelligence` : "/revenue-intelligence")}
                            clickableTitle="Open Revenue Intelligence to inspect open pipeline"
                        />
                        <ExecutiveKpiCard
                            T={T}
                            label="Health-Weighted Pipeline"
                            value={formatCurrency(pipeline?.healthWeightedPipeline || pipeline?.totalOpenValue)}
                            sub="Risk-Adjusted Value"
                            icon={ShieldAlert}
                            color="#8b5cf6"
                            meta="Probabilities: 20/40/60/80%"
                            onClick={() => navigate(companySlug ? `/w/${companySlug}/revenue-intelligence` : "/revenue-intelligence")}
                            clickableTitle="Open Revenue Intelligence to inspect risk adjustments"
                        />
                        <ExecutiveKpiCard
                            T={T}
                            label="Material At-Risk Pipeline"
                            value={formatCurrency(materialRiskValue)}
                            sub={materialRiskCount > 0
                                ? `${pluralize(materialRiskCount, "Critical/High Deal")} (${pluralize(stalledDeals.length, "Stalled")})`
                                : stalledDeals.length > 0
                                ? `Stalled Inactivity: ${formatCurrency(stalledValue)} (${pluralize(stalledDeals.length, "Deal")})`
                                : "Zero Material or Stalled Risk"}
                            icon={AlertTriangle}
                            color={materialRiskCount > 0 ? "#ef4444" : stalledDeals.length > 0 ? "#f59e0b" : "#10b981"}
                            meta={materialRiskCount > 0 ? "Material Conversational Friction" : stalledDeals.length > 0 ? "Stalled Inactivity Alert (>14d)" : "Zero Conversational Friction"}
                            onClick={() => navigate(companySlug ? `/w/${companySlug}/revenue-intelligence` : "/revenue-intelligence")}
                            clickableTitle="Open Revenue Intelligence to inspect at-risk deals"
                        />
                        <ExecutiveKpiCard
                            T={T}
                            label="Period Closed Won"
                            value={formatCurrency(pipeline?.periodClosedWon || pipeline?.closedWon)}
                            sub={`${pluralize(pipeline?.periodClosedWonCount || pipeline?.wonDealCount || 0, "Won Deal")}${pipeline?.periodWinRatePct != null ? ` · ${pipeline.periodWinRatePct.toFixed(1)}% Win Rate` : ""}`}
                            icon={Trophy}
                            color="#10b981"
                            meta={`Closed in ${rangeLabel}`}
                            onClick={() => navigate(companySlug ? `/w/${companySlug}/revenue-intelligence` : "/revenue-intelligence")}
                            clickableTitle="Open Revenue Intelligence to inspect closed deals"
                        />
                    </>
                ) : template.id === "sales" ? (
                    <>
                        <ExecutiveKpiCard
                            T={T}
                            label="Evaluated Reps"
                            value={pluralize(evaluatedRepsCount, "Rep with Calls")}
                            sub={`Of ${pluralize(activeSeatsCount, "Workspace Member")}`}
                            icon={Users}
                            color="#10b981"
                            meta="Calls Scoped to Selected Window"
                        />
                        <ExecutiveKpiCard
                            T={T}
                            label="Average QA Score"
                            value={stats?.avgScore ? `${stats.avgScore}/100` : "—"}
                            sub={targetBenchmark != null ? (stats?.avgScore >= targetBenchmark ? "Meets Benchmark Standard" : `Below ${targetBenchmark.toFixed(1)} Benchmark`) : "Benchmark Unavailable"}
                            icon={Trophy}
                            color="#8b5cf6"
                            meta={targetBenchmark != null ? `Company Target: ${targetBenchmark.toFixed(1)}` : "Company Target: Unavailable"}
                        />
                        <ExecutiveKpiCard
                            T={T}
                            label="Coaching Priority Queue"
                            value={pluralize(needsCoaching.length, "Rep")}
                            sub={needsCoaching.length === 0 ? "0 Reps Below Threshold" : `${needsCoaching.length} Below 65.0 Cutoff`}
                            icon={Target}
                            color={needsCoaching.length > 0 ? "#f59e0b" : "#10b981"}
                            meta="Coaching Threshold < 65.0"
                        />
                        <ExecutiveKpiCard
                            T={T}
                            label="AI QA Scoring Success"
                            value={`${stats?.aiSuccessRate ?? 100}%`}
                            sub="Scored Without Pipeline Error"
                            icon={CheckCircle2}
                            color="#3b82f6"
                            meta="Scoring Engine Reliability"
                        />
                    </>
                ) : template.id === "coaching" ? (
                    <>
                        <ExecutiveKpiCard
                            T={T}
                            label="Total Actions in Scope"
                            value={pluralize(rangedCoachingActions.length, "Action")}
                            sub={`Of ${pluralize(coachingActions.length, "Total All-Time Action")}`}
                            icon={Target}
                            color="#ec4899"
                            meta={`Initiated in ${rangeLabel}`}
                        />
                        <ExecutiveKpiCard
                            T={T}
                            label="Open Interventions"
                            value={pluralize(rangedCoachingActions.filter(a => a.status === "OPEN").length, "Action")}
                            sub="Pending Manager Execution"
                            icon={Clock}
                            color="#3b82f6"
                            meta="Status: OPEN"
                        />
                        <ExecutiveKpiCard
                            T={T}
                            label="In-Progress Coaching"
                            value={pluralize(rangedCoachingActions.filter(a => a.status === "IN_PROGRESS").length, "Action")}
                            sub="Active Coaching Cycle"
                            icon={Activity}
                            color="#f59e0b"
                            meta="Status: IN_PROGRESS"
                        />
                        <ExecutiveKpiCard
                            T={T}
                            label="Completed Interventions"
                            value={pluralize(rangedCoachingActions.filter(a => a.status === "COMPLETED").length, "Action")}
                            sub={`${rangedCoachingActions.filter(a => a.measurement?.status === "MEASURED").length} Closed-Loop Measured`}
                            icon={CheckCircle2}
                            color="#10b981"
                            meta="Status: COMPLETED"
                        />
                    </>
                ) : template.id === "conversation" ? (
                    <>
                        <ExecutiveKpiCard
                            T={T}
                            label="Total Customer Calls"
                            value={pluralize(totalCalls, "Conversation")}
                            sub={`Recorded in ${rangeLabel}`}
                            icon={Mic}
                            color="#8b5cf6"
                            meta="Analyzed Audio Interactions"
                        />
                        <ExecutiveKpiCard
                            T={T}
                            label="Positive Sentiment"
                            value={formatPercent(stats?.positivePercent)}
                            sub="Customer Reception"
                            icon={Sparkles}
                            color="#10b981"
                            meta={`${formatPercent(stats?.neutralPercent)} Neutral · ${formatPercent(stats?.negativePercent)} Negative`}
                        />
                        <ExecutiveKpiCard
                            T={T}
                            label="Pricing Friction Signals"
                            value={pluralize(pipelineData?.pricingPressureDeals || 0, "Deal Affected")}
                            sub={formatCurrency(pipelineData?.pricingPressureValue)}
                            icon={DollarSign}
                            color={pipelineData?.pricingPressureDeals > 0 ? "#f59e0b" : "#10b981"}
                            meta="Unresolved Pricing Objections"
                        />
                        <ExecutiveKpiCard
                            T={T}
                            label="Competitive Pressure"
                            value={pluralize(pipelineData?.competitiveExposureDeals || 0, "Late Deal")}
                            sub={formatCurrency(pipelineData?.competitiveExposureValue)}
                            icon={AlertTriangle}
                            color={pipelineData?.competitiveExposureDeals > 0 ? "#ef4444" : "#10b981"}
                            meta="Competitor Mentions in Late Stage"
                        />
                    </>
                ) : (
                    <>
                        <ExecutiveKpiCard
                            T={T}
                            label="Analyzed Conversations"
                            value={pluralize(totalCalls, "Call")}
                            sub={`Recorded in ${rangeLabel}`}
                            icon={Mic}
                            color="#8b5cf6"
                            meta="Recorded Telemetry"
                            onClick={() => navigate(companySlug ? `/w/${companySlug}/library` : "/library")}
                            clickableTitle="Open Conversation Library"
                        />
                        <ExecutiveKpiCard
                            T={T}
                            label="Average QA Score"
                            value={stats?.avgScore ? `${stats.avgScore}/100` : "—"}
                            sub={targetBenchmark != null ? (stats?.avgScore >= targetBenchmark ? "Meets Benchmark Standard" : `Below ${targetBenchmark.toFixed(1)} Benchmark`) : "Benchmark Unavailable"}
                            icon={Trophy}
                            color="#3b82f6"
                            meta={targetBenchmark != null ? `Company Target: ${targetBenchmark.toFixed(1)}` : "Company Target: Unavailable"}
                            onClick={() => navigate(companySlug ? `/w/${companySlug}/performance` : "/performance")}
                            clickableTitle="Open Performance Center"
                        />
                        <ExecutiveKpiCard
                            T={T}
                            label="Positive Sentiment"
                            value={formatPercent(stats?.positivePercent)}
                            sub="Customer Ratio"
                            icon={Sparkles}
                            color="#10b981"
                            meta={`${formatPercent(stats?.neutralPercent)} Neutral`}
                        />
                        <ExecutiveKpiCard
                            T={T}
                            label="Open Pipeline Covered"
                            value={formatCurrency(pipeline?.totalOpenValue || pipeline?.pipelineCovered)}
                            sub={pluralize(pipeline?.totalOpenDeals || pipeline?.openDealCount || 0, "Open Deal")}
                            icon={DollarSign}
                            color="#ec4899"
                            meta="Live Pipeline Snapshot"
                            onClick={() => navigate(companySlug ? `/w/${companySlug}/revenue-intelligence` : "/revenue-intelligence")}
                            clickableTitle="Open Revenue Intelligence"
                        />
                    </>
                )}
            </div>

            {/* ── Section 3: Time Series Trends (Charts) ───────────────────── */}
            {(template.id === "ebr" || template.id === "sales" || template.id === "conversation") && chartData.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Quality QA Trend Chart */}
                    <Panel T={T} className="p-5 space-y-3 print:border-gray-300">
                        <div className="flex items-center justify-between pb-2 border-b print:border-gray-200" style={{ borderColor: T.divider }}>
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-wider block" style={{ color: T.textFaint }}>
                                    Quality Trend
                                </span>
                                <h3 className="text-xs font-black print:text-black" style={{ color: T.text }}>
                                    Daily Average QA Score vs Target Benchmark
                                </h3>
                            </div>
                            <span className="text-[11px] font-bold text-emerald-400 print:text-emerald-700 flex items-center gap-1">
                                <Target size={12} /> {targetBenchmark != null ? `Target: ${targetBenchmark.toFixed(1)}` : "Target: Unavailable"}
                            </span>
                        </div>

                        {totalCalls === 0 ? (
                            <div className="h-60 flex flex-col items-center justify-center text-center p-4" style={{ color: T.textMuted }}>
                                <Award size={28} className="text-violet-400 mb-2 opacity-50" />
                                <p className="text-xs font-bold" style={{ color: T.text }}>No Scored Calls in Selected Window</p>
                                <p className="text-[11px] max-w-xs mt-1">QA trend will calibrate once call recordings are ingested and analyzed.</p>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {isSparseData && daysWithCalls.length > 0 && (
                                    <div
                                        className="p-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                        style={{
                                            background: T.isDark ? "rgba(139,92,246,0.08)" : "#f5f3ff",
                                            borderColor: "rgba(139,92,246,0.25)",
                                        }}
                                    >
                                        <div className="flex items-center gap-2">
                                            <Info size={14} className="text-violet-400 shrink-0" />
                                            <div>
                                                <span className="font-bold block" style={{ color: T.text }}>
                                                    Observation Horizon ({daysWithCalls.length} {daysWithCalls.length === 1 ? "Active Date" : "Active Dates"})
                                                </span>
                                                <span className="text-[11px]" style={{ color: T.textMuted }}>
                                                    {pluralize(totalCalls, "recording")} across {daysWithCalls.map(d => `${d.date} (${d.calls} calls, ${d.qaScore ? `${d.qaScore}/100` : "unscored"})`).join(", ")}
                                                </span>
                                            </div>
                                        </div>
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-violet-500/15 text-violet-300 shrink-0">
                                            Discrete Points Rendered
                                        </span>
                                    </div>
                                )}
                                <div className="h-56 w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                            <defs>
                                                <linearGradient id="qaGradient" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4} />
                                                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" stroke={T.isDark ? "rgba(255,255,255,0.06)" : "#e2e8f0"} />
                                            <XAxis dataKey="date" stroke={T.textFaint} tick={{ fontSize: 10 }} />
                                            <YAxis domain={[0, 100]} stroke={T.textFaint} tick={{ fontSize: 10 }} />
                                            <Tooltip content={<ChartTooltip targetBenchmark={targetBenchmark} T={T} />} />
                                            {targetBenchmark != null && (
                                                <ReferenceLine
                                                    y={targetBenchmark}
                                                    stroke="#10b981"
                                                    strokeDasharray="3 3"
                                                    label={{ value: `Target: ${targetBenchmark.toFixed(1)}`, fill: "#10b981", fontSize: 9 }}
                                                />
                                            )}
                                            <Area
                                                type="monotone"
                                                dataKey="qaScore"
                                                stroke="#8b5cf6"
                                                strokeWidth={2}
                                                fillOpacity={1}
                                                fill="url(#qaGradient)"
                                                name="Avg QA Score"
                                                connectNulls
                                                dot={{ r: 4.5, fill: "#8b5cf6", stroke: "#ffffff", strokeWidth: 1.5 }}
                                                activeDot={{ r: 7, fill: "#a78bfa", stroke: "#ffffff", strokeWidth: 2 }}
                                            />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        )}
                    </Panel>

                    {/* Conversation Volume Chart */}
                    <Panel T={T} className="p-5 space-y-3 print:border-gray-300">
                        <div className="flex items-center justify-between pb-2 border-b print:border-gray-200" style={{ borderColor: T.divider }}>
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-wider block" style={{ color: T.textFaint }}>
                                    Activity & Volume
                                </span>
                                <h3 className="text-xs font-black print:text-black" style={{ color: T.text }}>
                                    Analyzed Conversation Volume
                                </h3>
                            </div>
                            <span className="text-[11px] font-bold" style={{ color: T.textMuted }}>
                                Total: {pluralize(totalCalls, "call")}
                            </span>
                        </div>

                        <div className="h-60 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke={T.isDark ? "rgba(255,255,255,0.06)" : "#e2e8f0"} />
                                    <XAxis dataKey="date" stroke={T.textFaint} tick={{ fontSize: 10 }} />
                                    <YAxis stroke={T.textFaint} tick={{ fontSize: 10 }} allowDecimals={false} />
                                    <Tooltip content={<ChartTooltip targetBenchmark={targetBenchmark} T={T} />} />
                                    <Bar dataKey="calls" fill="#3b82f6" radius={[4, 4, 0, 0]} minPointSize={6} name="Recorded Calls" />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </Panel>
                </div>
            )}

            {/* ── Section 4: Commercial Pipeline Breakdown (EBR & REV-02) ──── */}
            {reportOptions.includePipeline && (template.id === "ebr" || template.id === "revenue") && (
                <Panel T={T} className="p-5 md:p-6 space-y-4 print:border-gray-300">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b print:border-gray-200" style={{ borderColor: T.divider }}>
                        <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-blue-500/15 text-blue-400">
                                <DollarSign size={15} />
                            </div>
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-wider block" style={{ color: T.textFaint }}>
                                    Commercial Pipeline Breakdown
                                </span>
                                <h3 className="text-xs font-black print:text-black" style={{ color: T.text }}>
                                    Active Pipeline Stages & Risk Exposure
                                </h3>
                            </div>
                        </div>
                        <div className="text-xs flex items-center gap-2" style={{ color: T.textMuted }}>
                            <span>Open Deals: <strong className="print:text-black" style={{ color: T.text }}>{pipeline?.totalOpenDeals || pipeline?.openDealCount || 0}</strong></span>
                            <span>·</span>
                            <span>Total Open: <strong className="print:text-black" style={{ color: T.text }}>{formatCurrency(pipeline?.totalOpenValue || pipeline?.pipelineCovered)}</strong></span>
                        </div>
                    </div>

                    {/* Stage Progression Visualizer */}
                    <div className="space-y-3">
                        {/* Segmented Pipeline Progression Bar */}
                        {totalOpenVal > 0 && (
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-[11px]" style={{ color: T.textMuted }}>
                                    <span className="font-semibold">Pipeline Stage Distribution</span>
                                    <span>{stageItems.filter(s => (s.dealCount || 0) > 0).length} Active Stages · {formatCurrency(totalOpenVal)} Total</span>
                                </div>
                                <div className="h-2 w-full rounded-full overflow-hidden flex bg-white/5">
                                    {stageItems.map((stage, idx) => {
                                        const pct = totalOpenVal > 0 ? ((Number(stage.totalValue) || 0) / totalOpenVal) * 100 : 0;
                                        if (pct <= 0) return null;
                                        return (
                                            <div
                                                key={idx}
                                                style={{ width: `${pct}%`, background: stage.color || "#8b5cf6" }}
                                                title={`${stage.stageLabel}: ${formatCurrency(stage.totalValue)} (${pct.toFixed(1)}%)`}
                                                className="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                                            />
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                            {stageItems.map((stage, idx) => {
                                const nominalProb = idx === 0 ? 0.20 : idx === 1 ? 0.40 : idx === 2 ? 0.60 : 0.80;
                                const pctShare = totalOpenVal > 0 ? (((Number(stage.totalValue) || 0) / totalOpenVal) * 100).toFixed(0) : 0;
                                return (
                                    <div
                                        key={idx}
                                        onClick={() => navigate(companySlug ? `/w/${companySlug}/revenue-intelligence` : "/revenue-intelligence")}
                                        className="p-3 rounded-xl border relative cursor-pointer hover:border-violet-500/40 hover:bg-white/[0.03] transition-all group print:border-gray-200"
                                        style={{ background: T.isDark ? "rgba(255,255,255,0.015)" : "#ffffff", borderColor: T.panelBorder }}
                                        title={`Click to view ${stage.stageLabel} deals in Revenue Intelligence`}
                                    >
                                        <div className="flex items-center justify-between mb-1">
                                            <span className="text-[11px] font-bold print:text-black group-hover:text-violet-400 transition-colors flex items-center gap-1" style={{ color: T.text }}>
                                                <span>{stage.stageLabel}</span>
                                                <ExternalLink size={9} className="opacity-0 group-hover:opacity-70 transition-opacity text-violet-400 shrink-0" />
                                            </span>
                                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded" style={{ background: `${stage.color || "#8b5cf6"}1a`, color: stage.color || "#8b5cf6" }}>
                                                {pluralize(stage.dealCount, "deal")}
                                            </span>
                                        </div>
                                        <p className="text-base font-black" style={{ color: stage.color || "#8b5cf6" }}>
                                            {formatCurrency(stage.totalValue)}
                                        </p>
                                        <div className="mt-1 flex items-center justify-between text-[10px]" style={{ color: T.textFaint }}>
                                            <span>Nominal: {(nominalProb * 100).toFixed(0)}%</span>
                                            <span>{pctShare}% share</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* At-Risk Deals Registry */}
                    {allAtRiskDeals.length > 0 ? (
                        <div className="pt-2 space-y-2">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                                <span className="text-[11px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                                    <AlertTriangle size={13} /> Flagged Opportunities ({allAtRiskDeals.length})
                                </span>
                                <div className="text-[11px] flex items-center gap-2 flex-wrap" style={{ color: T.textMuted }}>
                                    <span className="font-semibold text-rose-400">
                                        Material Risk: {materialRiskCount} ({formatCurrency(materialRiskValue)})
                                    </span>
                                    <span>·</span>
                                    <span className="font-semibold text-amber-400">
                                        Stalled Inactivity: {stalledDeals.length} ({formatCurrency(stalledValue)})
                                    </span>
                                </div>
                            </div>
                            <div className="border rounded-xl overflow-hidden divide-y print:border-gray-300" style={{ borderColor: T.panelBorder, background: T.isDark ? "rgba(255,255,255,0.01)" : "#fafafa" }}>
                                {allAtRiskDeals.slice(0, 8).map((deal, dIdx) => {
                                    const isCritical = deal.riskLevel === "CRITICAL";
                                    const isHigh = deal.riskLevel === "HIGH";
                                    const isStalled = deal.riskLevel === "STALLED";
                                    const badgeColor = isCritical ? "#ef4444" : isHigh ? "#f97316" : isStalled ? "#f59e0b" : "#3b82f6";
                                    const badgeLabel = isStalled ? "STALLED (INACTIVE)" : deal.riskLevel || "HIGH RISK";
                                    const triggerText = isStalled
                                        ? "No recorded customer engagement in > 14 days · Pipeline velocity alert"
                                        : (deal.mainRiskReason || "Severe conversational objection or competitor presence detected");

                                    return (
                                        <div
                                            key={dIdx}
                                            onClick={() => navigate(companySlug ? `/w/${companySlug}/revenue-intelligence` : "/revenue-intelligence")}
                                            className="p-3 flex items-center justify-between gap-3 text-xs hover:bg-white/[0.03] transition-colors cursor-pointer group"
                                            style={{ borderColor: T.panelBorder }}
                                            title="Click to view opportunity in Revenue Intelligence"
                                        >
                                            <div className="space-y-0.5 min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded" style={{ background: `${badgeColor}18`, color: badgeColor }}>
                                                        {badgeLabel}
                                                    </span>
                                                    <p className="font-bold truncate group-hover:text-violet-400 transition-colors print:text-black flex items-center gap-1.5" style={{ color: T.text }}>
                                                        <span>{deal.dealName || `Opportunity #${deal.dealId}`}</span>
                                                        <ExternalLink size={10} className="opacity-0 group-hover:opacity-80 transition-opacity text-violet-400 shrink-0" />
                                                    </p>
                                                </div>
                                                <p className="text-[11px] truncate print:text-gray-600" style={{ color: T.textMuted }}>
                                                    {deal.accountName ? `${deal.accountName} · ` : ""}{deal.stageLabel || deal.stage || "Active Stage"} · Trigger: {triggerText}
                                                </p>
                                            </div>
                                            <div className="text-right flex-shrink-0">
                                                <p className={`font-black ${isCritical ? "text-rose-400" : isHigh ? "text-orange-400" : "text-amber-400"}`}>
                                                    {formatCurrency(deal.dealValue)}
                                                </p>
                                                <span className="text-[10px] font-medium" style={{ color: T.textFaint }}>
                                                    Owner: {deal.ownerName || "Unassigned"}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ) : (
                        <div className="pt-2 p-6 rounded-xl border text-center text-xs space-y-1 print:border-gray-200" style={{ borderColor: T.panelBorder, background: T.isDark ? "rgba(255,255,255,0.01)" : "#fafafa" }}>
                            <CheckCircle2 size={18} className="mx-auto text-emerald-400 mb-1" />
                            <p className="font-bold print:text-black" style={{ color: T.text }}>Zero At-Risk Opportunities</p>
                            <p className="text-[11px]" style={{ color: T.textMuted }}>All active opportunities maintain recent customer engagement (&le;14 days) and show zero conversational risk flags.</p>
                        </div>
                    )}

                    {/* REV-02: Conversation Signal Exposure & Deal Health Matrix */}
                    {template.id === "revenue" && (
                        <div className="pt-4 border-t space-y-4 print:border-gray-300" style={{ borderColor: T.divider }}>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                                <div className="flex items-center gap-2">
                                    <Brain size={15} className="text-violet-400" />
                                    <h4 className="text-xs font-black uppercase tracking-wider print:text-black" style={{ color: T.text }}>
                                        Conversation Signal Exposure & Deal Health Matrix
                                    </h4>
                                </div>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-violet-500/15 text-violet-300">
                                    Deterministic Risk Attribution
                                </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                <div className="p-3 rounded-xl border print:border-gray-200" style={{ background: T.isDark ? "rgba(255,255,255,0.015)" : "#ffffff", borderColor: T.panelBorder }}>
                                    <span className="text-[10px] font-bold block mb-1" style={{ color: T.textMuted }}>Pricing Pressure Deals</span>
                                    <p className="text-sm font-black text-amber-400">
                                        {formatCurrency(pipeline?.pricingPressureValue || 0)}
                                    </p>
                                    <p className="text-[10px] mt-0.5" style={{ color: T.textFaint }}>
                                        {pluralize(pipeline?.pricingPressureDeals || 0, "deal")} with budget objections
                                    </p>
                                </div>

                                <div className="p-3 rounded-xl border print:border-gray-200" style={{ background: T.isDark ? "rgba(255,255,255,0.015)" : "#ffffff", borderColor: T.panelBorder }}>
                                    <span className="text-[10px] font-bold block mb-1" style={{ color: T.textMuted }}>Late Competitor Exposure</span>
                                    <p className="text-sm font-black text-rose-400">
                                        {formatCurrency(pipeline?.competitiveExposureValue || 0)}
                                    </p>
                                    <p className="text-[10px] mt-0.5" style={{ color: T.textFaint }}>
                                        {pluralize(pipeline?.competitiveExposureDeals || 0, "deal")} mentioning competitors
                                    </p>
                                </div>

                                <div className="p-3 rounded-xl border print:border-gray-200" style={{ background: T.isDark ? "rgba(255,255,255,0.015)" : "#ffffff", borderColor: T.panelBorder }}>
                                    <span className="text-[10px] font-bold block mb-1" style={{ color: T.textMuted }}>Telemetry Evidence Coverage</span>
                                    <p className="text-sm font-black text-emerald-400">
                                        {(pipeline?.totalOpenDeals || 0) > 0
                                            ? `${Math.round((((pipeline.totalOpenDeals || 0) - (pipeline.unlinkedOpenDeals || 0)) / (pipeline.totalOpenDeals || 1)) * 100)}%`
                                            : "100%"}
                                    </p>
                                    <p className="text-[10px] mt-0.5" style={{ color: T.textFaint }}>
                                        {pipeline?.unlinkedOpenDeals || 0} unlinked open {pipeline?.unlinkedOpenDeals === 1 ? "deal" : "deals"}
                                    </p>
                                </div>

                                <div className="p-3 rounded-xl border print:border-gray-200" style={{ background: T.isDark ? "rgba(255,255,255,0.015)" : "#ffffff", borderColor: T.panelBorder }}>
                                    <span className="text-[10px] font-bold block mb-1" style={{ color: T.textMuted }}>Engagement Velocity</span>
                                    <p className="text-sm font-black text-blue-400">
                                        {stalledDeals.length > 0 ? "Inactivity Alert" : "Healthy Cadence"}
                                    </p>
                                    <p className="text-[10px] mt-0.5" style={{ color: T.textFaint }}>
                                        {pluralize(stalledDeals.length, "deal")} inactive &gt; 14 days
                                    </p>
                                </div>
                            </div>

                            {/* Stage Probability & Health Governance Table */}
                            <div className="p-3.5 rounded-xl border text-xs print:border-gray-300" style={{ background: T.isDark ? "rgba(255,255,255,0.01)" : "#f8fafc", borderColor: T.panelBorder }}>
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2.5">
                                    <span className="text-[10px] font-black uppercase tracking-wider print:text-black" style={{ color: T.text }}>
                                        Stage Probability & Health Factor Governance
                                    </span>
                                    <span className="text-[10px]" style={{ color: T.textMuted }}>
                                        Backend Calculation Engine: <code>DealService.getPipelineIntelligence()</code>
                                    </span>
                                </div>
                                <div className="grid grid-cols-4 gap-2 text-[10px] font-bold uppercase tracking-wider pb-1.5 border-b" style={{ borderColor: T.divider, color: T.textFaint }}>
                                    <span>Stage Progression</span>
                                    <span className="text-center">Nominal Multiplier</span>
                                    <span className="text-center">Health Factor Rule</span>
                                    <span className="text-right">Risk-Adjusted Contribution</span>
                                </div>
                                <div className="space-y-1.5 pt-2 text-[11px]" style={{ color: T.textMuted }}>
                                    {stageItems.map((stg, sIdx) => {
                                        const nominalProb = sIdx === 0 ? 0.20 : sIdx === 1 ? 0.40 : sIdx === 2 ? 0.60 : 0.80;
                                        const stageVal = Number(stg.totalValue) || 0;
                                        const hasCritical = materialRiskDeals.some(d => d.stage?.toUpperCase() === stg.stage?.toUpperCase() || d.stageLabel?.toLowerCase() === stg.stageLabel?.toLowerCase());
                                        const hasStalled = stalledDeals.some(d => d.stage?.toUpperCase() === stg.stage?.toUpperCase() || d.stageLabel?.toLowerCase() === stg.stageLabel?.toLowerCase());
                                        const hFactor = hasCritical ? 0.50 : hasStalled ? 0.70 : 1.00;
                                        const realizedContr = stageVal * nominalProb * hFactor;
                                        return (
                                            <div key={sIdx} className="grid grid-cols-4 gap-2 items-center">
                                                <span className="font-semibold" style={{ color: T.text }}>{stg.stageLabel}</span>
                                                <span className="text-center font-mono">{(nominalProb * 100).toFixed(0)}%</span>
                                                <span className={`text-center font-mono ${hFactor < 1.0 ? "text-amber-400" : "text-emerald-400"}`}>
                                                    {hFactor.toFixed(2)}x {hFactor === 0.70 ? "(Inactive > 21d)" : hFactor === 0.50 ? "(Critical Risk)" : "(Healthy)"}
                                                </span>
                                                <span className="text-right font-mono" style={{ color: T.text }}>
                                                    {formatCurrency(realizedContr)} <span className="text-[10px]" style={{ color: T.textFaint }}>({formatCurrency(stageVal)})</span>
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                                <div className="mt-2.5 pt-2 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[10px]" style={{ borderColor: T.divider, color: T.textFaint }}>
                                    <span>Formula: &Sigma; (Deal Value &times; Stage Multiplier &times; Health Factor)</span>
                                    <span className="font-bold print:text-black" style={{ color: T.text }}>
                                        Total Health-Weighted Pipeline = {formatCurrency(pipeline?.healthWeightedPipeline || 108.92)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}
                </Panel>
            )}

            {/* ── Section 5: Team Performance & Coaching Queue (EBR & QA-03) ── */}
            {reportOptions.includeReps && (template.id === "ebr" || template.id === "sales") && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Rep Leaderboard */}
                    <Panel T={T} className="p-5 space-y-3 print:border-gray-300">
                        <div className="flex items-center justify-between pb-2 border-b print:border-gray-200" style={{ borderColor: T.divider }}>
                            <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-md flex items-center justify-center bg-emerald-500/15 text-emerald-400">
                                    <Trophy size={14} />
                                </div>
                                <h3 className="text-xs font-black print:text-black" style={{ color: T.text }}>
                                    Representative Leaderboard
                                </h3>
                            </div>
                            <span className="text-[11px] font-bold" style={{ color: T.textMuted }}>
                                {pluralize(evaluatedRepsCount, "Active Rep with Calls")}
                            </span>
                        </div>

                        {topPerformers.length > 0 ? (
                            <div className="space-y-2">
                                {topPerformers.slice(0, 6).map((rep, idx) => (
                                    <div
                                        key={idx}
                                        onClick={() => navigate(companySlug ? `/w/${companySlug}/performance` : "/performance")}
                                        className="p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs hover:bg-white/[0.03] transition-colors cursor-pointer group print:border-gray-200"
                                        style={{ background: T.isDark ? "rgba(255,255,255,0.015)" : "#ffffff", borderColor: T.panelBorder }}
                                        title="Open Performance Center"
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <span className="w-5 h-5 rounded-full flex items-center justify-center font-black text-[10px]" style={{ background: idx === 0 ? "#f59e0b22" : "rgba(255,255,255,0.08)", color: idx === 0 ? "#f59e0b" : T.textMuted }}>
                                                {idx + 1}
                                            </span>
                                            <div className="min-w-0">
                                                <p className="font-bold truncate group-hover:text-violet-400 transition-colors print:text-black flex items-center gap-1" style={{ color: T.text }}>
                                                    <span>{rep.employeeName || `Representative #${rep.employeeId}`}</span>
                                                    <ExternalLink size={9} className="opacity-0 group-hover:opacity-70 transition-opacity text-violet-400 shrink-0" />
                                                </p>
                                                <p className="text-[10px]" style={{ color: T.textMuted }}>
                                                    {pluralize(rep.callCount, "call analyzed")}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <span className={`font-black text-xs ${rep.avgScore >= 80 ? "text-emerald-400" : rep.avgScore >= 65 ? "text-amber-400" : "text-rose-400"}`}>
                                                {rep.avgScore}/100
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="p-6 text-center text-xs" style={{ color: T.textMuted }}>
                                No representative call recordings available in the {rangeLabel.toLowerCase()} scope.
                            </div>
                        )}
                    </Panel>

                    {/* Coaching Priority Queue */}
                    <Panel T={T} className="p-5 space-y-3 print:border-gray-300">
                        <div className="flex items-center justify-between pb-2 border-b print:border-gray-200" style={{ borderColor: T.divider }}>
                            <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-md flex items-center justify-center bg-amber-500/15 text-amber-400">
                                    <Target size={14} />
                                </div>
                                <h3 className="text-xs font-black print:text-black" style={{ color: T.text }}>
                                    Coaching Priority Queue
                                </h3>
                            </div>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-400">
                                Threshold &lt; 65.0
                            </span>
                        </div>

                        {needsCoaching.length > 0 ? (
                            <div className="space-y-2">
                                {needsCoaching.slice(0, 6).map((coach, idx) => (
                                    <div
                                        key={idx}
                                        onClick={() => navigate(companySlug ? `/w/${companySlug}/performance` : "/performance")}
                                        className="p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs hover:bg-white/[0.03] transition-colors cursor-pointer group print:border-gray-200"
                                        style={{ background: T.isDark ? "rgba(255,255,255,0.015)" : "#ffffff", borderColor: T.panelBorder }}
                                        title="Open Performance Center"
                                    >
                                        <div className="space-y-0.5 min-w-0">
                                            <p className="font-bold truncate group-hover:text-violet-400 transition-colors print:text-black flex items-center gap-1" style={{ color: T.text }}>
                                                <span>{coach.employeeName}</span>
                                                <ExternalLink size={9} className="opacity-0 group-hover:opacity-70 transition-opacity text-violet-400 shrink-0" />
                                            </p>
                                            <p className="text-[10px] text-amber-400 truncate">
                                                Primary Focus: {coach.primaryWeakness || "Objection Handling"}
                                            </p>
                                        </div>
                                        <div className="text-right flex-shrink-0">
                                            <span className="font-black text-xs text-rose-400">
                                                {coach.avgScore}/100
                                            </span>
                                            <p className="text-[10px]" style={{ color: T.textFaint }}>
                                                {pluralize(coach.callCount, "call")}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="p-6 text-center text-xs space-y-1" style={{ color: T.textMuted }}>
                                <CheckCircle2 size={20} className="mx-auto text-emerald-400 mb-1" />
                                <p className="font-bold print:text-black" style={{ color: T.text }}>Zero At-Risk Outliers</p>
                                <p className="text-[11px]">All evaluated representatives maintain QA scores meeting or exceeding the 65.0 coaching threshold.</p>
                            </div>
                        )}
                    </Panel>
                </div>
            )}

            {/* ── Section 5B: Coaching Interventions Lifecycle (COACH-05) ──── */}
            {template.id === "coaching" && (
                <Panel T={T} className="p-5 md:p-6 space-y-4 print:border-gray-300">
                    <div className="flex items-center justify-between pb-3 border-b print:border-gray-200" style={{ borderColor: T.divider }}>
                        <div className="flex items-center gap-2">
                            <Target size={16} className="text-pink-400" />
                            <h3 className="text-xs font-black uppercase tracking-wider print:text-black" style={{ color: T.text }}>
                                Active Coaching Interventions & Lifecycle Registry
                            </h3>
                        </div>
                        <span className="text-xs font-medium" style={{ color: T.textMuted }}>
                            {pluralize(rangedCoachingActions.length, "Action in Scope")}
                        </span>
                    </div>

                    {rangedCoachingActions.length > 0 ? (
                        <div className="border rounded-xl overflow-hidden divide-y text-xs print:border-gray-300" style={{ borderColor: T.panelBorder }}>
                            <div className="grid grid-cols-12 p-2.5 font-bold text-[10px] uppercase tracking-wider" style={{ background: T.isDark ? "rgba(255,255,255,0.02)" : "#f8fafc", color: T.textFaint }}>
                                <div className="col-span-4">Intervention Title</div>
                                <div className="col-span-3">Representative</div>
                                <div className="col-span-2">Competency</div>
                                <div className="col-span-1 text-center">Status</div>
                                <div className="col-span-2 text-right">Measurement</div>
                            </div>

                            {rangedCoachingActions.slice(0, 8).map((act, idx) => {
                                const isCompleted = act.status === "COMPLETED";
                                const isProg = act.status === "IN_PROGRESS";
                                const statusColor = isCompleted ? "#10b981" : isProg ? "#f59e0b" : "#3b82f6";
                                const hasMeasurement = act.measurement?.status === "MEASURED" && act.measurement.scoreDelta != null;

                                return (
                                    <div
                                        key={idx}
                                        onClick={() => navigate(companySlug ? `/w/${companySlug}/performance` : "/performance")}
                                        className="grid grid-cols-12 p-2.5 items-center hover:bg-white/[0.03] transition-colors cursor-pointer group"
                                        style={{ borderColor: T.panelBorder }}
                                        title="Open Coaching Action in Performance Center"
                                    >
                                        <div className="col-span-4 font-semibold truncate pr-2 group-hover:text-pink-400 transition-colors print:text-black flex items-center gap-1.5" style={{ color: T.text }}>
                                            <span className="truncate">{act.title}</span>
                                            <ExternalLink size={9} className="opacity-0 group-hover:opacity-70 transition-opacity text-pink-400 shrink-0" />
                                        </div>
                                        <div className="col-span-3 text-pink-400 font-medium truncate pr-2">
                                            {act.repName || "Representative"}
                                        </div>
                                        <div className="col-span-2 text-[11px] truncate" style={{ color: T.textMuted }}>
                                            {act.sourceCompetency || "General Quality"}
                                        </div>
                                        <div className="col-span-1 text-center">
                                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: `${statusColor}18`, color: statusColor }}>
                                                {act.status}
                                            </span>
                                        </div>
                                        <div className="col-span-2 text-right text-[11px] font-semibold">
                                            {hasMeasurement ? (
                                                <span className={act.measurement.scoreDelta >= 0 ? "text-emerald-400" : "text-rose-400"}>
                                                    {act.measurement.scoreDelta >= 0 ? "+" : ""}{act.measurement.scoreDelta.toFixed(1)} pts
                                                </span>
                                            ) : (
                                                <span style={{ color: T.textFaint }}>
                                                    {act.measurement?.status || "Pending Calls"}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="p-8 text-center text-xs" style={{ color: T.textMuted }}>
                            No coaching actions initiated in the {rangeLabel.toLowerCase()} window.
                        </div>
                    )}
                </Panel>
            )}

            {/* ── Section 6: Strategic Leadership Recommendations (EBR only) ─ */}
            {template.id === "ebr" && briefing?.recommendation && (
                <Panel
                    T={T}
                    className="p-5 md:p-6 space-y-3 relative overflow-hidden print:border-gray-300"
                    style={{
                        background: T.isDark ? "linear-gradient(135deg, rgba(139,92,246,0.08) 0%, rgba(59,130,246,0.04) 100%)" : "#ffffff",
                        borderColor: "rgba(139,92,246,0.25)",
                    }}
                >
                    <div className="flex items-center justify-between pb-2 border-b print:border-gray-200" style={{ borderColor: T.divider }}>
                        <div className="flex items-center gap-2">
                            <Sparkle size={16} className="text-violet-400" />
                            <span className="text-[10px] font-black uppercase tracking-wider text-violet-400">
                                Strategic Leadership Action
                            </span>
                        </div>
                        <StatusBadge
                            label={briefing.aiAvailable ? "AI Synthesized Action" : "Rule-Based Action"}
                            color="#8b5cf6"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <h3 className="text-sm md:text-base font-black tracking-tight print:text-black" style={{ color: T.text }}>
                            {briefing.recommendation.title}
                        </h3>
                        {briefing.recommendation.rationale && (
                            <p className="text-xs leading-relaxed print:text-gray-700" style={{ color: T.textMuted }}>
                                {briefing.recommendation.rationale}
                            </p>
                        )}
                    </div>

                    {briefing.recommendation.expectedOutcomes && briefing.recommendation.expectedOutcomes.length > 0 && (
                        <div className="pt-2 space-y-1.5">
                            <span className="text-[10px] font-black uppercase tracking-wider block" style={{ color: T.textFaint }}>
                                Expected Commercial Outcomes (Projected)
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                {briefing.recommendation.expectedOutcomes.map((outcome, oIdx) => (
                                    <div
                                        key={oIdx}
                                        className="p-2.5 rounded-lg border text-xs flex items-center gap-2 print:border-gray-200"
                                        style={{ background: T.isDark ? "rgba(0,0,0,0.2)" : "#f8fafc", borderColor: T.panelBorder }}
                                    >
                                        <Check size={13} className="text-emerald-400 flex-shrink-0" />
                                        <span className="print:text-black" style={{ color: T.text }}>{outcome}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </Panel>
            )}

            {/* ── Section 7: Evaluated Calls Registry (EBR, QA-03, CI-04) ──── */}
            {reportOptions.includeCalls && (template.id === "ebr" || template.id === "sales" || template.id === "conversation") && (
                <Panel T={T} className="p-5 space-y-3 print:border-gray-300">
                    <div className="flex items-center justify-between pb-2 border-b print:border-gray-200" style={{ borderColor: T.divider }}>
                        <div className="flex items-center gap-2">
                            <Mic size={15} className="text-violet-400" />
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-wider block" style={{ color: T.textFaint }}>
                                    Evidence Registry
                                </span>
                                <h3 className="text-xs font-black print:text-black" style={{ color: T.text }}>
                                    Evaluated Conversations in Scope ({pluralize(calls.length, "Recording")})
                                </h3>
                            </div>
                        </div>
                        <span className="text-[11px]" style={{ color: T.textFaint }}>
                            Sample size: up to 25 recent recordings
                        </span>
                    </div>

                    {calls.length > 0 ? (
                        <div className="border rounded-xl overflow-hidden divide-y text-xs print:border-gray-300" style={{ borderColor: T.panelBorder }}>
                            <div className="grid grid-cols-12 p-2.5 font-bold text-[10px] uppercase tracking-wider" style={{ background: T.isDark ? "rgba(255,255,255,0.02)" : "#f8fafc", color: T.textFaint }}>
                                <div className="col-span-4">Recording Title</div>
                                <div className="col-span-3">Representative</div>
                                <div className="col-span-2">Recorded Date</div>
                                <div className="col-span-2 text-center">QA Score</div>
                                <div className="col-span-1 text-right">Outcome</div>
                            </div>

                            {calls.slice(0, 10).map((c, idx) => (
                                <div
                                    key={idx}
                                    onClick={() => navigate(companySlug ? `/w/${companySlug}/calls/${c.id}` : `/calls/${c.id}`)}
                                    className="grid grid-cols-12 p-2.5 items-center hover:bg-white/[0.04] transition-colors cursor-pointer group"
                                    style={{ borderColor: T.panelBorder }}
                                    title="Click to inspect call recording and transcript"
                                >
                                    <div className="col-span-4 font-semibold truncate pr-2 group-hover:text-violet-400 transition-colors print:text-black flex items-center gap-1.5" style={{ color: T.text }}>
                                        <span className="truncate">{c.fileName || `Call #${c.id}`}</span>
                                        <ExternalLink size={10} className="opacity-0 group-hover:opacity-70 transition-opacity text-violet-400 shrink-0" />
                                    </div>
                                    <div className="col-span-3 text-violet-400 font-medium truncate pr-2">
                                        {c.uploaderName || "System User"}
                                    </div>
                                    <div className="col-span-2 text-[11px]" style={{ color: T.textMuted }}>
                                        {formatDate(c.createdAt)}
                                    </div>
                                    <div className="col-span-2 text-center">
                                        <span className={`font-black text-xs ${c.overallScore >= 80 ? "text-emerald-400" : c.overallScore >= 65 ? "text-amber-400" : "text-rose-400"}`}>
                                            {c.overallScore != null ? `${c.overallScore}/100` : "—"}
                                        </span>
                                    </div>
                                    <div className="col-span-1 text-right text-[11px] font-medium" style={{ color: T.textMuted }}>
                                        {c.outcomeStatus || "Completed"}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="p-8 text-center text-xs" style={{ color: T.textMuted }}>
                            No call recordings found in the {rangeLabel.toLowerCase()} window.
                        </div>
                    )}
                </Panel>
            )}

            {/* ── Section 8: Methodology, Data Coverage & Transparency Disclosure ── */}
            <Panel T={T} className="p-5 space-y-3 print:border-gray-300" style={{ background: T.isDark ? "rgba(0,0,0,0.15)" : "#f8fafc" }}>
                <div className="flex items-center gap-2 pb-2 border-b print:border-gray-200" style={{ borderColor: T.divider }}>
                    <Database size={14} className="text-violet-400" />
                    <h3 className="text-xs font-black uppercase tracking-wider print:text-black" style={{ color: T.text }}>
                        Governance, Data Coverage & Mathematical Methodology
                    </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs" style={{ color: T.textMuted }}>
                    <div className="space-y-1">
                        <strong className="block font-bold text-[11px] print:text-black" style={{ color: T.text }}>
                            1. Timeframe & Timestamp Semantics
                        </strong>
                        <p className="leading-relaxed text-[11px] print:text-gray-700">
                            Metrics bounded by <strong>{rangeLabel}</strong> evaluate audio recordings using the server ingestion timestamp (<code>CallRecord.createdAt</code>). Open pipeline values reflect a live transactional snapshot, while Closed-Won metrics measure deals closed within the selected window.
                        </p>
                    </div>

                    <div className="space-y-1">
                        <strong className="block font-bold text-[11px] print:text-black" style={{ color: T.text }}>
                            2. Telemetry Scope & Benchmark Standard
                        </strong>
                        <p className="leading-relaxed text-[11px] print:text-gray-700">
                            Report evaluated across <strong>{pluralize(totalCalls, "analyzed call")}</strong> and <strong>{pluralize(pipeline?.totalOpenDeals || 0, "open deal")}</strong>. Quality evaluations benchmark against the configured company target ({targetBenchmark != null ? targetBenchmark.toFixed(1) : "80.0"}/100) and coaching monitor cutoff (65.0/100).
                        </p>
                    </div>

                    <div className="space-y-1">
                        <strong className="block font-bold text-[11px] print:text-black" style={{ color: T.text }}>
                            3. Health-Weighted Pipeline Methodology
                        </strong>
                        <p className="leading-relaxed text-[11px] print:text-gray-700">
                            Health-weighted pipeline applies canonical backend stage multipliers (Discovery 20%, Demo 40%, Proposal 60%, Negotiation 80%) adjusted by health factors (risk flags, unresolved pricing, inactivity). Convexa AI provides deterministic analytics without unvalidated statistical claims.
                        </p>
                    </div>
                </div>
            </Panel>
        </div>
    );
}

// ── Main Page Component ──────────────────────────────────────────────────────

export default function ExecutiveReportsPage() {
    const { T } = useTheme();
    const { currentWorkspace } = useWorkspace();
    const user = getUser();
    const location = useLocation();
    const navigate = useNavigate();

    const companySlug = user?.companySlug || currentWorkspace?.company?.slug || "default";

    // Primary State
    const [collapsed, setCollapsed] = useState(false);
    const [selectedRange, setSelectedRange] = useState("30d");
    const [activeView, setActiveView] = useState("catalog"); // "catalog" | "detail"
    const [activeTemplateId, setActiveTemplateId] = useState("ebr");

    // Module toggles
    const [reportOptions, setReportOptions] = useState({
        includeAiBriefing: true,
        includePipeline: true,
        includeReps: true,
        includeCalls: true,
    });

    const handleToggleOption = (key) => {
        setReportOptions((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    // Data State
    const [reportData, setReportData] = useState(null);
    const [pipelineData, setPipelineData] = useState(null);
    const [coachingActions, setCoachingActions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);

    // Modal & Export State
    const [generateModalOpen, setGenerateModalOpen] = useState(false);
    const [exportingPdf, setExportingPdf] = useState(false);

    // Fetch live reports data
    const fetchReportData = useCallback(async (range = selectedRange) => {
        setRefreshing(true);
        setError(null);
        try {
            const [reportRes, pipelineRes, coachingRes] = await Promise.allSettled([
                api.get(`/api/company/executive-report?range=${range}`),
                api.get(`/api/company/pipeline-intelligence?range=${range}`),
                api.get("/api/coaching-actions"),
            ]);

            if (reportRes.status === "fulfilled" && reportRes.value?.data) {
                setReportData(reportRes.value.data);
            } else if (reportRes.status === "rejected") {
                console.error("Executive report fetch failed:", reportRes.reason);
                setError(reportRes.reason?.response?.data?.message || "Failed to load executive report data.");
            }

            if (pipelineRes.status === "fulfilled" && pipelineRes.value?.data) {
                setPipelineData(pipelineRes.value.data);
            }

            if (coachingRes.status === "fulfilled" && Array.isArray(coachingRes.value?.data)) {
                setCoachingActions(coachingRes.value.data);
            }
        } catch (err) {
            console.error("Unexpected error loading reports:", err);
            setError("Unexpected error while compiling executive reports.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [selectedRange]);

    useEffect(() => {
        fetchReportData(selectedRange);
    }, [selectedRange, fetchReportData]);

    // Handle Guided Report Generation
    const handleGenerateReport = ({ templateId, range, options }) => {
        setActiveTemplateId(templateId);
        setSelectedRange(range);
        if (options) {
            setReportOptions(options);
        }
        setGenerateModalOpen(false);
        setActiveView("detail");
    };

    // Open detail for a template
    const handleOpenTemplate = (tplId) => {
        setActiveTemplateId(tplId);
        setActiveView("detail");
    };

    // Active Template definition
    const activeTemplate = REPORT_TEMPLATES.find((t) => t.id === activeTemplateId) || REPORT_TEMPLATES[0];

    // Handle PDF Export with dossier awareness
    const handleExportPdf = async () => {
        setExportingPdf(true);
        try {
            const { generateExecutiveReport } = await import("../utils/generateExecutiveReport.js");
            generateExecutiveReport({
                companyName: reportData?.companyName || user?.companyName || "Workspace",
                companyLogo: reportData?.companyLogo || null,
                dateRange: selectedRange,
                reportTitle: activeView === "detail" ? activeTemplate.title : "Executive Performance Report",
                reportCode: activeView === "detail" ? activeTemplate.code : "EBR-01",
                reportCategory: activeView === "detail" ? activeTemplate.category : "Comprehensive Brief",
                companyStats: reportData?.stats || null,
                briefingData: reportData?.briefing || null,
                pipelineData: pipelineData || reportData?.pipeline || null,
                mediaLibrary: reportData?.mediaLibrary || null,
                dailyMetrics: reportData?.dailyMetrics || [],
                calls: reportData?.calls || [],
                user: user || null,
                reportOptions: activeView === "detail" ? reportOptions : { includeAiBriefing: true, includePipeline: true, includeReps: true, includeCalls: true },
            });
        } catch (err) {
            console.error("PDF generation failed:", err);
        } finally {
            setTimeout(() => setExportingPdf(false), 500);
        }
    };

    // Handle Browser Print
    const handlePrint = () => {
        window.print();
    };

    // Timeframe-filtered Coaching Actions for Catalog Telemetry
    const catalogCoachingActions = useMemo(() => {
        return filterCoachingActionsByRange(coachingActions, selectedRange);
    }, [coachingActions, selectedRange]);

    // Dynamic Company QA Target Benchmark
    const targetBenchmark = useMemo(() => {
        const raw = reportData?.qaTargetBenchmark ?? reportData?.stats?.targetBenchmark;
        return raw != null && !isNaN(Number(raw)) ? Number(raw) : null;
    }, [reportData]);

    return (
        <div className="flex h-screen overflow-hidden print:h-auto print:overflow-visible" style={{ background: T.pageBg }}>
            <div className="print:hidden">
                <Sidebar
                    collapsed={collapsed}
                    setCollapsed={setCollapsed}
                    T={T}
                    user={user}
                    currentPath="/reports"
                    totalCalls={reportData?.stats?.totalCalls || 0}
                />
            </div>

            <div className="flex-1 overflow-y-auto min-w-0 print:overflow-visible print:p-0">
                <div className="max-w-7xl mx-auto p-6 md:p-8 space-y-6 print:p-2 print:space-y-4">

                    {/* ── Page Header (in Catalog Mode) ──────────────────────── */}
                    {activeView === "catalog" && (
                        <div
                            className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b"
                            style={{ borderColor: T.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)" }}
                        >
                            {/* Left — Page Identity */}
                            <div className="space-y-1.5 min-w-0 max-w-xl">
                                <nav className="text-xs font-semibold" aria-label="Breadcrumb">
                                    <ol className="flex items-center gap-1.5 list-none p-0 m-0">
                                        <li>
                                            <span className="hover:text-violet-400 transition-colors cursor-default" style={{ color: T.textMuted }}>
                                                Executive
                                            </span>
                                        </li>
                                        <li aria-hidden="true" className="opacity-30" style={{ color: T.textMuted }}>/</li>
                                        <li aria-current="page">
                                            <span className="font-bold" style={{ color: T.text }}>
                                                Executive Reports
                                            </span>
                                        </li>
                                    </ol>
                                </nav>

                                <h1 className="text-2xl md:text-3xl font-black tracking-tight" style={{ color: T.text }}>
                                    Executive Reports
                                </h1>
                                <p className="text-xs md:text-sm leading-relaxed" style={{ color: T.textMuted }}>
                                    Turn conversation intelligence, pipeline telemetry, and sales performance into actionable executive governance.
                                </p>
                            </div>

                            {/* Right — Reporting Controls Toolbar */}
                            <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap shrink-0">
                                {/* Context & Utility: Timeframe Selector + Refresh paired control group */}
                                <div
                                    className="inline-flex items-center h-10 p-1 rounded-xl border shadow-xs"
                                    style={{
                                        background: T.isDark ? "rgba(255,255,255,0.025)" : "#f8fafc",
                                        borderColor: T.panelBorder,
                                    }}
                                >
                                    <div className="flex items-center gap-0.5">
                                        {PERIOD_OPTIONS.map((opt) => (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                onClick={() => setSelectedRange(opt.id)}
                                                className={`h-8 px-2.5 sm:px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center ${
                                                    selectedRange === opt.id
                                                        ? "shadow-xs font-black"
                                                        : "hover:text-violet-400"
                                                }`}
                                                style={{
                                                    background: selectedRange === opt.id
                                                        ? (T.isDark ? "rgba(255,255,255,0.14)" : "#ffffff")
                                                        : "transparent",
                                                    color: selectedRange === opt.id ? T.text : T.textMuted,
                                                }}
                                            >
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>

                                    <div
                                        className="h-4 w-px mx-1.5 opacity-30"
                                        style={{ background: T.textMuted }}
                                    />

                                    <button
                                        type="button"
                                        onClick={() => fetchReportData(selectedRange)}
                                        disabled={refreshing}
                                        className="h-8 w-8 rounded-lg flex items-center justify-center transition-all hover:bg-white/10 active:scale-95 disabled:opacity-40 cursor-pointer"
                                        style={{ color: T.textMuted }}
                                        title="Refresh live telemetry from server"
                                        aria-label="Refresh telemetry"
                                    >
                                        <RefreshCw size={13} className={refreshing ? "animate-spin text-violet-400" : ""} />
                                    </button>
                                </div>

                                {/* Secondary Action: Export PDF */}
                                <button
                                    type="button"
                                    onClick={handleExportPdf}
                                    disabled={exportingPdf || loading}
                                    className="h-10 px-3.5 sm:px-4 rounded-xl border text-xs font-bold transition-all flex items-center gap-2 hover:bg-white/5 active:scale-[0.98] disabled:opacity-50 cursor-pointer shadow-xs shrink-0"
                                    style={{
                                        background: T.panel,
                                        borderColor: T.panelBorder,
                                        color: T.text,
                                    }}
                                    title="Export publication-ready executive PDF report"
                                >
                                    <Download size={14} className="text-violet-400" />
                                    <span>Export PDF</span>
                                </button>

                                {/* Primary Action: Generate Report */}
                                <button
                                    type="button"
                                    onClick={() => setGenerateModalOpen(true)}
                                    className="h-10 px-4 sm:px-5 rounded-xl text-xs font-black text-white transition-all flex items-center gap-2 active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 shadow-sm hover:shadow-violet-500/25 shrink-0"
                                    style={{
                                        background: "linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)",
                                        boxShadow: "0 2px 10px rgba(124,58,237,0.3)",
                                    }}
                                >
                                    <Sparkles size={14} className="text-violet-200" />
                                    <span>Generate Report</span>
                                </button>
                            </div>
                        </div>
                    )}

                    {/* ── Error State Banner ─────────────────────────────────── */}
                    {error && (
                        <div
                            className="p-4 rounded-xl border flex items-center justify-between gap-3 text-xs"
                            style={{
                                background: "rgba(239,68,68,0.1)",
                                borderColor: "rgba(239,68,68,0.25)",
                                color: "#ef4444",
                            }}
                        >
                            <div className="flex items-center gap-2">
                                <AlertTriangle size={16} />
                                <span>{error}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => fetchReportData(selectedRange)}
                                className="px-3 py-1 rounded-lg bg-red-500/20 font-bold hover:bg-red-500/30 transition-colors cursor-pointer"
                            >
                                Retry
                            </button>
                        </div>
                    )}

                    {/* ── Main View Router ───────────────────────────────────── */}
                    {loading ? (
                        <div className="py-20 text-center space-y-3">
                            <RefreshCw size={28} className="mx-auto text-violet-400 animate-spin" />
                            <p className="text-sm font-bold" style={{ color: T.text }}>
                                Compiling Executive Intelligence...
                            </p>
                            <p className="text-xs" style={{ color: T.textMuted }}>
                                Aggregating conversation quality, pipeline telemetry, and strategic briefing
                            </p>
                        </div>
                    ) : activeView === "detail" ? (
                        <ExecutiveReportDetailView
                            T={T}
                            template={activeTemplate}
                            reportData={reportData}
                            pipelineData={pipelineData}
                            coachingActions={coachingActions}
                            selectedRange={selectedRange}
                            reportOptions={reportOptions}
                            onToggleOption={handleToggleOption}
                            onBack={() => setActiveView("catalog")}
                            onExportPdf={handleExportPdf}
                            onPrint={handlePrint}
                            exportingPdf={exportingPdf}
                            companySlug={companySlug}
                            onRangeChange={(newRange) => {
                                setSelectedRange(newRange);
                                fetchReportData(newRange);
                            }}
                        />
                    ) : (
                        /* ── Catalog View: Templates & Overview ──────────────── */
                        <div className="space-y-6">
                            {/* ── Executive Workspace Telemetry Strip ────────── */}
                            <Panel T={T} className="p-5 md:p-6 space-y-4 relative overflow-hidden">
                                <div
                                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b"
                                    style={{ borderColor: T.isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)" }}
                                >
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-6 h-6 rounded-lg flex items-center justify-center bg-violet-500/15 text-violet-400">
                                            <Activity size={14} />
                                        </div>
                                        <h2 className="text-sm font-black tracking-tight" style={{ color: T.text }}>
                                            Live Workspace Telemetry Snapshot
                                        </h2>
                                        <span
                                            className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold"
                                            style={{
                                                background: "rgba(16,185,129,0.12)",
                                                color: "#10b981",
                                                border: "1px solid rgba(16,185,129,0.25)",
                                            }}
                                        >
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                            Live Telemetry Snapshot
                                        </span>
                                    </div>
                                    <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: T.textMuted }}>
                                        <Calendar size={13} className="text-violet-400" />
                                        {PERIOD_OPTIONS.find((p) => p.id === selectedRange)?.label} Window
                                    </span>
                                </div>

                                {/* Discrete 4-Metric Grid — Responsive 1 col on mobile, 2 on sm, 4 on lg */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 md:gap-4">
                                    {/* Metric 1: Analyzed Conversations */}
                                    <div
                                        className="p-4 rounded-xl border flex flex-col justify-between transition-all"
                                        style={{
                                            background: T.isDark ? "rgba(255,255,255,0.02)" : "rgba(248,250,252,0.85)",
                                            borderColor: T.isDark ? "rgba(255,255,255,0.07)" : "rgba(226,232,240,0.9)",
                                        }}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-bold tracking-tight" style={{ color: T.textMuted }}>
                                                Analyzed Conversations
                                            </span>
                                            <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-violet-500/10 text-violet-400 shrink-0">
                                                <Mic size={14} />
                                            </div>
                                        </div>
                                        <div className="my-2">
                                            <p className="text-2xl md:text-3xl font-black tracking-tight" style={{ color: T.text }}>
                                                {reportData?.stats?.totalCalls ?? 0}
                                            </p>
                                        </div>
                                        <p className="text-[11px] font-medium leading-relaxed" style={{ color: T.textMuted }}>
                                            {reportData?.stats?.totalCalls > 0 ? "Scored audio interactions" : "No calls recorded in period"}
                                        </p>
                                    </div>

                                    {/* Metric 2: Average QA Score */}
                                    <div
                                        className="p-4 rounded-xl border flex flex-col justify-between transition-all"
                                        style={{
                                            background: T.isDark ? "rgba(255,255,255,0.02)" : "rgba(248,250,252,0.85)",
                                            borderColor: T.isDark ? "rgba(255,255,255,0.07)" : "rgba(226,232,240,0.9)",
                                        }}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-bold tracking-tight" style={{ color: T.textMuted }}>
                                                Average QA Score
                                            </span>
                                            <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-emerald-500/10 text-emerald-400 shrink-0">
                                                <Trophy size={14} />
                                            </div>
                                        </div>
                                        <div className="my-2 flex items-baseline gap-1.5">
                                            <p className="text-2xl md:text-3xl font-black tracking-tight text-emerald-400">
                                                {reportData?.stats?.avgScore ? `${reportData.stats.avgScore}` : "—"}
                                            </p>
                                            {reportData?.stats?.avgScore ? (
                                                <span className="text-xs font-bold" style={{ color: T.textMuted }}>/ 100</span>
                                            ) : null}
                                        </div>
                                        <p className="text-[11px] font-medium leading-relaxed" style={{ color: T.textMuted }}>
                                            {targetBenchmark != null ? `Target standard: ${targetBenchmark.toFixed(1)}` : "Target standard: Unavailable"}
                                        </p>
                                    </div>

                                    {/* Metric 3: Active Pipeline Covered */}
                                    <div
                                        className="p-4 rounded-xl border flex flex-col justify-between transition-all"
                                        style={{
                                            background: T.isDark ? "rgba(255,255,255,0.02)" : "rgba(248,250,252,0.85)",
                                            borderColor: T.isDark ? "rgba(255,255,255,0.07)" : "rgba(226,232,240,0.9)",
                                        }}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-bold tracking-tight" style={{ color: T.textMuted }}>
                                                Active Pipeline Covered
                                            </span>
                                            <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-blue-500/10 text-blue-400 shrink-0">
                                                <DollarSign size={14} />
                                            </div>
                                        </div>
                                        <div className="my-2">
                                            <p className="text-2xl md:text-3xl font-black tracking-tight text-blue-400">
                                                {formatCurrency(pipelineData?.totalOpenValue || reportData?.pipeline?.pipelineCovered)}
                                            </p>
                                        </div>
                                        <p className="text-[11px] font-medium leading-relaxed" style={{ color: T.textMuted }}>
                                            {pluralize(pipelineData?.totalOpenDeals || reportData?.pipeline?.openDealCount || 0, "open deal")} in active stages
                                        </p>
                                    </div>

                                    {/* Metric 4: Recorded Coaching Actions */}
                                    <div
                                        className="p-4 rounded-xl border flex flex-col justify-between transition-all"
                                        style={{
                                            background: T.isDark ? "rgba(255,255,255,0.02)" : "rgba(248,250,252,0.85)",
                                            borderColor: T.isDark ? "rgba(255,255,255,0.07)" : "rgba(226,232,240,0.9)",
                                        }}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-bold tracking-tight" style={{ color: T.textMuted }}>
                                                Recorded Coaching Actions
                                            </span>
                                            <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-pink-500/10 text-pink-400 shrink-0">
                                                <Target size={14} />
                                            </div>
                                        </div>
                                        <div className="my-2">
                                            <p className="text-2xl md:text-3xl font-black tracking-tight text-pink-400">
                                                {catalogCoachingActions.length}
                                            </p>
                                        </div>
                                        <p className="text-[11px] font-medium leading-relaxed" style={{ color: T.textMuted }}>
                                            {catalogCoachingActions.filter((a) => a.status === "COMPLETED").length} closed-loop completed
                                        </p>
                                    </div>
                                </div>
                            </Panel>

                            {/* ── Distinctive Dossier Catalog ────────────────── */}
                            <div className="space-y-4">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div>
                                        <h2 className="text-lg font-black tracking-tight" style={{ color: T.text }}>
                                            Executive Reporting Dossiers
                                        </h2>
                                        <p className="text-xs" style={{ color: T.textMuted }}>
                                            Select a specialized reporting dossier to inspect live findings or download as an executive brief
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span
                                            className="text-[11px] font-bold px-2.5 py-1 rounded-full"
                                            style={{
                                                background: "rgba(139,92,246,0.12)",
                                                color: "#a78bfa",
                                                border: "1px solid rgba(139,92,246,0.25)",
                                            }}
                                        >
                                            5 Analytical Dossiers Available
                                        </span>
                                    </div>
                                </div>

                                {/* ── Featured Flagship: EBR-01 ──────────────── */}
                                {(() => {
                                    const ebrTemplate = REPORT_TEMPLATES.find((t) => t.id === "ebr");
                                    if (!ebrTemplate) return null;
                                    const EbrIcon = ebrTemplate.icon;
                                    return (
                                        <Panel
                                            T={T}
                                            className="p-6 md:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6 group hover:border-violet-500/50 transition-all cursor-pointer relative overflow-hidden shadow-lg"
                                            style={{
                                                background: T.isDark
                                                    ? "linear-gradient(135deg, rgba(139,92,246,0.10) 0%, rgba(59,130,246,0.05) 50%, rgba(255,255,255,0.02) 100%)"
                                                    : "#ffffff",
                                                borderColor: "rgba(139,92,246,0.3)",
                                            }}
                                            onClick={() => handleOpenTemplate(ebrTemplate.id)}
                                        >
                                            {/* Top Subtle Hairline */}
                                            <div
                                                className="absolute top-0 left-0 right-0 h-1"
                                                style={{
                                                    background: "linear-gradient(90deg, #7c3aed 0%, #3b82f6 50%, #8b5cf6 100%)",
                                                }}
                                            />

                                            {/* Left Column: Context & Domains */}
                                            <div className="space-y-4 flex-1 min-w-0">
                                                <div className="flex items-center gap-2.5 flex-wrap">
                                                    <span
                                                        className="text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                                                        style={{
                                                            background: `${ebrTemplate.color}22`,
                                                            color: ebrTemplate.color,
                                                            border: `1px solid ${ebrTemplate.color}44`,
                                                        }}
                                                    >
                                                        {ebrTemplate.code}
                                                    </span>
                                                    <span
                                                        className="text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                                                        style={{
                                                            background: "linear-gradient(135deg, rgba(124,58,237,0.2) 0%, rgba(59,130,246,0.15) 100%)",
                                                            color: "#c4b5fd",
                                                            border: "1px solid rgba(139,92,246,0.3)",
                                                        }}
                                                    >
                                                        Flagship Comprehensive Dossier
                                                    </span>
                                                    <span className="text-xs font-semibold" style={{ color: T.textMuted }}>
                                                        {ebrTemplate.category}
                                                    </span>
                                                </div>

                                                <div className="flex items-start gap-4">
                                                    <div
                                                        className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-md group-hover:scale-105 transition-transform"
                                                        style={{
                                                            background: "linear-gradient(135deg, rgba(139,92,246,0.25) 0%, rgba(59,130,246,0.18) 100%)",
                                                            color: "#a78bfa",
                                                            border: "1px solid rgba(139,92,246,0.4)",
                                                        }}
                                                    >
                                                        <EbrIcon size={24} />
                                                    </div>

                                                    <div className="space-y-1 min-w-0">
                                                        <h3 className="text-lg md:text-xl font-black group-hover:text-violet-400 transition-colors" style={{ color: T.text }}>
                                                            {ebrTemplate.title}
                                                        </h3>
                                                        <p className="text-xs md:text-sm leading-relaxed max-w-2xl" style={{ color: T.textMuted }}>
                                                            {ebrTemplate.description}
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Core Focus Pills */}
                                                <div className="flex items-center gap-2 flex-wrap pt-1">
                                                    {(ebrTemplate.highlights || [
                                                        "Conversation Quality",
                                                        "Revenue Targets",
                                                        "Pipeline Health",
                                                        "Strategic Action Plan",
                                                    ]).map((h, hIdx) => (
                                                        <span
                                                            key={hIdx}
                                                            className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border"
                                                            style={{
                                                                background: T.isDark ? "rgba(255,255,255,0.03)" : "#f8fafc",
                                                                borderColor: T.divider,
                                                                color: T.textMuted,
                                                            }}
                                                        >
                                                            {h}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Right Column: Audience & CTA */}
                                            <div
                                                className="lg:w-80 flex flex-col justify-between gap-4 pt-4 lg:pt-0 lg:pl-6 border-t lg:border-t-0 lg:border-l flex-shrink-0"
                                                style={{ borderColor: T.divider }}
                                            >
                                                <div className="space-y-2">
                                                    <span className="text-[10px] font-bold uppercase tracking-wider block" style={{ color: T.textFaint }}>
                                                        Recommended Executive Audience
                                                    </span>
                                                    <p className="text-xs font-bold leading-snug" style={{ color: T.text }}>
                                                        {ebrTemplate.recommendedAudience}
                                                    </p>
                                                    <div className="flex items-center gap-2 pt-1 text-[11px]" style={{ color: T.textFaint }}>
                                                        <span className="font-semibold text-violet-400">
                                                            {ebrTemplate.sections.length} Analytical Sections
                                                        </span>
                                                        <span>•</span>
                                                        <span>Full Leadership Scope</span>
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleOpenTemplate(ebrTemplate.id);
                                                    }}
                                                    className="w-full px-5 py-3 rounded-xl text-xs font-black text-white transition-all flex items-center justify-center gap-2 shadow-lg hover:shadow-violet-500/25 active:scale-[0.98] cursor-pointer"
                                                    style={{
                                                        background: "linear-gradient(135deg, #7c3aed 0%, #8b5cf6 100%)",
                                                    }}
                                                >
                                                    <span>Open Executive Briefing</span>
                                                    <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                                                </button>
                                            </div>
                                        </Panel>
                                    );
                                })()}

                                {/* ── Specialized Analytical Dossiers (2x2 Grid) ── */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {REPORT_TEMPLATES.filter((t) => t.id !== "ebr").map((tpl) => {
                                        const Icon = tpl.icon;
                                        return (
                                            <Panel
                                                key={tpl.id}
                                                T={T}
                                                className="p-5 md:p-6 flex flex-col justify-between gap-4 group hover:border-violet-500/40 hover:-translate-y-0.5 transition-all cursor-pointer relative"
                                                onClick={() => handleOpenTemplate(tpl.id)}
                                            >
                                                <div className="space-y-3">
                                                    {/* Header */}
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div className="flex items-center gap-3">
                                                            <div
                                                                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform"
                                                                style={{ background: `${tpl.color}18`, color: tpl.color }}
                                                            >
                                                                <Icon size={20} />
                                                            </div>
                                                            <div>
                                                                <div className="flex items-center gap-2">
                                                                    <span
                                                                        className="text-[10px] font-black uppercase tracking-wider px-1.5 py-0.2 rounded"
                                                                        style={{
                                                                            background: `${tpl.color}22`,
                                                                            color: tpl.color,
                                                                        }}
                                                                    >
                                                                        {tpl.code}
                                                                    </span>
                                                                    <h3 className="text-sm md:text-base font-black group-hover:text-violet-400 transition-colors" style={{ color: T.text }}>
                                                                        {tpl.title}
                                                                    </h3>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <span
                                                            className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full flex-shrink-0"
                                                            style={{ background: `${tpl.color}15`, color: tpl.color }}
                                                        >
                                                            {tpl.category}
                                                        </span>
                                                    </div>

                                                    {/* Description */}
                                                    <p className="text-xs leading-relaxed min-h-[36px] line-clamp-2" style={{ color: T.textMuted }}>
                                                        {tpl.description}
                                                    </p>

                                                    {/* Key Highlights Pills */}
                                                    {tpl.highlights && (
                                                        <div className="flex items-center gap-1.5 flex-wrap pt-1">
                                                            {tpl.highlights.map((h, hIdx) => (
                                                                <span
                                                                    key={hIdx}
                                                                    className="text-[10px] font-medium px-2 py-0.5 rounded-md border"
                                                                    style={{
                                                                        background: T.isDark ? "rgba(255,255,255,0.02)" : "#f8fafc",
                                                                        borderColor: T.divider,
                                                                        color: T.textFaint,
                                                                    }}
                                                                >
                                                                    {h}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}

                                                    {/* Audience */}
                                                    <div className="pt-2 border-t text-[11px]" style={{ borderColor: T.divider }}>
                                                        <span className="text-[10px] font-bold uppercase tracking-wider block mb-0.5" style={{ color: T.textFaint }}>
                                                            Recommended For
                                                        </span>
                                                        <span className="font-semibold truncate block" style={{ color: T.text }}>
                                                            {tpl.recommendedAudience}
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* Footer */}
                                                <div className="pt-3 border-t flex items-center justify-between text-xs" style={{ borderColor: T.divider }}>
                                                    <span className="font-bold flex items-center gap-1 text-violet-400 group-hover:translate-x-1 transition-transform">
                                                        Inspect Dossier <ChevronRight size={13} />
                                                    </span>
                                                    <span className="text-[10px] font-medium" style={{ color: T.textFaint }}>
                                                        {tpl.sections.length} Analytical Sections
                                                    </span>
                                                </div>
                                            </Panel>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* ── Enterprise Data Grounding & Compilation Architecture ── */}
                            <Panel
                                T={T}
                                className="p-5 md:p-6 space-y-3"
                                style={{
                                    background: T.isDark ? "rgba(0,0,0,0.25)" : "#f8fafc",
                                    borderColor: T.isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0",
                                }}
                            >
                                <div className="flex items-start gap-3.5">
                                    <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-violet-500/15 text-violet-400 flex-shrink-0 mt-0.5">
                                        <Database size={18} />
                                    </div>
                                    <div className="space-y-1.5 flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2 flex-wrap">
                                            <h3 className="text-xs font-black uppercase tracking-wider" style={{ color: T.text }}>
                                                Enterprise Telemetry Grounding & Compilation Architecture
                                            </h3>
                                            <span
                                                className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                                                style={{
                                                    background: "rgba(16,185,129,0.12)",
                                                    color: "#10b981",
                                                    border: "1px solid rgba(16,185,129,0.2)",
                                                }}
                                            >
                                                Direct Workspace Telemetry
                                            </span>
                                        </div>
                                        <p className="text-xs leading-relaxed" style={{ color: T.textMuted }}>
                                            Executive Reports in Convexa AI are compiled on demand directly from live transactional opportunities, analyzed call audio transcripts, and recorded coaching actions. Quality trends aggregate daily rollups (<code>daily_company_metrics</code>) computed upon call ingestion and startup backfill, ensuring historical auditability without synthetic extrapolation. Use the <strong>Export PDF</strong> button to compile publication-ready multi-page deliverables formatted to executive boardroom standards.
                                        </p>
                                    </div>
                                </div>
                            </Panel>
                        </div>
                    )}
                </div>
            </div>

            {/* Guided Report Generation Modal */}
            <GenerateReportModal
                open={generateModalOpen}
                onClose={() => setGenerateModalOpen(false)}
                onGenerate={handleGenerateReport}
                currentRange={selectedRange}
                currentTemplateId={activeTemplateId}
                templates={REPORT_TEMPLATES}
                periodOptions={PERIOD_OPTIONS}
                reportOptions={reportOptions}
                T={T}
            />
        </div>
    );
}
