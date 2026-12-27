import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { Link, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import api, { getUser } from "../services/api.js";
import { logoutAndRedirect } from "../components/ProtectedRoute";
import MiniAudioPlayer from "../components/MiniAudioPlayer.jsx";
import { Sidebar } from "../components/Sidebar.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import ConversationEvidenceDrawer from "../components/ConversationEvidenceDrawer.jsx";
import CreateCoachingActionModal from "../components/CreateCoachingActionModal.jsx";
import LinkDealModal from "../components/LinkDealModal.jsx";
import { NotificationPopover } from "../components/NotificationPopover.jsx";
import {
    Search, ArrowUpDown, X, ChevronDown, ChevronLeft, ChevronRight, Clock3,
    Flame, ShieldCheck, ShieldAlert, ListChecks, Share2, Trash2,
    ArrowUpRight, AlertTriangle, CheckCircle, Sparkles, FileAudio,
    Gauge, Briefcase, User as UserIcon, Check, Copy, ExternalLink,
    Filter, RefreshCw, MessageSquare, Folder, LogOut, MoreHorizontal,
    Plus, Link2, DollarSign, Target, Play, Pause, Layers
} from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────────
// CONFIG & FORMATTERS
// ─────────────────────────────────────────────────────────────────────────────

function formatCurrency(val) {
    if (val == null || isNaN(val)) return null;
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(val);
}

function timeAgo(dateStr) {
    if (!dateStr) return "";
    const diffMs = Date.now() - new Date(dateStr).getTime();
    const mins = Math.round(diffMs / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.round(hrs / 24);
    if (days < 30) return `${days}d ago`;
    return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/**
 * Deterministic Clean Filename / Conversation Title Formatter
 */
function formatDisplayTitle(call) {
    if (call.customerName && call.customerName.trim()) {
        return call.customerName.trim();
    }
    const raw = call.fileName || "";
    let cleaned = raw.replace(/\.(mp3|wav|m4a|ogg|aac|flac|webm)$/i, "");
    cleaned = cleaned.replace(/^(recording|call|audio|sample)[_-]/i, "");
    cleaned = cleaned.replace(/[_-]\d{10,13}/g, "");
    cleaned = cleaned.replace(/[_-]+/g, " ").trim();
    if (cleaned) {
        cleaned = cleaned
            .split(" ")
            .filter(Boolean)
            .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join(" ");
        return cleaned;
    }
    return `Conversation #${call.id}`;
}

/**
 * Deterministic Risk Derivation
 */
function deriveRisk(call) {
    const score = call.overallScore;
    const flags = typeof call.riskFlags === "string" ? call.riskFlags.toLowerCase() : "";
    if ((score != null && score < 50) || flags.includes('"severity":"high"')) {
        return "high";
    }
    if ((score != null && score < 70) || flags.includes('"severity":"medium"')) {
        return "medium";
    }
    if (score != null || call.sentiment) return "low";
    return null;
}

const QA_OPTIONS = [
    { id: "ALL", label: "All QA Scores" },
    { id: "LOW_QA", label: "< 70 Below Target" },
    { id: "TARGET", label: "≥ 80 Target" },
    { id: "SATISFACTORY", label: "70–79 Satisfactory" },
    { id: "COACHING", label: "50–69 Needs Coaching" },
    { id: "CRITICAL", label: "< 50 Critical Deficit" },
];

// ─────────────────────────────────────────────────────────────────────────────
// PRESENTATIONAL FEEDBACK COMPONENTS
// ─────────────────────────────────────────────────────────────────────────────

function Skeleton({ className = "", T }) {
    const base = T?.panelHover ?? "rgba(255,255,255,0.08)";
    return (
        <div className={`rounded-xl ${className}`}
            style={{ background: `linear-gradient(90deg, transparent 25%, ${base} 50%, transparent 75%)`, backgroundSize: "200% 100%", animation: "shimmer 1.5s infinite" }} />
    );
}

function Toast({ message, type = "success", onDismiss }) {
    useEffect(() => {
        const t = setTimeout(onDismiss, 3200);
        return () => clearTimeout(t);
    }, [onDismiss]);
    const isSuccess = type === "success";
    return (
        <div className="fixed bottom-6 right-6 left-6 sm:left-auto z-[100] flex items-center gap-3 px-5 py-4 rounded-2xl border backdrop-blur-xl shadow-2xl"
            style={{
                background: isSuccess ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)",
                borderColor: isSuccess ? "rgba(16,185,129,0.4)" : "rgba(239,68,68,0.4)",
                animation: "slideUp 0.35s cubic-bezier(0.34,1.56,0.64,1)",
                boxShadow: isSuccess ? "0 8px 32px rgba(16,185,129,0.2)" : "0 8px 32px rgba(239,68,68,0.2)",
            }}>
            {isSuccess ? <CheckCircle size={18} className="text-emerald-400 flex-shrink-0" /> : <AlertTriangle size={18} className="text-red-400 flex-shrink-0" />}
            <span className="text-sm font-semibold" style={{ color: isSuccess ? "#6ee7b7" : "#fca5a5" }}>{message}</span>
            <button onClick={onDismiss} className="ml-2 opacity-50 hover:opacity-100 transition-opacity cursor-pointer">
                <X size={14} className="text-white" />
            </button>
        </div>
    );
}

function DeleteModal({ callName, onConfirm, onCancel, T }) {
    return (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(12px)" }}>
            <div className="w-full max-w-sm rounded-3xl p-6 sm:p-8" style={{ background: T.headerBg, border: `1px solid ${T.panelBorder}`, backdropFilter: "blur(24px)" }}>
                <div className="flex flex-col items-center text-center gap-4">
                    <div className="w-16 h-16 rounded-full flex items-center justify-center" style={{ background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.25)" }}>
                        <Trash2 size={26} className="text-red-400" />
                    </div>
                    <div>
                        <p className="font-black text-lg" style={{ color: T.text }}>Delete this conversation?</p>
                        <p className="text-sm mt-1.5 max-w-xs" style={{ color: T.textMuted }}>
                            "<span style={{ color: T.text }}>{callName}</span>" will be permanently deleted and cannot be recovered.
                        </p>
                    </div>
                    <div className="flex gap-3 w-full mt-2">
                        <button onClick={onCancel} className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer"
                            style={{ background: T.inputBg, border: `1px solid ${T.panelBorder}`, color: T.textMuted }}>
                            Cancel
                        </button>
                        <button onClick={onConfirm} className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-bold transition-all hover:shadow-lg hover:shadow-red-500/25 active:scale-95 cursor-pointer">
                            Delete
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

function ScorePill({ score, T, breakdown, rowIndex }) {
    if (score == null) return <span className="text-xs" style={{ color: T.textFaint }}>—</span>;
    const color = score >= 75 ? "#10b981" : score >= 50 ? "#f59e0b" : "#ef4444";
    const bg = score >= 75 ? "rgba(16,185,129,0.08)" : score >= 50 ? "rgba(245,158,11,0.08)" : "rgba(239,68,68,0.08)";
    const border = score >= 75 ? "rgba(16,185,129,0.25)" : score >= 50 ? "rgba(245,158,11,0.25)" : "rgba(239,68,68,0.25)";

    const [isOpen, setIsOpen] = useState(false);
    const getScoreColor = (val) => {
        if (val == null) return "text-slate-500";
        if (val >= 75) return "text-emerald-400";
        if (val >= 50) return "text-amber-400";
        return "text-rose-400";
    };

    const isNearTop = rowIndex != null && rowIndex < 3;

    return (
        <div
            className="relative inline-block"
            onMouseEnter={() => setIsOpen(true)}
            onMouseLeave={() => setIsOpen(false)}
            onClick={(e) => { e.stopPropagation(); setIsOpen(prev => !prev); }}
        >
            <span
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-bold font-mono border transition-all cursor-pointer select-none hover:border-violet-500/50"
                style={{ color, background: bg, borderColor: border }}
                title="Hover or click to inspect QA competency scores"
            >
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />
                {score}
            </span>

            {isOpen && breakdown && (
                <div
                    className={`absolute z-[9999] w-52 rounded-xl p-3 border shadow-2xl backdrop-blur-xl transition-all ${
                        isNearTop ? "top-full mt-2 left-0" : "bottom-full mb-2 left-0"
                    }`}
                    style={{
                        background: "rgba(15, 23, 42, 0.98)",
                        borderColor: T.panelBorder,
                        boxShadow: "0 20px 40px -8px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.08)"
                    }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-slate-800">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">QA Diagnostic</span>
                        <span className="text-[10px] font-mono font-bold text-violet-400">{score}/100</span>
                    </div>
                    <div className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-slate-400 text-[11px]">Communication</span>
                            <span className={`font-semibold font-mono ${getScoreColor(breakdown.comm)}`}>{breakdown.comm != null ? `${breakdown.comm}` : "—"}</span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-slate-400 text-[11px]">Problem Res.</span>
                            <span className={`font-semibold font-mono ${getScoreColor(breakdown.res)}`}>{breakdown.res != null ? `${breakdown.res}` : "—"}</span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-slate-400 text-[11px]">Professionalism</span>
                            <span className={`font-semibold font-mono ${getScoreColor(breakdown.prof)}`}>{breakdown.prof != null ? `${breakdown.prof}` : "—"}</span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-slate-400 text-[11px]">Satisfaction</span>
                            <span className={`font-semibold font-mono ${getScoreColor(breakdown.sat)}`}>{breakdown.sat != null ? `${breakdown.sat}` : "—"}</span>
                        </div>
                    </div>
                    <div className="mt-2 pt-1.5 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-500">
                        <span>Target Benchmark:</span>
                        <span className="font-mono font-semibold text-slate-300">80</span>
                    </div>
                </div>
            )}
        </div>
    );
}

function EmptyState({ T, hasFilters, activeLens, search, onClear }) {
    let title = "No conversations found";
    let message = "Try adjusting your filters or search keywords.";

    if (hasFilters) {
        if (search) {
            title = `No matches for "${search}"`;
            message = "We couldn't find any conversations matching your search query across titles, summaries, deals, accounts, or reps.";
        } else if (activeLens === "high_intent") {
            title = "No high buying intent conversations";
            message = "No conversations currently have customer buying signals classified as High Intent.";
        } else if (activeLens === "deal_risk") {
            title = "No at-risk conversations detected";
            message = "No conversations currently exhibit high churn signals, critical competitor threats, or low QA thresholds.";
        } else if (activeLens === "follow_up") {
            title = "No pending follow-ups required";
            message = "All conversation action items and follow-up commitments are currently up to date.";
        } else if (activeLens === "low_qa") {
            title = "No low QA (<70) conversations";
            message = "Great news! All analyzed conversations meet or exceed the 70 QA score benchmark.";
        } else {
            title = "No conversations match your selected filters";
            message = "Try clearing specific filter facets to widen your conversation library query.";
        }
    } else {
        title = "No conversations analyzed yet";
        message = "Upload customer call recordings or connect your ingestion stream to begin automated AI transcription, QA grading, and revenue intelligence.";
    }

    return (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3.5"
                style={{ background: "rgba(139,92,246,0.08)", border: "1px solid rgba(139,92,246,0.2)" }}>
                <FileAudio size={22} className="text-violet-400" />
            </div>
            <p className="text-base font-bold mb-1" style={{ color: T.text }}>
                {title}
            </p>
            <p className="text-xs max-w-md mb-5 leading-relaxed" style={{ color: T.textMuted }}>
                {message}
            </p>
            {hasFilters && (
                <button
                    onClick={onClear}
                    className="px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer hover:bg-violet-600/10 hover:border-violet-500/50"
                    style={{ background: T.inputBg, borderColor: T.panelBorder, color: T.text }}
                >
                    Reset filters & return to All Conversations
                </button>
            )}
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// MULTI-SELECT & SINGLE-SELECT POPOVER CONTROLS
// ─────────────────────────────────────────────────────────────────────────────

function MultiSelectPopover({
    label,
    icon: Icon,
    selectedValues = [],
    options = [],
    onToggle,
    onClear,
    isOpen,
    onOpenChange,
    searchable = false,
    searchPlaceholder = "Search…",
    searchValue = "",
    onSearchChange,
    T,
}) {
    const ref = useRef(null);

    useEffect(() => {
        if (!isOpen) return;
        function handleOutsideClick(e) {
            if (ref.current && !ref.current.contains(e.target)) {
                onOpenChange(false);
            }
        }
        function handleKeyDown(e) {
            if (e.key === "Escape") onOpenChange(false);
        }
        document.addEventListener("mousedown", handleOutsideClick);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen, onOpenChange]);

    const activeCount = selectedValues.length;
    const isActive = activeCount > 0;

    let triggerDisplay = label;
    if (activeCount === 1) {
        const found = options.find(o => String(o.id) === String(selectedValues[0]));
        if (found) triggerDisplay = `${label}: ${found.label}`;
    } else if (activeCount > 1) {
        triggerDisplay = `${label} (${activeCount})`;
    }

    return (
        <div className="relative inline-block" ref={ref}>
            <button
                type="button"
                onClick={() => onOpenChange(!isOpen)}
                className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-semibold border transition-all cursor-pointer select-none ${
                    isActive
                        ? "border-violet-500/50 text-violet-300 bg-violet-500/10 shadow-sm"
                        : "hover:border-slate-700"
                }`}
                style={{
                    background: isActive ? "rgba(139,92,246,0.12)" : T.inputBg,
                    borderColor: isActive ? "rgba(139,92,246,0.4)" : T.panelBorder,
                    color: isActive ? "#c4b5fd" : T.textMuted
                }}
            >
                {Icon && <Icon size={12} className={isActive ? "text-violet-400" : "text-slate-400"} />}
                <span className="truncate max-w-[130px]">{triggerDisplay}</span>
                {activeCount > 1 && (
                    <span className="w-4 h-4 rounded-full bg-violet-600 text-white text-[10px] font-bold flex items-center justify-center -ml-0.5">
                        {activeCount}
                    </span>
                )}
                <ChevronDown size={11} className={`transition-transform duration-150 ${isOpen ? "rotate-180" : ""}`} />
            </button>

            {isOpen && (
                <div
                    className="absolute mt-1.5 right-0 z-50 rounded-xl border p-1.5 shadow-2xl backdrop-blur-xl min-w-[200px]"
                    style={{
                        background: "rgba(15, 23, 42, 0.98)",
                        borderColor: T.panelBorder,
                        boxShadow: "0 16px 40px rgba(0,0,0,0.5)"
                    }}
                >
                    {searchable && (
                        <div className="p-1 border-b border-slate-800 mb-1">
                            <div className="relative">
                                <Search size={11} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                                <input
                                    value={searchValue}
                                    onChange={e => onSearchChange(e.target.value)}
                                    placeholder={searchPlaceholder}
                                    autoFocus
                                    className="w-full pl-7 pr-2 py-1 text-xs rounded-md bg-slate-900 border border-slate-700/80 text-white placeholder-slate-500 outline-none"
                                />
                            </div>
                        </div>
                    )}

                    {isActive && (
                        <div className="px-2 py-1 flex items-center justify-between border-b border-slate-800/80 mb-1">
                            <span className="text-[10px] font-medium text-slate-400">{activeCount} selected</span>
                            <button
                                type="button"
                                onClick={onClear}
                                className="text-[10px] font-bold text-violet-400 hover:text-violet-300 cursor-pointer"
                            >
                                Clear all
                            </button>
                        </div>
                    )}

                    <div className="max-h-56 overflow-y-auto space-y-0.5 pr-0.5" style={{ scrollbarWidth: "thin" }}>
                        {options.map(opt => {
                            const isChecked = selectedValues.some(v => String(v) === String(opt.id));
                            return (
                                <div
                                    key={opt.id}
                                    onClick={() => onToggle(opt.id)}
                                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors text-left cursor-pointer ${
                                        isChecked
                                            ? "bg-violet-600/20 text-violet-300 font-semibold"
                                            : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                                    }`}
                                >
                                    <div className="flex items-center gap-2 truncate">
                                        <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center flex-shrink-0 transition-colors ${
                                            isChecked
                                                ? "bg-violet-600 border-violet-500 text-white"
                                                : "border-slate-600 bg-slate-900"
                                        }`}>
                                            {isChecked && <Check size={10} strokeWidth={3} />}
                                        </div>
                                        {opt.tone && <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: opt.tone }} />}
                                        <span className="truncate">{opt.label}</span>
                                    </div>
                                    {opt.count != null && (
                                        <span className="text-[10px] text-slate-500 font-mono flex-shrink-0">{opt.count}</span>
                                    )}
                                </div>
                            );
                        })}
                        {options.length === 0 && (
                            <div className="px-3 py-3 text-[11px] text-slate-500 text-center">No options available</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

function SingleSelectPopover({
    label,
    icon: Icon,
    value,
    options = [],
    onSelect,
    isOpen,
    onOpenChange,
    T,
}) {
    const ref = useRef(null);

    useEffect(() => {
        if (!isOpen) return;
        function handleOutsideClick(e) {
            if (ref.current && !ref.current.contains(e.target)) {
                onOpenChange(false);
            }
        }
        function handleKeyDown(e) {
            if (e.key === "Escape") onOpenChange(false);
        }
        document.addEventListener("mousedown", handleOutsideClick);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen, onOpenChange]);

    const activeOption = options.find(o => o.id === value);
    const isActive = value && value !== "ALL" && value !== "newest";

    return (
        <div className="relative inline-block" ref={ref}>
            <button
                type="button"
                onClick={() => onOpenChange(!isOpen)}
                className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-semibold border transition-all cursor-pointer select-none ${
                    isActive
                        ? "border-violet-500/50 text-violet-300 bg-violet-500/10 shadow-sm"
                        : "hover:border-slate-700"
                }`}
                style={{
                    background: isActive ? "rgba(139,92,246,0.12)" : T.inputBg,
                    borderColor: isActive ? "rgba(139,92,246,0.4)" : T.panelBorder,
                    color: isActive ? "#c4b5fd" : T.textMuted
                }}
            >
                {Icon && <Icon size={12} className={isActive ? "text-violet-400" : "text-slate-400"} />}
                <span className="truncate max-w-[120px]">{activeOption ? `${label}: ${activeOption.label}` : label}</span>
                <ChevronDown size={11} className={`transition-transform duration-150 ${isOpen ? "rotate-180" : ""}`} />
            </button>

            {isOpen && (
                <div
                    className="absolute mt-1.5 right-0 z-50 rounded-xl border p-1 shadow-2xl backdrop-blur-xl min-w-[160px]"
                    style={{
                        background: "rgba(15, 23, 42, 0.98)",
                        borderColor: T.panelBorder,
                        boxShadow: "0 16px 40px rgba(0,0,0,0.5)"
                    }}
                >
                    <div className="space-y-0.5">
                        {options.map(opt => {
                            const isSelected = opt.id === value;
                            return (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => {
                                        onSelect(opt.id);
                                        onOpenChange(false);
                                    }}
                                    className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors text-left cursor-pointer ${
                                        isSelected
                                            ? "bg-violet-600/20 text-violet-300 font-semibold"
                                            : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                                    }`}
                                >
                                    <span className="truncate">{opt.label}</span>
                                    {isSelected && <Check size={12} className="text-violet-400" />}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}

function DateRangePopover({
    dateScope,
    customFrom,
    customTo,
    onSelectPreset,
    onApplyCustom,
    onClear,
    isOpen,
    onOpenChange,
    T,
}) {
    const ref = useRef(null);
    const [fromVal, setFromVal] = useState(customFrom || "");
    const [toVal, setToVal] = useState(customTo || "");

    useEffect(() => {
        setFromVal(customFrom || "");
        setToVal(customTo || "");
    }, [customFrom, customTo, isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        function handleOutsideClick(e) {
            if (ref.current && !ref.current.contains(e.target)) onOpenChange(false);
        }
        function handleKeyDown(e) {
            if (e.key === "Escape") onOpenChange(false);
        }
        document.addEventListener("mousedown", handleOutsideClick);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen, onOpenChange]);

    const isActive = dateScope !== "ALL" || Boolean(customFrom || customTo);

    let displayLabel = "Recorded";
    if (customFrom || customTo) {
        if (customFrom && customTo) displayLabel = `${customFrom} → ${customTo}`;
        else if (customFrom) displayLabel = `From ${customFrom}`;
        else displayLabel = `Up to ${customTo}`;
    } else if (dateScope === "7D") {
        displayLabel = "Recorded: 7d";
    } else if (dateScope === "30D") {
        displayLabel = "Recorded: 30d";
    } else if (dateScope === "90D") {
        displayLabel = "Recorded: 90d";
    }

    const presets = [
        { id: "ALL", label: "All Time" },
        { id: "7D", label: "Last 7 Days" },
        { id: "30D", label: "Last 30 Days" },
        { id: "90D", label: "Last 90 Days" },
    ];

    return (
        <div className="relative inline-block" ref={ref}>
            <button
                type="button"
                onClick={() => onOpenChange(!isOpen)}
                className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-semibold border transition-all cursor-pointer select-none ${
                    isActive
                        ? "border-violet-500/50 text-violet-300 bg-violet-500/10 shadow-sm"
                        : "hover:border-slate-700"
                }`}
                style={{
                    background: isActive ? "rgba(139,92,246,0.12)" : T.inputBg,
                    borderColor: isActive ? "rgba(139,92,246,0.4)" : T.panelBorder,
                    color: isActive ? "#c4b5fd" : T.textMuted
                }}
            >
                <Clock3 size={12} className={isActive ? "text-violet-400" : "text-slate-400"} />
                <span className="truncate max-w-[140px]">{displayLabel}</span>
                <ChevronDown size={11} className={`transition-transform duration-150 ${isOpen ? "rotate-180" : ""}`} />
            </button>

            {isOpen && (
                <div
                    className="absolute mt-1.5 right-0 z-50 rounded-xl border p-2.5 shadow-2xl backdrop-blur-xl w-64"
                    style={{
                        background: "rgba(15, 23, 42, 0.98)",
                        borderColor: T.panelBorder,
                        boxShadow: "0 16px 40px rgba(0,0,0,0.5)"
                    }}
                >
                    <div className="space-y-1 mb-2.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 block">
                            Quick Presets
                        </span>
                        {presets.map(p => {
                            const isSelected = !customFrom && !customTo && dateScope === p.id;
                            return (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => {
                                        onSelectPreset(p.id);
                                        onOpenChange(false);
                                    }}
                                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left cursor-pointer transition-colors ${
                                        isSelected
                                            ? "bg-violet-600/20 text-violet-300 font-semibold"
                                            : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                                    }`}
                                >
                                    <span>{p.label}</span>
                                    {isSelected && <Check size={12} className="text-violet-400" />}
                                </button>
                            );
                        })}
                    </div>

                    <div className="pt-2 border-t border-slate-800 space-y-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 block">
                            Custom Date Range
                        </span>
                        <div className="space-y-1.5 px-0.5">
                            <div>
                                <label className="text-[10px] text-slate-400 block mb-0.5">From</label>
                                <input
                                    type="date"
                                    value={fromVal}
                                    onChange={e => setFromVal(e.target.value)}
                                    className="w-full px-2 py-1 text-xs rounded bg-slate-900 border border-slate-700 text-white outline-none focus:border-violet-500"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] text-slate-400 block mb-0.5">To</label>
                                <input
                                    type="date"
                                    value={toVal}
                                    onChange={e => setToVal(e.target.value)}
                                    className="w-full px-2 py-1 text-xs rounded bg-slate-900 border border-slate-700 text-white outline-none focus:border-violet-500"
                                />
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5 pt-1">
                            <button
                                type="button"
                                onClick={() => {
                                    onApplyCustom(fromVal, toVal);
                                    onOpenChange(false);
                                }}
                                disabled={!fromVal && !toVal}
                                className="flex-1 py-1 rounded text-xs font-bold bg-violet-600 hover:bg-violet-500 text-white transition-colors cursor-pointer disabled:opacity-40"
                            >
                                Apply Range
                            </button>
                            {isActive && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        onClear();
                                        setFromVal("");
                                        setToVal("");
                                        onOpenChange(false);
                                    }}
                                    className="py-1 px-2.5 rounded text-xs font-medium text-slate-400 hover:text-white border border-slate-700 hover:bg-slate-800 transition-colors cursor-pointer"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function SaveViewModal({ isOpen, onClose, onSave, T }) {
    const [name, setName] = useState("");

    if (!isOpen) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!name.trim()) return;
        onSave(name.trim());
        setName("");
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={onClose}>
            <div
                className="w-full max-w-md rounded-2xl p-6 border shadow-2xl animate-in fade-in zoom-in-95 duration-150"
                style={{ background: T.headerBg || "#0f172a", borderColor: T.panelBorder }}
                onClick={e => e.stopPropagation()}
            >
                <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: T.divider }}>
                    <div className="flex items-center gap-2">
                        <Sparkles size={16} className="text-violet-400" />
                        <h3 className="text-sm font-bold text-white">Save Current Working View</h3>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
                    >
                        <X size={15} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                    <div>
                        <label className="text-xs font-medium text-slate-300 block mb-1.5">
                            View Name
                        </label>
                        <input
                            type="text"
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder="e.g. High-Risk Enterprise Deals, Q3 Demos..."
                            autoFocus
                            className="w-full px-3 py-2 text-xs rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 outline-none focus:border-violet-500"
                        />
                        <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                            Saves your active search keywords, multi-facet selections, date range, and sort preferences for one-click access.
                        </p>
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-2 border-t" style={{ borderColor: T.divider }}>
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={!name.trim()}
                            className="px-4 py-1.5 rounded-xl text-xs font-bold bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white transition-all shadow-md cursor-pointer"
                        >
                            Save View
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN CONVERSATIONS WORKSPACE
// ─────────────────────────────────────────────────────────────────────────────

export default function HistoryPage() {
    const { T } = useTheme();
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const user = getUser();
    const companySlug = user?.companySlug || "default";

    // Navigation and UI state
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [playingId, setPlayingId] = useState(null);
    const [selectedCallId, setSelectedCallId] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [toast, setToast] = useState(null);
    const [employees, setEmployees] = useState([]);
    const [openPopover, setOpenPopover] = useState(null); // 'rep' | 'stage' | 'outcome' | 'type' | 'intent' | 'risk' | 'date' | 'sort'
    const [repSearch, setRepSearch] = useState("");
    const [profileOpen, setProfileOpen] = useState(false);
    const profileRef = useRef(null);
    const searchInputRef = useRef(null);

    // Row action dropdown state
    const [openActionRowId, setOpenActionRowId] = useState(null);
    const actionMenuRef = useRef(null);

    // Action Bridges State
    const [coachingModalData, setCoachingModalData] = useState(null);
    const [linkDealModalCall, setLinkDealModalCall] = useState(null);

    const roleDisplay = useMemo(() => {
        if (!user?.role) return "Owner";
        return user.role.charAt(0) + user.role.slice(1).toLowerCase();
    }, [user?.role]);

    // Close profile dropdown when clicking outside
    useEffect(() => {
        function handleClickOutside(e) {
            if (profileRef.current && !profileRef.current.contains(e.target)) {
                setProfileOpen(false);
            }
            if (actionMenuRef.current && !actionMenuRef.current.contains(e.target)) {
                setOpenActionRowId(null);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // ── Helper to parse comma-separated or legacy single-value params ────────
    const parseListParam = useCallback((pluralKey, singularKey) => {
        const val = searchParams.get(pluralKey);
        if (val) {
            return val.split(",").map(s => s.trim()).filter(Boolean);
        }
        const legacy = singularKey ? searchParams.get(singularKey) : null;
        if (legacy && legacy !== "ALL") {
            return [legacy.trim()];
        }
        return [];
    }, [searchParams]);

    // ── Filter State ──────────────────────────────────────────────────────────
    const [activeLens, setActiveLens] = useState(() => searchParams.get("lens") || "all");
    const [search, setSearch] = useState(() => searchParams.get("search") || "");
    const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get("search") || "");

    const [filterRepIds, setFilterRepIds] = useState(() => parseListParam("reps", "rep"));
    const [filterStages, setFilterStages] = useState(() => parseListParam("stages", "stage"));
    const [filterOutcomes, setFilterOutcomes] = useState(() => parseListParam("outcomes", "outcome"));
    const [filterCallTypes, setFilterCallTypes] = useState(() => parseListParam("types", "type"));
    const [filterIntents, setFilterIntents] = useState(() => parseListParam("intents", "intent"));
    const [filterRisks, setFilterRisks] = useState(() => parseListParam("risks", "risk"));
    const [filterDateScope, setFilterDateScope] = useState(() => searchParams.get("date") || "ALL");
    const [customDateFrom, setCustomDateFrom] = useState(() => searchParams.get("from") || searchParams.get("dateFrom") || "");
    const [customDateTo, setCustomDateTo] = useState(() => searchParams.get("to") || searchParams.get("dateTo") || "");
    const [filterQaScope, setFilterQaScope] = useState(() => searchParams.get("qa") || "ALL");
    const [sortOrder, setSortOrder] = useState(() => searchParams.get("sort") || "newest");

    // Saved Views State (isolated by company and user in localStorage)
    const savedViewsStorageKey = useMemo(() => {
        return `convexa_saved_views_${companySlug}_${user?.id || "default"}`;
    }, [companySlug, user?.id]);

    const [savedViews, setSavedViews] = useState(() => {
        try {
            const raw = localStorage.getItem(`convexa_saved_views_${companySlug}_${user?.id || "default"}`);
            return raw ? JSON.parse(raw) : [];
        } catch {
            return [];
        }
    });
    const [saveViewModalOpen, setSaveViewModalOpen] = useState(false);
    const [activeSavedViewId, setActiveSavedViewId] = useState(null);

    // Pagination
    const [page, setPage] = useState(() => parseInt(searchParams.get("page") || "0", 10));
    const [pageSize, setPageSize] = useState(() => parseInt(searchParams.get("size") || "15", 10));
    const [totalCalls, setTotalCalls] = useState(0);
    const [totalPages, setTotalPages] = useState(1);

    // Data containers
    const [calls, setCalls] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Summary strip data
    const [summary, setSummary] = useState(null);
    const [summaryLoading, setSummaryLoading] = useState(true);

    // Keyboard shortcut listener for search focus (/ or Cmd/Ctrl + K)
    useEffect(() => {
        function handleKeyDown(e) {
            if ((e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) &&
                !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName) &&
                !document.activeElement?.isContentEditable
            ) {
                e.preventDefault();
                searchInputRef.current?.focus();
            }
        }
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, []);

    // ── URL Parameter Synchronization ─────────────────────────────────────────
    const syncUrlParams = useCallback((overrides = {}) => {
        const current = {
            lens: activeLens !== "all" ? activeLens : undefined,
            search: search.trim() || undefined,
            reps: filterRepIds.length > 0 ? filterRepIds.join(",") : undefined,
            stages: filterStages.length > 0 ? filterStages.join(",") : undefined,
            outcomes: filterOutcomes.length > 0 ? filterOutcomes.join(",") : undefined,
            types: filterCallTypes.length > 0 ? filterCallTypes.join(",") : undefined,
            intents: filterIntents.length > 0 ? filterIntents.join(",") : undefined,
            risks: filterRisks.length > 0 ? filterRisks.join(",") : undefined,
            date: filterDateScope !== "ALL" && !customDateFrom && !customDateTo ? filterDateScope : undefined,
            from: customDateFrom || undefined,
            to: customDateTo || undefined,
            qa: filterQaScope !== "ALL" ? filterQaScope : undefined,
            sort: sortOrder !== "newest" ? sortOrder : undefined,
            page: page > 0 ? page : undefined,
            size: pageSize !== 15 ? pageSize : undefined,
            ...overrides,
        };

        const params = new URLSearchParams();
        Object.entries(current).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== "") {
                params.set(k, String(v));
            }
        });
        setSearchParams(params, { replace: true });
    }, [activeLens, search, filterRepIds, filterStages, filterOutcomes, filterCallTypes, filterIntents, filterRisks, filterDateScope, customDateFrom, customDateTo, filterQaScope, sortOrder, page, pageSize, setSearchParams]);

    // Debounce search input (300ms)
    useEffect(() => {
        const h = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(0);
        }, 300);
        return () => clearTimeout(h);
    }, [search]);

    // Sync URL when parameters change
    useEffect(() => {
        syncUrlParams({ search: debouncedSearch });
    }, [activeLens, debouncedSearch, filterRepIds, filterStages, filterOutcomes, filterCallTypes, filterIntents, filterRisks, filterDateScope, customDateFrom, customDateTo, filterQaScope, sortOrder, page, pageSize, syncUrlParams]);

    // Fetch workspace reps once on mount
    useEffect(() => {
        async function loadEmployees() {
            try {
                const res = await api.get("/api/company/employees");
                if (Array.isArray(res.data)) {
                    setEmployees(res.data);
                }
            } catch (e) {
                // Silently fallback if endpoint unavailable for user role
            }
        }
        loadEmployees();
    }, []);

    // ── QA Score Scope calculation ───────────────────────────────────────────
    const { effMinScore, effMaxScore } = useMemo(() => {
        switch (filterQaScope) {
            case "LOW_QA":
                return { effMinScore: undefined, effMaxScore: 69 };
            case "TARGET":
                return { effMinScore: 80, effMaxScore: undefined };
            case "SATISFACTORY":
                return { effMinScore: 70, effMaxScore: 79 };
            case "COACHING":
                return { effMinScore: 50, effMaxScore: 69 };
            case "CRITICAL":
                return { effMinScore: undefined, effMaxScore: 49 };
            default:
                if (activeLens === "low_qa") {
                    return { effMinScore: undefined, effMaxScore: 69 };
                }
                return { effMinScore: undefined, effMaxScore: undefined };
        }
    }, [activeLens, filterQaScope]);

    // ── Date calculation from scope or custom range (Recorded Semantics) ──────
    const { dateFrom, dateTo } = useMemo(() => {
        if (customDateFrom || customDateTo) {
            return {
                dateFrom: customDateFrom || undefined,
                dateTo: customDateTo || undefined,
            };
        }
        if (!filterDateScope || filterDateScope === "ALL") {
            return { dateFrom: undefined, dateTo: undefined };
        }
        const now = new Date();
        let days = 30;
        if (filterDateScope === "7D") days = 7;
        else if (filterDateScope === "30D") days = 30;
        else if (filterDateScope === "90D") days = 90;

        const past = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
        return {
            dateFrom: past.toISOString().slice(0, 10),
            dateTo: now.toISOString().slice(0, 10),
        };
    }, [filterDateScope, customDateFrom, customDateTo]);

    // ── Fetch Conversation Library Page ───────────────────────────────────────
    const fetchLibraryPage = useCallback(async () => {
        setLoading(true);
        setError(null);

        const sortMap = {
            newest: { sortBy: "createdAt", sortDir: "desc" },
            oldest: { sortBy: "createdAt", sortDir: "asc" },
            score_high: { sortBy: "overallScore", sortDir: "desc" },
            score_low: { sortBy: "overallScore", sortDir: "asc" }
        };
        const currentSort = sortMap[sortOrder] || sortMap.newest;

        try {
            const params = {
                page,
                size: pageSize,
                sortBy: currentSort.sortBy,
                sortDir: currentSort.sortDir,
                search: debouncedSearch.trim() || undefined,
                repIds: filterRepIds.length > 0 ? filterRepIds.join(",") : undefined,
                outcomes: filterOutcomes.length > 0 ? filterOutcomes.join(",") : undefined,
                callTypes: filterCallTypes.length > 0 ? filterCallTypes.join(",") : undefined,
                dealStages: filterStages.length > 0 ? filterStages.join(",") : undefined,
                buyingIntents: filterIntents.length > 0 ? filterIntents.join(",") : undefined,
                risks: filterRisks.length > 0 ? filterRisks.join(",") : undefined,
                minScore: effMinScore,
                maxScore: effMaxScore,
                dateFrom,
                dateTo,
            };

            const res = await api.get("/api/calls/library", { params });
            const pageData = res.data;

            if (pageData && Array.isArray(pageData.content)) {
                setCalls(pageData.content);
                setTotalCalls(pageData.totalElements ?? pageData.content.length);
                setTotalPages(pageData.totalPages ?? 1);
            } else if (Array.isArray(pageData)) {
                setCalls(pageData);
                setTotalCalls(pageData.length);
                setTotalPages(1);
            } else {
                setCalls([]);
                setTotalCalls(0);
                setTotalPages(0);
            }
        } catch (err) {
            console.error("Failed to load conversations:", err);
            setError("Unable to load conversations. Please check connection and retry.");
        } finally {
            setLoading(false);
        }
    }, [page, pageSize, sortOrder, debouncedSearch, filterRepIds, filterStages, filterOutcomes, filterCallTypes, filterIntents, filterRisks, effMinScore, effMaxScore, dateFrom, dateTo]);

    // ── Fetch Summary Strip ───────────────────────────────────────────────────
    const fetchSummary = useCallback(async () => {
        setSummaryLoading(true);
        try {
            const params = {
                repIds: filterRepIds.length > 0 ? filterRepIds.join(",") : undefined
            };
            const res = await api.get("/api/calls/library/summary", { params });
            setSummary(res.data);
        } catch (err) {
            console.error("Failed to load summary stats:", err);
        } finally {
            setSummaryLoading(false);
        }
    }, [filterRepIds]);

    // Refetch on criteria changes
    useEffect(() => {
        fetchLibraryPage();
    }, [fetchLibraryPage]);

    useEffect(() => {
        fetchSummary();
    }, [fetchSummary]);

    // ── Strategic Lens switching handler (COUNT = FILTER = RESULTS) ───────────
    const selectLens = (lensKey) => {
        setPage(0);
        setActiveSavedViewId(null);
        if (activeLens === lensKey && lensKey !== "all") {
            setActiveLens("all");
            setFilterIntents([]);
            setFilterRisks([]);
            setFilterOutcomes([]);
            setFilterQaScope("ALL");
            return;
        }

        setActiveLens(lensKey);
        if (lensKey === "all") {
            setFilterIntents([]);
            setFilterRisks([]);
            setFilterOutcomes([]);
            setFilterQaScope("ALL");
        } else if (lensKey === "high_intent") {
            setFilterIntents(["High"]);
            setFilterRisks([]);
            setFilterOutcomes([]);
            setFilterQaScope("ALL");
        } else if (lensKey === "deal_risk") {
            setFilterRisks(["high"]);
            setFilterIntents([]);
            setFilterOutcomes([]);
            setFilterQaScope("ALL");
        } else if (lensKey === "follow_up") {
            setFilterOutcomes(["Follow Up Required"]);
            setFilterIntents([]);
            setFilterRisks([]);
            setFilterQaScope("ALL");
        } else if (lensKey === "low_qa") {
            setFilterIntents([]);
            setFilterRisks([]);
            setFilterOutcomes([]);
            setFilterQaScope("LOW_QA");
        }
    };

    // ── Clear all filters ─────────────────────────────────────────────────────
    const clearAllFilters = () => {
        setActiveLens("all");
        setActiveSavedViewId(null);
        setSearch("");
        setDebouncedSearch("");
        setFilterRepIds([]);
        setFilterStages([]);
        setFilterOutcomes([]);
        setFilterCallTypes([]);
        setFilterIntents([]);
        setFilterRisks([]);
        setFilterDateScope("ALL");
        setCustomDateFrom("");
        setCustomDateTo("");
        setFilterQaScope("ALL");
        setPage(0);
    };

    // ── Saved Working Views Handlers (LocalStorage Isolated) ──────────────────
    const handleSaveCurrentView = (name) => {
        const newView = {
            id: "sv_" + Date.now(),
            name,
            criteria: {
                search,
                filterRepIds: [...filterRepIds],
                filterStages: [...filterStages],
                filterOutcomes: [...filterOutcomes],
                filterCallTypes: [...filterCallTypes],
                filterIntents: [...filterIntents],
                filterRisks: [...filterRisks],
                filterDateScope,
                customDateFrom,
                customDateTo,
                filterQaScope,
                sortOrder,
            }
        };
        const updated = [...savedViews, newView];
        setSavedViews(updated);
        try {
            localStorage.setItem(savedViewsStorageKey, JSON.stringify(updated));
        } catch (e) {
            console.error("Failed to persist saved view:", e);
        }
        setActiveSavedViewId(newView.id);
        setSaveViewModalOpen(false);
        setToast({ message: `Saved view "${name}" created`, type: "success" });
    };

    const handleDeleteSavedView = (viewId, e) => {
        e.stopPropagation();
        const updated = savedViews.filter(v => v.id !== viewId);
        setSavedViews(updated);
        try {
            localStorage.setItem(savedViewsStorageKey, JSON.stringify(updated));
        } catch (e) {}
        if (activeSavedViewId === viewId) setActiveSavedViewId(null);
        setToast({ message: "Saved view removed", type: "success" });
    };

    const handleApplySavedView = (view) => {
        setActiveLens("all");
        setActiveSavedViewId(view.id);
        const c = view.criteria || {};
        setSearch(c.search || "");
        setDebouncedSearch(c.search || "");
        setFilterRepIds(c.filterRepIds || []);
        setFilterStages(c.filterStages || []);
        setFilterOutcomes(c.filterOutcomes || []);
        setFilterCallTypes(c.filterCallTypes || []);
        setFilterIntents(c.filterIntents || []);
        setFilterRisks(c.filterRisks || []);
        setFilterDateScope(c.filterDateScope || "ALL");
        setCustomDateFrom(c.customDateFrom || "");
        setCustomDateTo(c.customDateTo || "");
        setFilterQaScope(c.filterQaScope || "ALL");
        if (c.sortOrder) setSortOrder(c.sortOrder);
        setPage(0);
    };

    // ── Active filter chips ───────────────────────────────────────────────────
    const activeFilterChips = useMemo(() => {
        const chips = [];
        if (debouncedSearch) {
            chips.push({ label: `Search: "${debouncedSearch}"`, onRemove: () => { setSearch(""); setDebouncedSearch(""); } });
        }
        if (filterRepIds.length > 0) {
            const names = filterRepIds.map(id => employees.find(e => String(e.id) === String(id))?.name || `Rep #${id}`).join(", ");
            chips.push({
                label: `Rep: ${names}`,
                onRemove: () => { setFilterRepIds([]); setPage(0); }
            });
        }
        if (filterStages.length > 0) {
            chips.push({
                label: `Stage: ${filterStages.map(s => s.charAt(0) + s.slice(1).toLowerCase()).join(", ")}`,
                onRemove: () => { setFilterStages([]); setPage(0); }
            });
        }
        if (filterOutcomes.length > 0) {
            chips.push({
                label: `Outcome: ${filterOutcomes.join(", ")}`,
                onRemove: () => {
                    setFilterOutcomes([]);
                    if (activeLens === "follow_up") setActiveLens("all");
                    setPage(0);
                }
            });
        }
        if (filterCallTypes.length > 0) {
            chips.push({
                label: `Type: ${filterCallTypes.join(", ")}`,
                onRemove: () => { setFilterCallTypes([]); setPage(0); }
            });
        }
        if (filterIntents.length > 0) {
            chips.push({
                label: `Intent: ${filterIntents.join(", ")}`,
                onRemove: () => {
                    setFilterIntents([]);
                    if (activeLens === "high_intent") setActiveLens("all");
                    setPage(0);
                }
            });
        }
        if (filterRisks.length > 0) {
            chips.push({
                label: `Risk: ${filterRisks.map(r => r === "high" ? "High Risk" : r === "medium" ? "Medium Risk" : "Low Risk").join(", ")}`,
                onRemove: () => {
                    setFilterRisks([]);
                    if (activeLens === "deal_risk") setActiveLens("all");
                    setPage(0);
                }
            });
        }
        if (customDateFrom || customDateTo) {
            const rangeStr = customDateFrom && customDateTo ? `${customDateFrom} → ${customDateTo}` : customDateFrom ? `From ${customDateFrom}` : `Up to ${customDateTo}`;
            chips.push({
                label: `Recorded: ${rangeStr}`,
                onRemove: () => { setCustomDateFrom(""); setCustomDateTo(""); setPage(0); }
            });
        } else if (filterDateScope !== "ALL") {
            chips.push({
                label: `Recorded: Last ${filterDateScope}`,
                onRemove: () => { setFilterDateScope("ALL"); setPage(0); }
            });
        }
        if (filterQaScope !== "ALL") {
            const qaOpt = QA_OPTIONS.find(o => o.id === filterQaScope);
            chips.push({
                label: `QA: ${qaOpt ? qaOpt.label : filterQaScope}`,
                onRemove: () => { setFilterQaScope("ALL"); setPage(0); }
            });
        }
        return chips;
    }, [debouncedSearch, filterRepIds, filterStages, filterOutcomes, filterCallTypes, filterIntents, filterRisks, filterDateScope, customDateFrom, customDateTo, filterQaScope, employees, activeLens]);

    // Confirm deletion
    const confirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            await api.delete(`/api/calls/${deleteTarget.id}`);
            setCalls(prev => prev.filter(c => c.id !== deleteTarget.id));
            setTotalCalls(prev => Math.max(0, prev - 1));
            setToast({ message: "Conversation deleted successfully", type: "success" });
            fetchSummary();
        } catch {
            setToast({ message: "Delete failed. Please try again.", type: "error" });
        } finally {
            setDeleteTarget(null);
        }
    };

    // Quick action: share link
    const handleShareLink = async (call) => {
        const shareUrl = `${window.location.origin}/w/${companySlug}/calls/${call.id}`;
        try {
            if (navigator.share) {
                await navigator.share({ title: `${formatDisplayTitle(call)} — Conversation Report`, url: shareUrl });
                return;
            }
            await navigator.clipboard.writeText(shareUrl);
            setToast({ message: "Direct conversation link copied to clipboard", type: "success" });
        } catch {
            setToast({ message: "Could not copy link", type: "error" });
        }
    };

    // Filter toggle helpers
    const toggleRepId = (id) => {
        setFilterRepIds(prev => {
            const sid = String(id);
            const exists = prev.includes(sid);
            return exists ? prev.filter(v => v !== sid) : [...prev, sid];
        });
        setPage(0);
    };

    const toggleStage = (stage) => {
        setFilterStages(prev => {
            const exists = prev.includes(stage);
            return exists ? prev.filter(v => v !== stage) : [...prev, stage];
        });
        setPage(0);
    };

    const toggleOutcome = (outcome) => {
        setFilterOutcomes(prev => {
            const exists = prev.includes(outcome);
            return exists ? prev.filter(v => v !== outcome) : [...prev, outcome];
        });
        setPage(0);
    };

    const toggleCallType = (type) => {
        setFilterCallTypes(prev => {
            const exists = prev.includes(type);
            return exists ? prev.filter(v => v !== type) : [...prev, type];
        });
        setPage(0);
    };

    const toggleIntent = (intent) => {
        setFilterIntents(prev => {
            const exists = prev.includes(intent);
            return exists ? prev.filter(v => v !== intent) : [...prev, intent];
        });
        setPage(0);
    };

    const toggleRisk = (risk) => {
        setFilterRisks(prev => {
            const exists = prev.includes(risk);
            return exists ? prev.filter(v => v !== risk) : [...prev, risk];
        });
        setPage(0);
    };

    // Filtered employees for rep search
    const filteredEmployees = useMemo(() => {
        if (!repSearch.trim()) return employees;
        const q = repSearch.toLowerCase();
        return employees.filter(e => (e.name || "").toLowerCase().includes(q) || (e.email || "").toLowerCase().includes(q));
    }, [employees, repSearch]);

    const STRATEGIC_TABS = [
        { id: "all", label: "All Conversations", count: summary?.totalConversations, Icon: FileAudio, tone: "#8b5cf6" },
        { id: "high_intent", label: "High Intent", count: summary?.highIntentCount, Icon: Flame, tone: "#10b981" },
        { id: "deal_risk", label: "At Risk", count: summary?.atRiskCount, Icon: ShieldAlert, tone: "#ef4444" },
        { id: "follow_up", label: "Follow-Up", count: summary?.followUpRequiredCount, Icon: ListChecks, tone: "#f59e0b" },
        { id: "low_qa", label: "Low QA (<70)", count: summary?.lowQaCount, Icon: Gauge, tone: "#a855f7" },
    ];

    const STAGE_OPTIONS = [
        { id: "DISCOVERY", label: "Discovery" },
        { id: "DEMO", label: "Demo" },
        { id: "PROPOSAL", label: "Proposal" },
        { id: "NEGOTIATION", label: "Negotiation" },
        { id: "CLOSED", label: "Closed" },
    ];

    const OUTCOME_OPTIONS = [
        { id: "Won", label: "Won" },
        { id: "Lost", label: "Lost" },
        { id: "Follow Up Required", label: "Follow Up Required" },
        { id: "Escalated", label: "Escalated" },
        { id: "Pending", label: "Pending" },
    ];

    const TYPE_OPTIONS = [
        { id: "Discovery", label: "Discovery" },
        { id: "Demo", label: "Demo" },
        { id: "Negotiation", label: "Negotiation" },
        { id: "Renewal", label: "Renewal" },
        { id: "Outbound Sales", label: "Outbound Sales" },
        { id: "Inbound Support", label: "Inbound Support" },
    ];

    const INTENT_OPTIONS = [
        { id: "High", label: "High Intent", tone: "#10b981" },
        { id: "Medium", label: "Medium Intent", tone: "#f59e0b" },
        { id: "Low", label: "Low Intent", tone: "#64748b" },
    ];

    const RISK_OPTIONS = [
        { id: "high", label: "High Risk", tone: "#ef4444" },
        { id: "medium", label: "Medium Risk", tone: "#f59e0b" },
        { id: "low", label: "Low Risk", tone: "#10b981" },
    ];

    const DATE_OPTIONS = [
        { id: "ALL", label: "All Time" },
        { id: "7D", label: "Last 7 Days" },
        { id: "30D", label: "Last 30 Days" },
        { id: "90D", label: "Last 90 Days" },
    ];

    const SORT_OPTIONS = [
        { id: "newest", label: "Newest first" },
        { id: "oldest", label: "Oldest first" },
        { id: "score_high", label: "Highest QA score" },
        { id: "score_low", label: "Lowest QA score" },
    ];

    return (
        <div className="min-h-screen flex" style={{ background: T.pageBg, color: T.text, transition: "background 0.3s ease" }}>

            {/* Left Workspace Navigation */}
            <Sidebar
                collapsed={sidebarCollapsed}
                setCollapsed={setSidebarCollapsed}
                T={T}
                user={user}
                handleLogout={logoutAndRedirect}
                currentPath={location.pathname}
                needsAttentionCount={summary?.atRiskCount ?? 0}
                totalCalls={totalCalls}
            />

            <div className="flex-1 min-w-0 flex flex-col min-h-screen" style={{ background: T.background || "#080c16" }}>

                {/* ── 1. GLOBAL APPLICATION SHELL TOP BAR ── */}
                <header
                    className="h-14 border-b flex items-center justify-between px-6 sm:px-10 flex-shrink-0 sticky top-0 z-40"
                    style={{
                        borderColor: T.divider,
                        background: T.headerBg || "rgba(11,15,25,0.85)",
                        backdropFilter: "blur(16px)",
                    }}
                >
                    {/* Left: Breadcrumbs Context */}
                    <div className="flex items-center gap-2 text-xs font-medium" style={{ color: T.textFaint }}>
                        <Folder size={13} className="text-slate-500" />
                        <span className="text-slate-400">Operations</span>
                        <span className="opacity-40">/</span>
                        <span className="font-semibold" style={{ color: T.text }}>Conversations</span>
                    </div>

                    {/* Right: Global Account & Utility Area */}
                    <div className="flex items-center gap-3">
                        {/* Database-Backed Notifications Popover */}
                        <NotificationPopover T={T} user={user} companySlug={companySlug} />

                        {/* Authenticated Profile / Account Control */}
                        <div className="relative" ref={profileRef} onClick={e => e.stopPropagation()}>
                            <button
                                type="button"
                                onClick={() => setProfileOpen(o => !o)}
                                className="flex items-center gap-2 px-2 sm:px-2.5 py-1 rounded-xl border transition-all cursor-pointer select-none"
                                style={{
                                    background: T.inputBg,
                                    borderColor: profileOpen ? "rgba(139,92,246,0.5)" : T.panelBorder,
                                }}
                            >
                                <div
                                    className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0 shadow-sm"
                                    style={{ background: "linear-gradient(135deg, #7c3aed, #2563eb)" }}
                                >
                                    {user?.name?.[0]?.toUpperCase() ?? "U"}
                                </div>
                                <div className="flex flex-col text-left leading-tight hidden sm:flex">
                                    <span className="text-xs font-bold truncate max-w-[110px]" style={{ color: T.text }}>
                                        {user?.name ?? "User"}
                                    </span>
                                    <span className="text-[10px] font-medium" style={{ color: T.textFaint }}>
                                        {roleDisplay}
                                    </span>
                                </div>
                                <ChevronDown
                                    size={12}
                                    className={`transition-transform duration-200 text-slate-400 hidden sm:block ${profileOpen ? "rotate-180 text-violet-400" : ""}`}
                                />
                            </button>

                            {profileOpen && (
                                <div
                                    className="absolute right-0 top-full mt-2 w-56 rounded-2xl overflow-hidden z-50 shadow-2xl"
                                    style={{
                                        background: T.popoverBg || "#0c101d",
                                        border: `1px solid ${T.popoverBorder || "rgba(255,255,255,0.12)"}`,
                                        backdropFilter: "blur(20px)",
                                        boxShadow: "0 20px 40px -8px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.06)",
                                    }}
                                >
                                    <div className="px-4 py-3 border-b" style={{ borderColor: T.divider }}>
                                        <p className="text-xs font-bold truncate" style={{ color: T.text }}>
                                            {user?.name || "User"}
                                        </p>
                                        <p className="text-[11px] truncate mt-0.5" style={{ color: T.textFaint }}>
                                            {user?.email || ""}
                                        </p>
                                        <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-violet-500/15 text-violet-300 border border-violet-500/25">
                                                {user?.role || "USER"}
                                            </span>
                                            {user?.companyName && (
                                                <span className="text-[10px] text-slate-400 truncate max-w-[120px]">
                                                    {user.companyName}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="p-1.5">
                                        <button
                                            type="button"
                                            onClick={logoutAndRedirect}
                                            className="w-full text-left flex items-center gap-2 px-3 py-2 text-xs rounded-xl transition-all font-medium text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                        >
                                            <LogOut size={13} />
                                            Sign out
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                {/* ── 2. PAGE HEADER (Intentional Typographic Hierarchy & Spacing) ── */}
                <div className="px-6 sm:px-10 pt-7 pb-5 max-w-[1600px] w-full mx-auto">
                    <h1 className="text-2xl font-black tracking-tight" style={{ color: T.text }}>
                        Conversations
                    </h1>
                    <p className="text-xs mt-1 max-w-2xl leading-relaxed" style={{ color: T.textMuted }}>
                        Search, filter, and investigate customer conversations, commercial signals, and coaching evidence.
                    </p>
                </div>

                {/* ── 3. WORKSPACE CONTROLS (Strategic Views Navigation & Unified Command Bar) ── */}
                <div className="px-6 sm:px-10 pb-5 max-w-[1600px] w-full mx-auto space-y-3">
                    
                    {/* Strategic Views Segmented Navigation & Saved Views */}
                    <div className="flex items-center justify-between gap-3 overflow-x-auto pb-0.5" style={{ scrollbarWidth: "none" }}>
                        <div className="flex items-center gap-2 overflow-x-auto">
                            <div
                                className="inline-flex items-center gap-1.5 p-1 rounded-xl border shadow-sm"
                                style={{ background: T.inputBg, borderColor: T.panelBorder }}
                            >
                                {STRATEGIC_TABS.map(tab => {
                                    const isSelected = activeLens === tab.id && !activeSavedViewId;
                                    return (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => selectLens(tab.id)}
                                            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer select-none ${
                                                isSelected
                                                    ? "bg-violet-600/20 text-violet-200 font-bold border border-violet-500/35 shadow-sm"
                                                    : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.04] border border-transparent"
                                            }`}
                                        >
                                            <tab.Icon size={12} className={isSelected ? "text-violet-400" : "text-slate-500"} />
                                            <span className="whitespace-nowrap">{tab.label}</span>
                                            <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono font-bold ${
                                                isSelected ? "bg-violet-500/30 text-violet-200" : "bg-slate-800/80 text-slate-400"
                                            }`}>
                                                {summaryLoading ? "…" : (tab.count ?? 0)}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Saved Working Views List */}
                            {savedViews.length > 0 && (
                                <div className="flex items-center gap-1.5 pl-2 border-l border-slate-800">
                                    {savedViews.map(sv => {
                                        const isSelected = activeSavedViewId === sv.id;
                                        return (
                                            <div
                                                key={sv.id}
                                                onClick={() => handleApplySavedView(sv)}
                                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer select-none border ${
                                                    isSelected
                                                        ? "bg-violet-600/20 text-violet-200 font-bold border-violet-500/40 shadow-sm"
                                                        : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.04] border-slate-700/60"
                                                }`}
                                                style={{ background: isSelected ? "rgba(139,92,246,0.15)" : T.inputBg }}
                                            >
                                                <Sparkles size={11} className={isSelected ? "text-violet-400" : "text-slate-500"} />
                                                <span className="whitespace-nowrap max-w-[130px] truncate">{sv.name}</span>
                                                <button
                                                    type="button"
                                                    onClick={(e) => handleDeleteSavedView(sv.id, e)}
                                                    className="hover:text-rose-400 p-0.5 rounded text-slate-500 hover:bg-rose-500/10 transition-colors ml-0.5 cursor-pointer"
                                                    title="Delete saved view"
                                                >
                                                    <X size={10} />
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Save Current View Action Button */}
                        {activeFilterChips.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setSaveViewModalOpen(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-violet-400 hover:text-violet-300 hover:bg-violet-500/10 border border-violet-500/30 transition-all cursor-pointer select-none flex-shrink-0"
                                title="Save current filters and parameters as reusable view"
                            >
                                <Plus size={12} />
                                <span>Save view</span>
                            </button>
                        )}
                    </div>

                    {/* Unified SaaS Command Filter Bar (First-Class Multi-Select System) */}
                    <div
                        className="rounded-xl border p-2 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 shadow-sm"
                        style={{ background: T.panel, borderColor: T.panelBorder }}
                    >
                        {/* Lexical Search with Keyboard Shortcut */}
                        <div className="relative flex-1 min-w-[240px] max-w-lg">
                            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500" />
                            <input
                                ref={searchInputRef}
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Search conversations by title, deal, account, rep, or summary…"
                                className="w-full rounded-lg pl-8 pr-12 h-9 text-xs outline-none transition-all placeholder:text-slate-500"
                                style={{ background: T.inputBg, border: `1px solid ${T.panelBorder}`, color: T.text }}
                            />
                            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                                {search ? (
                                    <button
                                        type="button"
                                        onClick={() => { setSearch(""); setDebouncedSearch(""); }}
                                        className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
                                        title="Clear search"
                                    >
                                        <X size={11} />
                                    </button>
                                ) : (
                                    <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded border border-slate-700/80 bg-slate-800/60 text-[9px] font-mono text-slate-400 select-none">
                                        /
                                    </kbd>
                                )}
                            </div>
                        </div>

                        {/* First-Class Multi-Select Facet Dropdowns */}
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            {/* Facet 1: Rep Multi-Select */}
                            <MultiSelectPopover
                                label="Rep"
                                icon={UserIcon}
                                selectedValues={filterRepIds}
                                options={filteredEmployees.map(e => ({ id: String(e.id), label: e.name || e.email }))}
                                onToggle={toggleRepId}
                                onClear={() => { setFilterRepIds([]); setPage(0); }}
                                isOpen={openPopover === "rep"}
                                onOpenChange={(open) => setOpenPopover(open ? "rep" : null)}
                                searchable={true}
                                searchPlaceholder="Filter reps…"
                                searchValue={repSearch}
                                onSearchChange={setRepSearch}
                                T={T}
                            />

                            {/* Facet 2: Deal Stage Multi-Select (Tenant Scoped) */}
                            <MultiSelectPopover
                                label="Stage"
                                icon={Briefcase}
                                selectedValues={filterStages}
                                options={STAGE_OPTIONS}
                                onToggle={toggleStage}
                                onClear={() => { setFilterStages([]); setPage(0); }}
                                isOpen={openPopover === "stage"}
                                onOpenChange={(open) => setOpenPopover(open ? "stage" : null)}
                                T={T}
                            />

                            {/* Facet 3: Outcome Multi-Select */}
                            <MultiSelectPopover
                                label="Outcome"
                                icon={Check}
                                selectedValues={filterOutcomes}
                                options={OUTCOME_OPTIONS}
                                onToggle={toggleOutcome}
                                onClear={() => { setFilterOutcomes([]); setPage(0); }}
                                isOpen={openPopover === "outcome"}
                                onOpenChange={(open) => setOpenPopover(open ? "outcome" : null)}
                                T={T}
                            />

                            {/* Facet 4: Call Type Multi-Select */}
                            <MultiSelectPopover
                                label="Type"
                                icon={MessageSquare}
                                selectedValues={filterCallTypes}
                                options={TYPE_OPTIONS}
                                onToggle={toggleCallType}
                                onClear={() => { setFilterCallTypes([]); setPage(0); }}
                                isOpen={openPopover === "type"}
                                onOpenChange={(open) => setOpenPopover(open ? "type" : null)}
                                T={T}
                            />

                            {/* Facet 5: Buying Intent Multi-Select */}
                            <MultiSelectPopover
                                label="Intent"
                                icon={Flame}
                                selectedValues={filterIntents}
                                options={INTENT_OPTIONS}
                                onToggle={toggleIntent}
                                onClear={() => { setFilterIntents([]); setPage(0); }}
                                isOpen={openPopover === "intent"}
                                onOpenChange={(open) => setOpenPopover(open ? "intent" : null)}
                                T={T}
                            />

                            {/* Facet 6: Risk Multi-Select */}
                            <MultiSelectPopover
                                label="Risk"
                                icon={ShieldAlert}
                                selectedValues={filterRisks}
                                options={RISK_OPTIONS}
                                onToggle={toggleRisk}
                                onClear={() => { setFilterRisks([]); setPage(0); }}
                                isOpen={openPopover === "risk"}
                                onOpenChange={(open) => setOpenPopover(open ? "risk" : null)}
                                T={T}
                            />

                            {/* Facet 7: Date Range (Recorded Semantics) */}
                            <DateRangePopover
                                dateScope={filterDateScope}
                                customFrom={customDateFrom}
                                customTo={customDateTo}
                                onSelectPreset={(val) => {
                                    setFilterDateScope(val);
                                    setCustomDateFrom("");
                                    setCustomDateTo("");
                                    setPage(0);
                                }}
                                onApplyCustom={(from, to) => {
                                    setCustomDateFrom(from);
                                    setCustomDateTo(to);
                                    setFilterDateScope("ALL");
                                    setPage(0);
                                }}
                                onClear={() => {
                                    setFilterDateScope("ALL");
                                    setCustomDateFrom("");
                                    setCustomDateTo("");
                                    setPage(0);
                                }}
                                isOpen={openPopover === "date"}
                                onOpenChange={(open) => setOpenPopover(open ? "date" : null)}
                                T={T}
                            />

                            {/* Facet 8: QA Score Scope */}
                            <SingleSelectPopover
                                label="QA"
                                icon={Gauge}
                                value={filterQaScope}
                                options={QA_OPTIONS}
                                onSelect={(val) => {
                                    setFilterQaScope(val);
                                    if (val === "LOW_QA") {
                                        setActiveLens("low_qa");
                                    } else if (activeLens === "low_qa") {
                                        setActiveLens("all");
                                    }
                                    setPage(0);
                                }}
                                isOpen={openPopover === "qa"}
                                onOpenChange={(open) => setOpenPopover(open ? "qa" : null)}
                                T={T}
                            />

                            {/* Facet 9: Sort Order (Single Select) */}
                            <SingleSelectPopover
                                label="Sort"
                                icon={ArrowUpDown}
                                value={sortOrder}
                                options={SORT_OPTIONS}
                                onSelect={(val) => { setSortOrder(val); setPage(0); }}
                                isOpen={openPopover === "sort"}
                                onOpenChange={(open) => setOpenPopover(open ? "sort" : null)}
                                T={T}
                            />
                        </div>
                    </div>

                    {/* Active Filter Chips Strip */}
                    {activeFilterChips.length > 0 && (
                        <div className="flex items-center justify-between text-xs px-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                                {activeFilterChips.map((chip, idx) => (
                                    <span
                                        key={idx}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-semibold border transition-all"
                                        style={{ background: "rgba(139,92,246,0.1)", borderColor: "rgba(139,92,246,0.25)", color: "#c4b5fd" }}
                                    >
                                        <span>{chip.label}</span>
                                        <button type="button" onClick={chip.onRemove} className="hover:text-white cursor-pointer ml-0.5">
                                            <X size={9} />
                                        </button>
                                    </span>
                                ))}
                                <button
                                    type="button"
                                    onClick={clearAllFilters}
                                    className="text-[10px] font-bold text-violet-400 hover:text-violet-300 ml-1 cursor-pointer transition-colors"
                                >
                                    Reset all
                                </button>
                            </div>
                            <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap ml-auto">
                                {loading ? "Scanning…" : `Showing ${calls.length} of ${totalCalls}`}
                            </span>
                        </div>
                    )}
                </div>

                {/* ── 4. PRIMARY CONVERSATION WORKSPACE SURFACE ── */}
                <main className="flex-1 px-6 sm:px-10 pb-10 max-w-[1600px] w-full mx-auto">
                    <div
                        className="rounded-2xl border shadow-xl overflow-hidden flex flex-col"
                        style={{ background: T.panel, borderColor: T.panelBorder }}
                    >
                        {/* Surface Header Strip */}
                        <div
                            className="px-5 py-3 border-b flex items-center justify-between gap-3"
                            style={{ borderColor: T.divider, background: T.panelHover || "rgba(255,255,255,0.02)" }}
                        >
                            <div className="flex items-center gap-2.5">
                                <span className="text-xs font-bold tracking-tight text-white">
                                    Conversations
                                </span>
                                <span
                                    className="text-[11px] font-medium px-2 py-0.5 rounded-full border text-slate-400"
                                    style={{ background: T.inputBg, borderColor: T.panelBorder }}
                                >
                                    {totalCalls} recorded
                                </span>
                            </div>
                        </div>

                        {/* ── HIGH-DENSITY OPERATIONAL TABLE SURFACE ── */}
                        {loading ? (
                            <div className="p-6 space-y-3">
                                {Array.from({ length: 7 }).map((_, i) => (
                                    <div key={i} className="flex items-center gap-4 py-2 border-b last:border-0" style={{ borderColor: T.divider }}>
                                        <Skeleton T={T} className="w-7 h-7 rounded-lg flex-shrink-0" />
                                        <div className="space-y-1.5 flex-1">
                                            <Skeleton T={T} className="h-3.5 w-1/3 rounded" />
                                            <Skeleton T={T} className="h-2.5 w-1/2 rounded" />
                                        </div>
                                        <Skeleton T={T} className="h-5 w-20 rounded" />
                                        <Skeleton T={T} className="h-5 w-16 rounded" />
                                    </div>
                                ))}
                            </div>
                        ) : error ? (
                            <div className="p-12 text-center">
                                <AlertTriangle size={32} className="text-rose-400 mx-auto mb-3" />
                                <p className="text-sm font-bold text-white mb-1">Failed to Load Conversations</p>
                                <p className="text-xs text-slate-400 mb-4">{error}</p>
                                <button
                                    onClick={fetchLibraryPage}
                                    className="px-4 py-2 rounded-xl text-xs font-bold bg-violet-600 hover:bg-violet-500 text-white cursor-pointer transition-colors"
                                >
                                    Retry Connection
                                </button>
                            </div>
                        ) : calls.length === 0 ? (
                            <EmptyState
                                T={T}
                                hasFilters={activeFilterChips.length > 0}
                                activeLens={activeLens}
                                search={debouncedSearch}
                                onClear={clearAllFilters}
                            />
                        ) : (
                            <div className="overflow-x-auto" style={{ scrollbarWidth: "thin" }}>
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr
                                            className="border-b text-[10.5px] font-bold uppercase tracking-wider text-slate-400"
                                            style={{ borderColor: T.divider, background: "rgba(255,255,255,0.01)" }}
                                        >
                                            <th className="py-3 px-4 min-w-[280px]">Conversation & Substance</th>
                                            <th className="py-3 px-4 min-w-[170px]">Commercial Deal</th>
                                            <th className="py-3 px-4 min-w-[130px]">Representative</th>
                                            <th className="py-3 px-4 min-w-[190px]">Moments & Signals</th>
                                            <th className="py-3 px-4 min-w-[100px]">QA Score</th>
                                            <th className="py-3 px-4 min-w-[95px]">Recorded</th>
                                            <th className="py-3 px-4 text-right min-w-[100px]">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y" style={{ borderColor: T.divider }}>
                                        {calls.map((call, index) => {
                                            const risk = deriveRisk(call);
                                            const displayTitle = formatDisplayTitle(call);
                                            const formattedVal = formatCurrency(call.dealValue);

                                            let objList = [];
                                            try { objList = JSON.parse(call.objections || "[]"); } catch {}
                                            const unresolvedCount = objList.filter(o => o.resolved === false).length;

                                            const isActionOpen = openActionRowId === call.id;

                                            return (
                                                <tr
                                                    key={call.id}
                                                    onClick={() => setSelectedCallId(call.id)}
                                                    className="group transition-colors cursor-pointer text-xs hover:bg-slate-800/40 relative"
                                                >
                                                    {/* Column 1: Conversation & Substance */}
                                                    <td className="py-3 px-4 min-w-[280px]">
                                                        <div className="flex items-start gap-2.5">
                                                            <div
                                                                className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 border"
                                                                style={{
                                                                    background: call.cloudinaryUrl ? "rgba(139,92,246,0.12)" : "rgba(255,255,255,0.03)",
                                                                    borderColor: call.cloudinaryUrl ? "rgba(139,92,246,0.3)" : T.panelBorder,
                                                                    color: call.cloudinaryUrl ? "#a78bfa" : T.textFaint
                                                                }}
                                                            >
                                                                <FileAudio size={14} />
                                                            </div>
                                                            <div className="min-w-0 flex-1">
                                                                <p className="font-bold text-white group-hover:text-violet-300 transition-colors truncate leading-snug" title={displayTitle}>
                                                                    {displayTitle}
                                                                </p>
                                                                {(call.summary || call.callSummary) ? (
                                                                    <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5 leading-tight" title={call.summary || call.callSummary}>
                                                                        {call.summary || call.callSummary}
                                                                    </p>
                                                                ) : (
                                                                    <p className="text-[11px] text-slate-500 italic mt-0.5">
                                                                        No summary generated
                                                                    </p>
                                                                )}
                                                                <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-500">
                                                                    <span className="font-mono">#{call.id}</span>
                                                                    <span>·</span>
                                                                    <span className="truncate max-w-[150px] font-mono opacity-75" title={call.fileName}>{call.fileName}</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    {/* Column 2: Commercial Deal */}
                                                    <td className="py-3 px-4 min-w-[170px]" onClick={e => e.stopPropagation()}>
                                                        {call.dealId ? (
                                                            <div>
                                                                <div className="flex items-center gap-1.5">
                                                                    <Briefcase size={11} className="text-blue-400 flex-shrink-0" />
                                                                    <span className="text-xs font-semibold truncate text-slate-200" title={call.dealName}>
                                                                        {call.dealName?.trim() || "Untitled deal"}
                                                                    </span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setLinkDealModalCall(call)}
                                                                        className="text-[9.5px] font-semibold text-slate-500 hover:text-violet-400 cursor-pointer transition-colors ml-0.5"
                                                                        title="Change linked deal"
                                                                    >
                                                                        Edit
                                                                    </button>
                                                                </div>
                                                                <div className="flex items-center gap-1.5 mt-0.5 text-[10.5px]">
                                                                    {formattedVal && (
                                                                        <span className="font-semibold text-emerald-400">{formattedVal}</span>
                                                                    )}
                                                                    {formattedVal && call.dealStage && <span style={{ color: T.textFaint }}>·</span>}
                                                                    {call.dealStage && (
                                                                        <span className="capitalize font-medium text-slate-400">
                                                                            {call.dealStage.toLowerCase()}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                onClick={() => setLinkDealModalCall(call)}
                                                                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-violet-400 bg-violet-500/10 hover:bg-violet-500/20 border border-violet-500/25 transition-all cursor-pointer select-none"
                                                                title="Link this conversation to an active commercial deal"
                                                            >
                                                                <Plus size={11} />
                                                                <span>Link Deal</span>
                                                            </button>
                                                        )}
                                                    </td>

                                                    {/* Column 3: Representative */}
                                                    <td className="py-3 px-4 min-w-[130px]">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold flex-shrink-0"
                                                                style={{ background: "rgba(139,92,246,0.15)", color: "#c4b5fd", border: "1px solid rgba(139,92,246,0.25)" }}>
                                                                {(call.userName || "U")[0].toUpperCase()}
                                                            </div>
                                                            <span className="text-xs font-medium truncate" style={{ color: T.text }} title={call.userName}>
                                                                {call.userName || "Unassigned"}
                                                            </span>
                                                        </div>
                                                    </td>

                                                    {/* Column 4: Moments & Signals */}
                                                    <td className="py-3 px-4 min-w-[190px]">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            {/* Buying Intent */}
                                                            {call.buyingIntent && call.buyingIntent !== "N/A" && (
                                                                <span
                                                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                                                        call.buyingIntent === "High"
                                                                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                                                                            : call.buyingIntent === "Medium"
                                                                            ? "bg-amber-500/10 text-amber-400 border-amber-500/25"
                                                                            : "bg-slate-800/40 text-slate-400 border-slate-700/50"
                                                                    }`}
                                                                >
                                                                    <Flame size={10} className={call.buyingIntent === "High" ? "text-emerald-400" : "text-amber-400"} />
                                                                    <span>{call.buyingIntent} Intent</span>
                                                                </span>
                                                            )}

                                                            {/* Risk Badge */}
                                                            {risk === "high" ? (
                                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                                                                    <ShieldAlert size={10} /> High Risk
                                                                </span>
                                                            ) : risk === "medium" ? (
                                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
                                                                    <ShieldAlert size={10} /> Review
                                                                </span>
                                                            ) : null}

                                                            {/* Objections */}
                                                            {objList.length > 0 && (
                                                                <span className="inline-flex items-center gap-1 text-[11px] text-slate-300" title={`${objList.length} objection(s) recorded`}>
                                                                    <ShieldAlert size={11} className="text-amber-400 flex-shrink-0" />
                                                                    <span>{objList.length} {objList.length === 1 ? "obj" : "objs"}</span>
                                                                    {unresolvedCount > 0 && (
                                                                        <span className="text-[10px] font-semibold text-rose-400">({unresolvedCount} open)</span>
                                                                    )}
                                                                </span>
                                                            )}

                                                            {/* Follow-up flag */}
                                                            {call.outcomeStatus === "Follow Up Required" && (
                                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
                                                                    <ListChecks size={10} /> Follow-up
                                                                </span>
                                                            )}

                                                            {/* AI Next Steps / Commitments */}
                                                            {(() => {
                                                                let actItems = [];
                                                                try {
                                                                    actItems = typeof call.actionItems === "string" ? JSON.parse(call.actionItems) : (call.actionItems || []);
                                                                } catch {}
                                                                if (!Array.isArray(actItems) || actItems.length === 0) return null;
                                                                return (
                                                                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-300" title={`${actItems.length} AI-extracted next step commitment(s)`}>
                                                                        <ListChecks size={11} className="text-blue-400 flex-shrink-0" />
                                                                        <span>{actItems.length} {actItems.length === 1 ? "next step" : "next steps"}</span>
                                                                    </span>
                                                                );
                                                            })()}

                                                            {/* Manager Coaching Status Badge (from single batch lookup) */}
                                                            {call.coachingStatus && (
                                                                <span
                                                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                                                        call.coachingStatus === "COMPLETED"
                                                                            ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                                                                            : call.coachingStatus === "IN_PROGRESS"
                                                                            ? "bg-blue-500/15 border-blue-500/30 text-blue-300"
                                                                            : "bg-amber-500/15 border-amber-500/30 text-amber-300"
                                                                    }`}
                                                                    title={`Manager Coaching: ${call.coachingStatus}${call.coachingActionCount ? ` (${call.coachingActionCount} action${call.coachingActionCount === 1 ? '' : 's'})` : ''}`}
                                                                >
                                                                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                                                                    <span>Coaching: {call.coachingStatus === "IN_PROGRESS" ? "Active" : call.coachingStatus === "COMPLETED" ? "Done" : "Open"}</span>
                                                                </span>
                                                            )}

                                                            {!call.buyingIntent && !risk && objList.length === 0 && call.outcomeStatus !== "Follow Up Required" && (!call.actionItems || call.actionItems === "[]") && !call.coachingStatus && (
                                                                <span className="text-[11px]" style={{ color: T.textFaint }}>—</span>
                                                            )}
                                                        </div>
                                                    </td>

                                                    {/* Column 5: QA Score & Competencies */}
                                                    <td className="py-3 px-4 min-w-[100px]">
                                                        <ScorePill
                                                            score={call.overallScore}
                                                            T={T}
                                                            rowIndex={index}
                                                            breakdown={{
                                                                comm: call.communication,
                                                                res: call.problemResolution,
                                                                prof: call.professionalism,
                                                                sat: call.customerSatisfaction,
                                                            }}
                                                        />
                                                    </td>

                                                    {/* Column 6: Recorded Date */}
                                                    <td className="py-3 px-4 min-w-[95px]">
                                                        <p className="text-xs font-medium" style={{ color: T.text }}>
                                                            {timeAgo(call.createdAt)}
                                                        </p>
                                                        <p className="text-[10px] mt-0.5" style={{ color: T.textFaint }}>
                                                            {call.createdAt ? new Date(call.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""}
                                                        </p>
                                                    </td>

                                                    {/* Column 7: Actions (Restrained Action Cluster & Menu) */}
                                                    <td className="py-3 px-4 text-right min-w-[100px]" onClick={e => e.stopPropagation()}>
                                                        <div className="inline-flex items-center gap-1.5">
                                                            {call.cloudinaryUrl && (
                                                                <MiniAudioPlayer
                                                                    cloudinaryUrl={call.cloudinaryUrl}
                                                                    playingId={playingId}
                                                                    callId={call.id}
                                                                    onPlay={setPlayingId}
                                                                    onStop={() => setPlayingId(null)}
                                                                />
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => setSelectedCallId(call.id)}
                                                                className="p-1.5 rounded-lg border text-slate-400 hover:text-white hover:border-violet-500/50 hover:bg-violet-500/10 transition-colors cursor-pointer"
                                                                style={{ background: T.inputBg, borderColor: T.panelBorder }}
                                                                title="Inspect conversation dossier"
                                                                aria-label={`Inspect evidence for ${formatDisplayTitle(call)}`}
                                                            >
                                                                <ArrowUpRight size={13} />
                                                            </button>

                                                            {/* Dropdown Menu Trigger */}
                                                            <div className="relative inline-block" ref={isActionOpen ? actionMenuRef : null}>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setOpenActionRowId(isActionOpen ? null : call.id)}
                                                                    className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                                                                        isActionOpen
                                                                            ? "bg-violet-600/20 border-violet-500/50 text-violet-300"
                                                                            : "text-slate-400 hover:text-white hover:border-slate-700"
                                                                    }`}
                                                                    style={{ background: T.inputBg, borderColor: T.panelBorder }}
                                                                    title="More actions"
                                                                    aria-label={`More actions for ${formatDisplayTitle(call)}`}
                                                                >
                                                                    <MoreHorizontal size={13} />
                                                                </button>

                                                                {isActionOpen && (
                                                                    <div
                                                                        className="absolute right-0 top-full mt-1 w-48 rounded-xl border p-1 shadow-2xl z-50 text-left backdrop-blur-xl"
                                                                        style={{
                                                                            background: "rgba(15, 23, 42, 0.98)",
                                                                            borderColor: T.panelBorder,
                                                                            boxShadow: "0 16px 36px rgba(0,0,0,0.6)"
                                                                        }}
                                                                    >
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setOpenActionRowId(null);
                                                                                setSelectedCallId(call.id);
                                                                            }}
                                                                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-800/70 cursor-pointer"
                                                                        >
                                                                            <ArrowUpRight size={13} className="text-violet-400" />
                                                                            <span>Inspect Evidence</span>
                                                                        </button>

                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setOpenActionRowId(null);
                                                                                setCoachingModalData({
                                                                                    repId: call.userId,
                                                                                    repName: call.userName,
                                                                                    sourceCallId: call.id,
                                                                                    fileName: call.fileName,
                                                                                    title: `Coach on Call #${call.id} (${formatDisplayTitle(call)})`,
                                                                                    notes: `Conversation evidence: Call #${call.id} scored ${call.overallScore ?? 'N/A'}/100 QA.`
                                                                                });
                                                                            }}
                                                                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
                                                                        >
                                                                            <Target size={13} />
                                                                            <span>Create Coaching Action</span>
                                                                        </button>

                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setOpenActionRowId(null);
                                                                                setLinkDealModalCall(call);
                                                                            }}
                                                                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-800/70 cursor-pointer"
                                                                        >
                                                                            <Link2 size={13} className="text-blue-400" />
                                                                            <span>{call.dealId ? "Change Linked Deal" : "Link Deal"}</span>
                                                                        </button>

                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setOpenActionRowId(null);
                                                                                handleShareLink(call);
                                                                            }}
                                                                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-800/70 cursor-pointer"
                                                                        >
                                                                            <Share2 size={13} className="text-slate-400" />
                                                                            <span>Copy Share Link</span>
                                                                        </button>

                                                                        <div className="my-1 border-t border-slate-800" />

                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setOpenActionRowId(null);
                                                                                setDeleteTarget(call);
                                                                            }}
                                                                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                                                        >
                                                                            <Trash2 size={13} />
                                                                            <span>Delete Conversation</span>
                                                                        </button>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Pagination & Footer Controls */}
                        <div
                            className="px-5 py-3 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs"
                            style={{ borderColor: T.divider, background: "rgba(255,255,255,0.01)" }}
                        >
                            <div className="flex items-center gap-2">
                                <span style={{ color: T.textMuted }}>Rows per page:</span>
                                <select
                                    value={pageSize}
                                    onChange={e => { setPageSize(Number(e.target.value)); setPage(0); }}
                                    className="rounded-md px-2 py-0.5 border text-xs outline-none cursor-pointer"
                                    style={{ background: T.inputBg, borderColor: T.panelBorder, color: T.text }}
                                >
                                    <option value={15}>15</option>
                                    <option value={25}>25</option>
                                    <option value={50}>50</option>
                                </select>
                                <span style={{ color: T.textFaint }}>
                                    Showing {totalCalls > 0 ? page * pageSize + 1 : 0}–{Math.min(totalCalls, (page + 1) * pageSize)} of {totalCalls}
                                </span>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setPage(p => Math.max(0, p - 1))}
                                    disabled={page === 0}
                                    className="p-1.5 rounded-lg border disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-800 transition-colors cursor-pointer"
                                    style={{ background: T.inputBg, borderColor: T.panelBorder, color: T.text }}
                                >
                                    <ChevronLeft size={13} />
                                </button>
                                <span className="font-bold px-2" style={{ color: T.text }}>
                                    Page {page + 1} of {Math.max(1, totalPages)}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                                    disabled={page >= totalPages - 1}
                                    className="p-1.5 rounded-lg border disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-800 transition-colors cursor-pointer"
                                    style={{ background: T.inputBg, borderColor: T.panelBorder, color: T.text }}
                                >
                                    <ChevronRight size={13} />
                                </button>
                            </div>
                        </div>

                    </div>
                </main>
            </div>

            {/* ── IN-CONTEXT EVIDENCE INSPECTION DRAWER ── */}
            {selectedCallId && (
                <ConversationEvidenceDrawer
                    callId={selectedCallId}
                    isOpen={!!selectedCallId}
                    onClose={() => setSelectedCallId(null)}
                    companySlug={companySlug}
                    T={T}
                    onLinkDeal={(callItem) => setLinkDealModalCall(callItem)}
                    onCreateCoachingAction={(prefill) => {
                        setCoachingModalData(prefill);
                    }}
                    onCallDeleted={deletedId => {
                        setCalls(prev => prev.filter(c => c.id !== deletedId));
                        setSelectedCallId(null);
                        fetchSummary();
                    }}
                />
            )}

            {/* ── CREATE COACHING ACTION MODAL ── */}
            {coachingModalData && (
                <CreateCoachingActionModal
                    initialData={coachingModalData}
                    onClose={() => setCoachingModalData(null)}
                    onSuccess={(newAction) => {
                        setToast({ message: "Coaching action created successfully", type: "success" });
                        if (coachingModalData?.sourceCallId) {
                            setCalls(prev => prev.map(c => c.id === coachingModalData.sourceCallId ? {
                                ...c,
                                coachingStatus: c.coachingStatus || "OPEN",
                                coachingActionCount: (c.coachingActionCount || 0) + 1
                            } : c));
                        }
                        setCoachingModalData(null);
                    }}
                    T={T}
                />
            )}

            {/* ── LINK DEAL MODAL ── */}
            {linkDealModalCall && (
                <LinkDealModal
                    call={linkDealModalCall}
                    onClose={() => setLinkDealModalCall(null)}
                    onSuccess={(linkedDeal) => {
                        setToast({ message: `Deal "${linkedDeal.dealName || 'Untitled'}" linked successfully`, type: "success" });
                        setCalls(prev => prev.map(c => c.id === linkDealModalCall.id ? {
                            ...c,
                            dealId: linkedDeal.id,
                            dealName: linkedDeal.dealName,
                            dealValue: linkedDeal.dealValue,
                            dealStage: linkedDeal.dealStage,
                            accountName: linkedDeal.accountName
                        } : c));
                        setLinkDealModalCall(null);
                    }}
                    T={T}
                />
            )}

            {/* ── SAVE WORKING VIEW MODAL ── */}
            <SaveViewModal
                isOpen={saveViewModalOpen}
                onClose={() => setSaveViewModalOpen(false)}
                onSave={handleSaveCurrentView}
                T={T}
            />

            {/* Delete Confirmation Modal */}
            {deleteTarget && (
                <DeleteModal
                    T={T}
                    callName={formatDisplayTitle(deleteTarget)}
                    onConfirm={confirmDelete}
                    onCancel={() => setDeleteTarget(null)}
                />
            )}

            {/* Toast Feedback */}
            {toast && <Toast message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />}

            <style>{`
                @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
                @keyframes slideUp { from { transform: translateY(24px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
                .line-clamp-1 { display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }
            `}</style>
        </div>
    );
}
