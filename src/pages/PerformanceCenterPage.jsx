import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import api, { getUser } from "../services/api.js";
import { logoutAndRedirect } from "../components/ProtectedRoute";
import logo from "../assets/CONVEXA_AI_logo.png";
import { Sidebar } from "../components/Sidebar.jsx";
import ConversationEvidenceDrawer from "../components/ConversationEvidenceDrawer.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import {
    Trophy, Target, Users, TrendingUp, TrendingDown, Minus, ArrowRight,
    ArrowUp, ArrowDown, Award, Sparkles, CheckCircle2, AlertTriangle,
    Search, Filter, Clock, ExternalLink, RefreshCw, Briefcase, Zap,
    AlertCircle, Quote, Info, ChevronRight, X, PhoneCall, ShieldAlert,
    BarChart3, MessageSquare, Check, Eye, HelpCircle, Layers, Flame,
    Sun, Moon, Menu, Calendar, Star, ChevronDown, UserCheck, SlidersHorizontal,
    Crown, Medal, ArrowUpRight, ArrowDownRight, Shield, Smile,
    Plus, Play, CheckSquare, FileText, CheckCheck, ClipboardList, RotateCcw
} from "lucide-react";

/* ─────────────────────────────────────────────────────────────────────────────
 * Convexa AI — Enterprise Sales Performance Operating System
 *
 * Information Hierarchy & Operational Architecture:
 * 1. Performance Header & Compact Status Strip (Team QA vs Target, Coverage, Coaching, Audit)
 * 2. Rep Performance Hero Workspace:
 *    - Left: Filterable/Searchable Rep Performance Leaderboard (Dominant Visual Anchor)
 *    - Right: Synchronized Employee Performance Dossier (Sticky Inspector)
 * 3. Team Performance Distribution & Benchmark Analysis (<Coach, Coach-Target, Target-90, 90+)
 * 4. The Signature Convexa Performance Matrix (Rep × Competency Heat Grid)
 * 5. Operational Coaching Priority Queue & Manager Action Rail (2:1 Grid)
 * 6. Temporal Performance Trends (Area Chart with Configurable Benchmark Reference)
 * 7. QA Audit Queue (Critical Conversations Work Queue)
 * ───────────────────────────────────────────────────────────────────────────── */

const VALID_RANGES = ["7d", "30d", "90d", "all"];

const COMPANY_QA_TARGET_TOOLTIP =
    "Company QA Target is the company-wide QA benchmark configured by an Owner/Admin. Performance Center uses it to compare team and representative QA performance. You can configure this in Company Settings → Performance Benchmarks.";

function getPerformanceTier(score, thresholds = null, rank = null) {
    const s = Number(score) || 0;
    const target = thresholds?.qaTargetBenchmark ?? 80.0;
    const coachThresh = thresholds?.coachingThreshold ?? 70.0;
    const monThresh = thresholds?.monitorThreshold ?? 80.0;

    if (rank === 1 && s >= target) {
        return { label: "Top Performer", color: "#34d399", textClass: "text-emerald-400", bgClass: "bg-emerald-500/15", borderClass: "border-emerald-500/30", ringClass: "ring-emerald-500/40" };
    }
    if (s >= target) {
        return { label: "Above Target", color: "#34d399", textClass: "text-emerald-400", bgClass: "bg-emerald-500/10", borderClass: "border-emerald-500/20", ringClass: "ring-emerald-500/30" };
    }
    if (s >= coachThresh) {
        return { label: "Monitor", color: "#fbbf24", textClass: "text-amber-400", bgClass: "bg-amber-500/15", borderClass: "border-amber-500/30", ringClass: "ring-amber-500/30" };
    }
    return { label: "Coaching Needed", color: "#f87171", textClass: "text-rose-400", bgClass: "bg-rose-500/15", borderClass: "border-rose-500/30", ringClass: "ring-rose-500/30" };
}

/**
 * Normalizes strengths, focus areas, and transcript observations into clean, human-readable strings.
 * Eliminates JSON array formatting, bracket leaks, escaped quotes, and handles natural text wrapping.
 */
export function normalizeTextList(value) {
    if (!value) return [];

    if (Array.isArray(value)) {
        return value
            .flatMap(item => normalizeTextList(item))
            .filter(item => typeof item === "string" && item.trim().length > 0);
    }

    if (typeof value !== "string") {
        return [String(value).trim()];
    }

    let str = value.trim();
    if (!str) return [];

    // Parse JSON array string if enclosed in brackets
    if (str.startsWith("[") && str.endsWith("]")) {
        try {
            const parsed = JSON.parse(str);
            if (Array.isArray(parsed)) {
                return parsed
                    .flatMap(item => normalizeTextList(item))
                    .filter(item => typeof item === "string" && item.trim().length > 0);
            }
        } catch (e) {
            str = str.slice(1, -1).trim();
        }
    }

    const cleanItem = (s) => {
        if (!s) return "";
        let cleaned = String(s).trim();
        while (cleaned.startsWith("[") || cleaned.startsWith('"') || cleaned.startsWith("'") || cleaned.startsWith("`")) {
            cleaned = cleaned.slice(1).trim();
        }
        while (cleaned.endsWith("]") || cleaned.endsWith('"') || cleaned.endsWith("'") || cleaned.endsWith("`")) {
            cleaned = cleaned.slice(0, -1).trim();
        }
        return cleaned.replace(/\\"/g, '"').replace(/\\'/g, "'").trim();
    };

    if (str.includes("\n") || str.includes(";")) {
        return str
            .split(/[\r\n]+|;+/)
            .map(cleanItem)
            .filter(s => s.length > 0);
    }

    if (str.includes('", "') || str.includes('","') || str.includes("', '") || str.includes("','")) {
        return str
            .split(/(?:",\s*"|',\s*')/)
            .map(cleanItem)
            .filter(s => s.length > 0);
    }

    const singleCleaned = cleanItem(str);
    return singleCleaned ? [singleCleaned] : [];
}

function Panel({ children, className = "", style = {}, id, T }) {
    return (
        <div
            id={id}
            className={`rounded-xl p-4 sm:p-4.5 transition-all ${className}`}
            style={{ background: T.panel, border: `1px solid ${T.panelBorder}`, ...style }}
        >
            {children}
        </div>
    );
}

function SectionHeading({ title, subtitle, right, T }) {
    return (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-3 border-b" style={{ borderColor: T.panelBorder }}>
            <div>
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
                    {title}
                </h2>
                {subtitle && (
                    <p className="text-xs font-medium mt-0.5" style={{ color: T.textMuted }}>
                        {subtitle}
                    </p>
                )}
            </div>
            {right && <div className="flex-shrink-0">{right}</div>}
        </div>
    );
}

function Skeleton({ className = "", T }) {
    return (
        <div
            className={`rounded-lg ${className}`}
            style={{
                background: `linear-gradient(90deg, transparent 25%, ${T.panelHover} 50%, transparent 75%)`,
                backgroundSize: "200% 100%",
                animation: "shimmer 1.5s infinite",
            }}
        />
    );
}

/**
 * RepresentativeScopeSelector — Enterprise-grade searchable scope popover.
 * Provides instant switching between whole-team ("All Sales Reps · N") and
 * individual representative drilldown scopes, with name/email search, rank badges,
 * and keyboard navigation.
 */
function RepresentativeScopeSelector({
    members = [],
    totalRepCount = 0,
    selectedEmployeeId = "",
    onSelectEmployee,
    scopedRep = null,
    selectedMemberName = null,
    leaderboard = [],
    T,
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const containerRef = useRef(null);
    const searchInputRef = useRef(null);

    // Build fast lookup for leaderboard metrics (rank, overallScore, etc.)
    const leaderboardMap = useMemo(() => {
        const map = new Map();
        (leaderboard || []).forEach(r => {
            if (r?.repId != null) {
                map.set(String(r.repId), r);
            }
        });
        return map;
    }, [leaderboard]);

    // Filter members by search query (name, email, role)
    const filteredMembers = useMemo(() => {
        if (!searchQuery.trim()) return members;
        const q = searchQuery.toLowerCase().trim();
        return members.filter(m => {
            const name = (m.name || "").toLowerCase();
            const email = (m.email || "").toLowerCase();
            const role = (m.role || "").toLowerCase();
            return name.includes(q) || email.includes(q) || role.includes(q);
        });
    }, [members, searchQuery]);

    // Handle open/close autofocus and outside clicks
    useEffect(() => {
        if (isOpen) {
            const timer = setTimeout(() => {
                searchInputRef.current?.focus();
            }, 60);
            return () => clearTimeout(timer);
        } else {
            setSearchQuery("");
        }
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const handleClickOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };
        const handleKeyDown = (e) => {
            if (e.key === "Escape") {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen]);

    const isIndividualMode = Boolean(selectedEmployeeId);
    const repName = scopedRep?.repName || selectedMemberName || "Representative";

    return (
        <div className="relative" ref={containerRef}>
            {/* Trigger Button */}
            <button
                type="button"
                onClick={() => setIsOpen(prev => !prev)}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer select-none"
                style={{
                    background: isOpen ? T.panelHover : T.panel,
                    borderColor: isOpen ? (T.isDark ? "rgba(59,130,246,0.6)" : "#60a5fa") : T.panelBorder,
                    color: T.text,
                    boxShadow: isOpen ? (T.isDark ? "0 0 0 1px rgba(59,130,246,0.25)" : "0 0 0 1px #bfdbfe") : "none",
                }}
                title={isIndividualMode ? `Scope: ${repName}` : "Scope: Entire Sales Team"}
            >
                {!isIndividualMode ? (
                    <>
                        <Users size={13} className="text-blue-400 flex-shrink-0" />
                        <span className="font-bold truncate" style={{ color: T.text }}>
                            All Sales Reps
                        </span>
                        <span style={{ color: T.textFaint }}>·</span>
                        <span
                            className="text-[10px] font-mono px-1.5 py-0.5 rounded font-bold"
                            style={{
                                background: T.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                                color: T.textMuted
                            }}
                        >
                            {totalRepCount}
                        </span>
                    </>
                ) : (
                    <>
                        <div
                            className="w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-black flex-shrink-0"
                            style={{
                                background: "rgba(59,130,246,0.2)",
                                color: "#60a5fa",
                                border: "1px solid rgba(59,130,246,0.4)"
                            }}
                        >
                            {repName.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-bold truncate max-w-[100px] sm:max-w-[140px]" style={{ color: T.text }}>
                            {repName}
                        </span>
                        {scopedRep?.rank != null ? (
                            <span
                                className="text-[10px] font-mono px-1.5 py-0.5 rounded font-black flex-shrink-0"
                                style={{
                                    background: "rgba(16,185,129,0.15)",
                                    color: "#34d399",
                                    border: "1px solid rgba(16,185,129,0.3)"
                                }}
                            >
                                #{scopedRep.rank}
                            </span>
                        ) : scopedRep?.overallScore != null ? (
                            <span
                                className="text-[10px] font-mono px-1.5 py-0.5 rounded font-black flex-shrink-0"
                                style={{
                                    background: "rgba(59,130,246,0.15)",
                                    color: "#60a5fa",
                                    border: "1px solid rgba(59,130,246,0.3)"
                                }}
                            >
                                QA {scopedRep.overallScore}%
                            </span>
                        ) : null}
                    </>
                )}
                <ChevronDown
                    size={12}
                    className={`transition-transform duration-200 flex-shrink-0 ${isOpen ? "rotate-180" : ""}`}
                    style={{ color: T.textFaint }}
                />
            </button>

            {/* Bounded Popover Dropdown Panel */}
            {isOpen && (
                <div
                    className="absolute top-full mt-1.5 right-0 sm:left-0 z-50 w-72 sm:w-80 rounded-xl border shadow-2xl overflow-hidden backdrop-blur-xl animate-in fade-in zoom-in-95 duration-100"
                    style={{
                        background: T.popoverBg,
                        borderColor: T.popoverBorder,
                        boxShadow: T.popoverShadow
                    }}
                >
                    {/* Search Input Bar */}
                    <div className="p-2 border-b" style={{ borderColor: T.divider }}>
                        <div className="relative flex items-center">
                            <Search size={13} className="absolute left-2.5 pointer-events-none" style={{ color: T.textFaint }} />
                            <input
                                ref={searchInputRef}
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search representatives..."
                                className="w-full text-xs pl-8 pr-7 py-1.5 rounded-lg border outline-none font-medium transition-all"
                                style={{
                                    background: T.inputBg,
                                    borderColor: T.panelBorder,
                                    color: T.text
                                }}
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchQuery("");
                                        searchInputRef.current?.focus();
                                    }}
                                    className="absolute right-2 p-0.5 rounded hover:opacity-80 transition-opacity cursor-pointer"
                                    style={{ color: T.textFaint }}
                                    title="Clear search"
                                >
                                    <X size={12} />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Top Pinned Action: All Sales Reps (Whole Team Scope) */}
                    {(!searchQuery || "all sales representatives team".includes(searchQuery.toLowerCase())) && (
                        <div className="p-1 border-b" style={{ borderColor: T.divider }}>
                            <button
                                type="button"
                                onClick={() => {
                                    onSelectEmployee("");
                                    setIsOpen(false);
                                }}
                                className="w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2.5 transition-colors cursor-pointer"
                                style={{
                                    background: !isIndividualMode
                                        ? (T.isDark ? "rgba(59,130,246,0.15)" : "rgba(59,130,246,0.1)")
                                        : "transparent"
                                }}
                                onMouseEnter={e => {
                                    if (isIndividualMode) e.currentTarget.style.background = T.panelHover;
                                }}
                                onMouseLeave={e => {
                                    if (isIndividualMode) e.currentTarget.style.background = "transparent";
                                }}
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div
                                        className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                                        style={{
                                            background: !isIndividualMode
                                                ? "rgba(59,130,246,0.2)"
                                                : (T.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)"),
                                            border: `1px solid ${!isIndividualMode ? "rgba(59,130,246,0.4)" : T.panelBorder}`
                                        }}
                                    >
                                        <Users size={14} style={{ color: !isIndividualMode ? "#60a5fa" : T.textMuted }} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            <span
                                                className="text-xs font-bold truncate"
                                                style={{ color: !isIndividualMode ? "#60a5fa" : T.text }}
                                            >
                                                All Sales Reps
                                            </span>
                                            <span
                                                className="text-[10px] font-mono px-1.5 py-0.2 rounded font-bold"
                                                style={{
                                                    background: T.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                                                    color: T.textMuted
                                                }}
                                            >
                                                {totalRepCount}
                                            </span>
                                        </div>
                                        <span className="text-[10px] truncate block" style={{ color: T.textFaint }}>
                                            Entire authorized sales team
                                        </span>
                                    </div>
                                </div>
                                {!isIndividualMode && (
                                    <Check size={14} className="text-blue-400 flex-shrink-0" />
                                )}
                            </button>
                        </div>
                    )}

                    {/* Section Header */}
                    <div
                        className="px-3 py-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider select-none"
                        style={{
                            background: T.panelHover,
                            color: T.textFaint
                        }}
                    >
                        <span>Representatives ({filteredMembers.length})</span>
                        {searchQuery && <span className="normal-case font-normal text-[10px]">Filtered</span>}
                    </div>

                    {/* Scrollable Representatives List */}
                    <div className="max-h-60 sm:max-h-68 overflow-y-auto p-1 divide-y divide-transparent">
                        {filteredMembers.length === 0 ? (
                            <div className="py-6 px-4 text-center">
                                <p className="text-xs font-semibold" style={{ color: T.textMuted }}>
                                    {members.length === 0 ? "Loading representatives..." : "No representatives found"}
                                </p>
                                <p className="text-[10px] mt-0.5 truncate max-w-[200px] mx-auto" style={{ color: T.textFaint }}>
                                    {members.length === 0 ? "Fetching authorized members" : `No matches for "${searchQuery}"`}
                                </p>
                            </div>
                        ) : (
                            filteredMembers.map(m => {
                                const isSelected = String(selectedEmployeeId) === String(m.id);
                                const repInfo = leaderboardMap.get(String(m.id));
                                const displayName = m.name || m.email || `User #${m.id}`;
                                const subtitle = m.name ? m.email : (m.role || "Sales Rep");
                                const initial = (displayName.charAt(0) || "U").toUpperCase();

                                return (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => {
                                            onSelectEmployee(String(m.id));
                                            setIsOpen(false);
                                        }}
                                        className="w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer group mb-0.5"
                                        style={{
                                            background: isSelected
                                                ? (T.isDark ? "rgba(59,130,246,0.15)" : "rgba(59,130,246,0.1)")
                                                : "transparent"
                                        }}
                                        onMouseEnter={e => {
                                            if (!isSelected) e.currentTarget.style.background = T.panelHover;
                                        }}
                                        onMouseLeave={e => {
                                            if (!isSelected) e.currentTarget.style.background = "transparent";
                                        }}
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div
                                                className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0"
                                                style={{
                                                    background: isSelected
                                                        ? "rgba(59,130,246,0.25)"
                                                        : (T.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)"),
                                                    color: isSelected ? "#60a5fa" : T.text,
                                                    border: `1px solid ${isSelected ? "rgba(59,130,246,0.4)" : T.panelBorder}`
                                                }}
                                            >
                                                {initial}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5">
                                                    <span
                                                        className={`text-xs truncate max-w-[130px] sm:max-w-[150px] ${isSelected ? "font-bold text-blue-400" : "font-medium"}`}
                                                        style={{ color: isSelected ? undefined : T.text }}
                                                    >
                                                        {displayName}
                                                    </span>
                                                </div>
                                                <span
                                                    className="text-[10px] truncate max-w-[130px] sm:max-w-[150px] block"
                                                    style={{ color: T.textFaint }}
                                                >
                                                    {subtitle}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-1.5 flex-shrink-0">
                                            {repInfo?.rank != null && (
                                                <span
                                                    className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded"
                                                    style={{
                                                        background: T.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                                                        color: T.textMuted
                                                    }}
                                                >
                                                    #{repInfo.rank}
                                                </span>
                                            )}
                                            {repInfo?.overallScore != null && (
                                                <span className="text-[10px] font-mono font-black text-emerald-400">
                                                    {repInfo.overallScore}%
                                                </span>
                                            )}
                                            {isSelected && (
                                                <Check size={13} className="text-blue-400 ml-0.5" />
                                            )}
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default function PerformanceCenterPage() {
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const [searchParams, setSearchParams] = useSearchParams();
    const location = useLocation();
    const navigate = useNavigate();
    const user = getUser();
    const companySlug = user?.companySlug || "default";
    const isExecutiveOrAdmin = user?.role === "OWNER" || user?.role === "ADMIN" || user?.role === "MANAGER";

    // 1. Initial Range & Rep filter from URL -> sessionStorage fallback -> default
    const [range, setRange] = useState(() => {
        const paramRange = searchParams.get("range");
        if (paramRange && VALID_RANGES.includes(paramRange.toLowerCase())) {
            return paramRange.toLowerCase();
        }
        try {
            const saved = sessionStorage.getItem(`perf_center_range_${companySlug}`);
            if (saved && VALID_RANGES.includes(saved.toLowerCase())) {
                return saved.toLowerCase();
            }
        } catch (e) {}
        return "30d";
    });

    const [selectedEmployeeId, setSelectedEmployeeId] = useState(() => {
        const paramEmp = searchParams.get("employeeId") || searchParams.get("employee");
        if (paramEmp !== null && paramEmp !== undefined && paramEmp !== "") {
            return String(paramEmp);
        }
        try {
            const saved = sessionStorage.getItem(`perf_center_employee_${companySlug}`);
            if (saved) return String(saved);
        } catch (e) {}
        return "";
    });

    // Leaderboard interactive controls: search, status filter, sorting
    const [searchRep, setSearchRep] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL"); // ALL, COACHING_NEEDED, MONITOR, ON_TRACK
    const [sortBy, setSortBy] = useState("rank"); // rank, qa_desc, qa_asc, calls_desc, trend_desc

    // Synchronized active rep for persistent side-by-side dossier
    const [activeRepId, setActiveRepId] = useState(null);

    const [performanceData, setPerformanceData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [members, setMembers] = useState([]);
    const [evidenceModal, setEvidenceModal] = useState(null);
    const [drilldownRep, setDrilldownRep] = useState(null);
    const [activeTrendTab, setActiveTrendTab] = useState("overallScore");

    // Phase 3: Operational Coaching Actions & Paginated Evidence Drawer
    const [coachingActions, setCoachingActions] = useState([]);
    const [loadingCoachingActions, setLoadingCoachingActions] = useState(false);
    const [createActionModal, setCreateActionModal] = useState(null);
    const [allEvidenceDrawer, setAllEvidenceDrawer] = useState(null);
    const [loadingMoreEvidence, setLoadingMoreEvidence] = useState(false);
    const [coachingTab, setCoachingTab] = useState("actions"); // "actions" or "telemetry"
    const [showCompleted, setShowCompleted] = useState(false);
    // Phase 5A: In-Context Conversation Evidence Drawer
    const [selectedEvidenceCall, setSelectedEvidenceCall] = useState(null);

    // Phase 5C-P0: Contextual Coaching Intelligence (Deterministic Patterns & Grounded Recommendations)
    const [contextualIntelligence, setContextualIntelligence] = useState(null);
    const [loadingContextualIntelligence, setLoadingContextualIntelligence] = useState(false);
    const [contextualError, setContextualError] = useState(null);

    // Phase 5C-P1: Closed-Loop Coaching Measurement Evidence Modal
    const [measurementEvidenceModal, setMeasurementEvidenceModal] = useState(null);

    // Filtered coaching action memoized lists (Active Actions = OPEN + IN_PROGRESS only)
    const activeActions = useMemo(() => {
        return coachingActions.filter(a => a.status === "OPEN" || a.status === "IN_PROGRESS");
    }, [coachingActions]);

    const completedActions = useMemo(() => {
        return coachingActions.filter(a => a.status === "COMPLETED");
    }, [coachingActions]);

    // Representative-scoped coaching actions
    const repActiveActions = useMemo(() => {
        if (!selectedEmployeeId) return activeActions;
        return activeActions.filter(a => String(a.repId) === String(selectedEmployeeId));
    }, [activeActions, selectedEmployeeId]);

    const repCompletedActions = useMemo(() => {
        if (!selectedEmployeeId) return completedActions;
        return completedActions.filter(a => String(a.repId) === String(selectedEmployeeId));
    }, [completedActions, selectedEmployeeId]);

    const { themeMode, toggleTheme, T } = useTheme();

    // 2. Initial URL synchronization on mount
    useEffect(() => {
        const currentRange = searchParams.get("range");
        const currentEmp = searchParams.get("employeeId") || searchParams.get("employee") || "";

        if (currentRange !== range || currentEmp !== selectedEmployeeId) {
            const next = new URLSearchParams(searchParams);
            next.set("range", range);
            if (selectedEmployeeId) {
                next.set("employeeId", selectedEmployeeId);
                next.set("scope", "rep");
            } else {
                next.delete("employeeId");
                next.delete("employee");
                next.set("scope", "company");
            }
            setSearchParams(next, { replace: true });
        }
    }, []);

    // 3. Synchronize state when browser Back / Forward buttons are pressed
    useEffect(() => {
        const urlRange = searchParams.get("range");
        const urlEmp = searchParams.get("employeeId") || searchParams.get("employee") || "";

        if (urlRange && VALID_RANGES.includes(urlRange.toLowerCase()) && urlRange.toLowerCase() !== range) {
            setRange(urlRange.toLowerCase());
            try {
                sessionStorage.setItem(`perf_center_range_${companySlug}`, urlRange.toLowerCase());
            } catch (e) {}
        }

        if (urlEmp !== selectedEmployeeId) {
            setSelectedEmployeeId(urlEmp);
            try {
                sessionStorage.setItem(`perf_center_employee_${companySlug}`, urlEmp);
            } catch (e) {}
        }
    }, [searchParams, companySlug]);

    // 4. User interaction handlers
    const handleRangeChange = (newRange) => {
        const normalized = VALID_RANGES.includes(newRange) ? newRange : "30d";
        setRange(normalized);
        try {
            sessionStorage.setItem(`perf_center_range_${companySlug}`, normalized);
            sessionStorage.setItem(`perf_center_scroll_${companySlug}`, "0");
        } catch (e) {}
        const next = new URLSearchParams(searchParams);
        next.set("range", normalized);
        if (selectedEmployeeId) {
            next.set("employeeId", selectedEmployeeId);
            next.set("scope", "rep");
        } else {
            next.delete("employeeId");
            next.delete("employee");
            next.set("scope", "company");
        }
        setSearchParams(next, { replace: true });
    };

    const handleEmployeeChange = (empId) => {
        const normalizedId = empId || "";
        setSelectedEmployeeId(normalizedId);
        try {
            sessionStorage.setItem(`perf_center_employee_${companySlug}`, normalizedId);
        } catch (e) {}
        const next = new URLSearchParams(searchParams);
        next.set("range", range);
        if (normalizedId) {
            next.set("employeeId", normalizedId);
            next.set("scope", "rep");
        } else {
            next.delete("employeeId");
            next.delete("employee");
            next.set("scope", "company");
        }
        setSearchParams(next, { replace: true });
    };

    // 5. Scroll preservation & restoration
    useEffect(() => {
        const handleScroll = () => {
            try {
                sessionStorage.setItem(`perf_center_scroll_${companySlug}`, window.scrollY.toString());
            } catch (e) {}
        };
        window.addEventListener("scroll", handleScroll, { passive: true });
        return () => window.removeEventListener("scroll", handleScroll);
    }, [companySlug]);

    const scrollRestoredRef = useRef(false);
    useEffect(() => {
        if (!loading && !scrollRestoredRef.current) {
            try {
                const savedScroll = sessionStorage.getItem(`perf_center_scroll_${companySlug}`);
                if (savedScroll && Number(savedScroll) > 0) {
                    setTimeout(() => {
                        window.scrollTo({ top: Number(savedScroll), behavior: "instant" });
                    }, 60);
                }
            } catch (e) {}
            scrollRestoredRef.current = true;
        }
    }, [loading, companySlug]);

    // 6. Fetch members for Rep filter
    useEffect(() => {
        if (!isExecutiveOrAdmin) return;
        api.get("/api/company/employees")
            .then(res => {
                if (Array.isArray(res.data) && res.data.length > 0) {
                    setMembers(res.data);
                } else {
                    // Fallback to /api/company/members if employees returns empty
                    api.get("/api/company/members?size=500")
                        .then(mRes => {
                            if (Array.isArray(mRes.data)) setMembers(mRes.data);
                            else if (mRes.data?.content && Array.isArray(mRes.data.content)) setMembers(mRes.data.content);
                        })
                        .catch(() => {});
                }
            })
            .catch(() => {
                api.get("/api/company/members?size=500")
                    .then(res => {
                        if (Array.isArray(res.data)) setMembers(res.data);
                        else if (res.data?.content && Array.isArray(res.data.content)) setMembers(res.data.content);
                    })
                    .catch(() => {});
            });
    }, [isExecutiveOrAdmin]);

    // 7. Fetch Performance Center Data
    const fetchPerformanceData = useCallback(async (r, empId) => {
        setLoading(true);
        setError(null);
        try {
            let url = `/api/performance-center?range=${r}`;
            if (empId) url += `&employeeId=${empId}`;
            const res = await api.get(url);
            setPerformanceData(res.data);
            if (res.data?.repDrilldown) {
                setDrilldownRep(res.data.repDrilldown);
            }
        } catch (err) {
            console.error("Failed to load performance center data:", err);
            setError("Unable to load sales performance data right now. Please try again.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchPerformanceData(range, selectedEmployeeId);
    }, [range, selectedEmployeeId, fetchPerformanceData]);

    // Escape key closes modals
    useEffect(() => {
        if (!evidenceModal && !drilldownRep && !createActionModal && !allEvidenceDrawer && !selectedEvidenceCall) return;
        const onKeyDown = (e) => {
            if (e.key === "Escape") {
                setEvidenceModal(null);
                setDrilldownRep(null);
                setCreateActionModal(null);
                setAllEvidenceDrawer(null);
                setSelectedEvidenceCall(null);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [evidenceModal, drilldownRep, createActionModal, allEvidenceDrawer, selectedEvidenceCall]);

    // Phase 3: Operational Coaching Actions API integration
    const fetchCoachingActions = useCallback(async () => {
        try {
            setLoadingCoachingActions(true);
            const res = await api.get("/api/coaching-actions");
            setCoachingActions(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            console.error("Failed to load coaching actions", e);
        } finally {
            setLoadingCoachingActions(false);
        }
    }, []);

    useEffect(() => {
        fetchCoachingActions();
    }, [fetchCoachingActions]);

    // Phase 5C-P0: Fetch contextual coaching intelligence for selected representative and range
    useEffect(() => {
        if (!selectedEmployeeId) {
            setContextualIntelligence(null);
            setLoadingContextualIntelligence(false);
            setContextualError(null);
            return;
        }

        let isMounted = true;
        setLoadingContextualIntelligence(true);
        setContextualError(null);

        api.get(`/api/performance-center/rep/${selectedEmployeeId}/intelligence`, {
            params: { range }
        })
            .then(res => {
                if (isMounted) {
                    setContextualIntelligence(res.data);
                }
            })
            .catch(err => {
                if (isMounted) {
                    console.error("Failed to load rep contextual intelligence:", err);
                    setContextualError("Contextual intelligence unavailable for this range.");
                }
            })
            .finally(() => {
                if (isMounted) {
                    setLoadingContextualIntelligence(false);
                }
            });

        return () => {
            isMounted = false;
        };
    }, [selectedEmployeeId, range]);

    const handleCreateCoachingAction = async (payload) => {
        await api.post("/api/coaching-actions", payload);
        setCreateActionModal(null);
        await fetchCoachingActions();
    };

    const handleUpdateActionStatus = async (actionId, newStatus) => {
        try {
            await api.patch(`/api/coaching-actions/${actionId}`, { status: newStatus });
            await fetchCoachingActions();
        } catch (e) {
            console.error("Failed to update coaching action", e);
        }
    };

    // Phase 3: Paginated Evidence Drawer Integration
    const handleOpenAllEvidence = async (repId, dimensionKey, dimensionName, repName) => {
        try {
            setLoadingMoreEvidence(true);
            const res = await api.get("/api/performance-center/evidence", {
                params: {
                    repId,
                    dimensionKey: dimensionKey || "overall",
                    range,
                    page: 0,
                    size: 10
                }
            });
            setAllEvidenceDrawer({
                repId,
                repName,
                dimensionKey: dimensionKey || "overall",
                dimensionName: dimensionName || "Overall QA",
                page: 0,
                hasMore: res.data.hasMore,
                totalEligibleCalls: res.data.totalEligibleCalls,
                totalQualifyingCalls: res.data.totalQualifyingCalls,
                repScore: res.data.repScore,
                teamAvg: res.data.teamAvg,
                delta: res.data.delta,
                calls: res.data.calls || []
            });
        } catch (err) {
            console.error("Failed to fetch evidence list", err);
        } finally {
            setLoadingMoreEvidence(false);
        }
    };

    const handleLoadMoreEvidence = async () => {
        if (!allEvidenceDrawer || !allEvidenceDrawer.hasMore || loadingMoreEvidence) return;
        try {
            setLoadingMoreEvidence(true);
            const nextPage = allEvidenceDrawer.page + 1;
            const res = await api.get("/api/performance-center/evidence", {
                params: {
                    repId: allEvidenceDrawer.repId,
                    dimensionKey: allEvidenceDrawer.dimensionKey,
                    range,
                    page: nextPage,
                    size: 10
                }
            });
            setAllEvidenceDrawer(prev => ({
                ...prev,
                page: nextPage,
                hasMore: res.data.hasMore,
                calls: [...prev.calls, ...(res.data.calls || [])]
            }));
        } catch (err) {
            console.error("Failed to load more evidence", err);
        } finally {
            setLoadingMoreEvidence(false);
        }
    };

    const handleLogout = () => logoutAndRedirect();

    const overview = performanceData?.teamOverview;
    const totalCalls = overview?.totalCallsAnalyzed ?? 0;
    const isLowSample = overview?.isLowSampleSize ?? false;
    const rangeLabel = range === "7d" ? "Last 7 Days" : range === "30d" ? "Last 30 Days" : range === "90d" ? "Last 90 Days" : "All Time";

    // Phase 4: Dynamic Enterprise Benchmarks from company configuration
    const benchmarks = performanceData?.benchmarks || {
        qaTargetBenchmark: 80.0,
        coachingThreshold: 70.0,
        monitorThreshold: 80.0
    };
    const targetBenchmark = benchmarks.qaTargetBenchmark ?? 80.0;
    const coachingThreshold = benchmarks.coachingThreshold ?? 70.0;
    const monitorThreshold = benchmarks.monitorThreshold ?? 80.0;

    const selectedMemberName = useMemo(() => {
        if (!selectedEmployeeId) return null;
        const m = members.find(mem => String(mem.id) === String(selectedEmployeeId));
        return m?.name || m?.email || "Selected Representative";
    }, [members, selectedEmployeeId]);

    const isIndividualMode = Boolean(selectedEmployeeId);
    const scopedRep = useMemo(() => {
        if (!isIndividualMode) return null;
        return performanceData?.leaderboard?.find(r => String(r.repId) === String(selectedEmployeeId)) || performanceData?.leaderboard?.[0] || null;
    }, [isIndividualMode, selectedEmployeeId, performanceData?.leaderboard]);

    const deltaVsTeam = useMemo(() => {
        if (!scopedRep || overview?.teamQaScore == null) return 0;
        return Math.round((scopedRep.overallScore - overview.teamQaScore) * 10) / 10;
    }, [scopedRep, overview?.teamQaScore]);

    const deltaVsTarget = useMemo(() => {
        if (!scopedRep) return 0;
        return Math.round((scopedRep.overallScore - targetBenchmark) * 10) / 10;
    }, [scopedRep, targetBenchmark]);

    // Compute status counts for leaderboard filter tabs
    const statusCounts = useMemo(() => {
        const list = performanceData?.leaderboard || [];
        let coachingNeeded = 0;
        let monitor = 0;
        let onTrack = 0;
        list.forEach(rep => {
            const s = rep.coachingStatus || (rep.coachingFlag ? "COACHING_NEEDED" : "ON_TRACK");
            if (s === "COACHING_NEEDED") coachingNeeded++;
            else if (s === "MONITOR") monitor++;
            else if (s === "ON_TRACK") onTrack++;
        });
        return {
            all: list.length,
            coachingNeeded,
            monitor,
            onTrack,
        };
    }, [performanceData?.leaderboard]);

    // Filter and Sort Leaderboard
    const filteredAndSortedLeaderboard = useMemo(() => {
        let list = (performanceData?.leaderboard || []).slice();

        // 1. Search filter
        if (searchRep.trim()) {
            const query = searchRep.toLowerCase().trim();
            list = list.filter(rep =>
                (rep.repName && rep.repName.toLowerCase().includes(query)) ||
                (rep.repEmail && rep.repEmail.toLowerCase().includes(query)) ||
                (rep.department && rep.department.toLowerCase().includes(query))
            );
        }

        // 2. Status filter
        if (statusFilter !== "ALL") {
            list = list.filter(rep => {
                const s = rep.coachingStatus || (rep.coachingFlag ? "COACHING_NEEDED" : "ON_TRACK");
                return s === statusFilter;
            });
        }

        // 3. Sorting
        list.sort((a, b) => {
            if (sortBy === "qa_desc") return b.overallScore - a.overallScore;
            if (sortBy === "qa_asc") return a.overallScore - b.overallScore;
            if (sortBy === "calls_desc") return b.callsCount - a.callsCount;
            if (sortBy === "trend_desc") {
                const deltaA = a.scoreDelta ?? 0;
                const deltaB = b.scoreDelta ?? 0;
                return deltaB - deltaA;
            }
            // Default: rank
            return a.rank - b.rank;
        });

        return list;
    }, [performanceData?.leaderboard, searchRep, statusFilter, sortBy]);

    // Authoritative official top 3 representatives for the Executive Podium
    // Strictly independent from table search, status filter, and custom sorting
    const podiumLeaderboard = useMemo(() => {
        const list = (performanceData?.leaderboard || []).slice();
        list.sort((a, b) => {
            if (a.rank != null && b.rank != null && a.rank !== b.rank) {
                return a.rank - b.rank;
            }
            return (b.overallScore || 0) - (a.overallScore || 0);
        });
        return list.slice(0, 3);
    }, [performanceData?.leaderboard]);

    // Synchronize activeRep for the Right Dossier
    useEffect(() => {
        if (!performanceData?.leaderboard?.length) return;

        if (selectedEmployeeId) {
            const match = performanceData.leaderboard.find(r => String(r.repId) === String(selectedEmployeeId));
            if (match) {
                setActiveRepId(match.repId);
                return;
            }
        }

        // Default to #1 rep if not set or invalid
        if (!activeRepId || !performanceData.leaderboard.some(r => r.repId === activeRepId)) {
            setActiveRepId(performanceData.leaderboard[0].repId);
        }
    }, [performanceData?.leaderboard, selectedEmployeeId, activeRepId]);

    // Currently inspected rep object
    const activeRep = useMemo(() => {
        if (!activeRepId || !performanceData?.leaderboard?.length) return null;
        return performanceData.leaderboard.find(r => r.repId === activeRepId) || performanceData.leaderboard[0];
    }, [activeRepId, performanceData?.leaderboard]);

    // Performance Distribution calculations (<coaching, coaching–monitor, monitor–90, 90+)
    const performanceDistribution = useMemo(() => {
        const list = (performanceData?.leaderboard || []).filter(r => r.callsCount > 0);
        const tiers = {
            needsFocus: { key: "needsFocus", label: `< ${coachingThreshold}`, subLabel: "Needs Focus", color: "#f87171", bg: "rgba(239,68,68,0.12)", border: "rgba(239,68,68,0.28)", reps: [] },
            watch: { key: "watch", label: `${coachingThreshold}–${monitorThreshold}`, subLabel: "Watch / Monitor", color: "#fbbf24", bg: "rgba(245,158,11,0.12)", border: "rgba(245,158,11,0.28)", reps: [] },
            onTrack: { key: "onTrack", label: `${monitorThreshold}–90`, subLabel: "On Track", color: "#34d399", bg: "rgba(16,185,129,0.12)", border: "rgba(16,185,129,0.28)", reps: [] },
            strong: { key: "strong", label: "90+", subLabel: "Top Performers", color: "#a78bfa", bg: "rgba(139,92,246,0.12)", border: "rgba(139,92,246,0.28)", reps: [] },
        };

        list.forEach(rep => {
            const score = rep.overallScore ?? 0;
            if (score < coachingThreshold) tiers.needsFocus.reps.push(rep);
            else if (score < monitorThreshold) tiers.watch.reps.push(rep);
            else if (score < 90) tiers.onTrack.reps.push(rep);
            else tiers.strong.reps.push(rep);
        });

        const activeTotal = list.length || 1;
        return {
            tiers: [
                { ...tiers.needsFocus, count: tiers.needsFocus.reps.length, pct: Math.round((tiers.needsFocus.reps.length / activeTotal) * 100) },
                { ...tiers.watch, count: tiers.watch.reps.length, pct: Math.round((tiers.watch.reps.length / activeTotal) * 100) },
                { ...tiers.onTrack, count: tiers.onTrack.reps.length, pct: Math.round((tiers.onTrack.reps.length / activeTotal) * 100) },
                { ...tiers.strong, count: tiers.strong.reps.length, pct: Math.round((tiers.strong.reps.length / activeTotal) * 100) },
            ],
            totalActive: activeTotal,
        };
    }, [performanceData?.leaderboard, coachingThreshold, monitorThreshold]);

    // Coaching Priority Queue
    const coachingQueue = useMemo(() => {
        const list = performanceData?.leaderboard || [];
        return list
            .filter(r => (r.coachingStatus === "COACHING_NEEDED" || r.coachingFlag || r.overallScore < coachingThreshold) && r.callsCount > 0)
            .sort((a, b) => a.overallScore - b.overallScore);
    }, [performanceData?.leaderboard, coachingThreshold]);

    // Custom Tooltip for Trend Chart
    const TrendTooltip = ({ active, payload, label }) => {
        if (!active || !payload || !payload.length) return null;
        const val = payload[0].value;
        const diff = (val - targetBenchmark).toFixed(1);
        const dimLabel = activeTrendTab === "overallScore" ? "Overall QA Score" :
            activeTrendTab === "communication" ? "Communication" :
            activeTrendTab === "problemResolution" ? "Problem Resolution" :
            activeTrendTab === "professionalism" ? "Professionalism" : "Customer Satisfaction";

        return (
            <div className="p-3 rounded-lg border shadow-xl text-xs"
                style={{ background: T.sidebarBg, borderColor: T.panelBorder, color: T.text }}>
                <p className="font-bold text-[11px]" style={{ color: T.textMuted }}>{label}</p>
                <p className="text-[10px] font-semibold text-slate-300 mt-0.5">{dimLabel}</p>
                <div className="flex items-center gap-2 mt-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span className="font-semibold">Score: <strong style={{ color: T.text }}>{val}/100</strong></span>
                </div>
                <p className="text-[10px] font-bold mt-0.5" style={{ color: diff >= 0 ? "#34d399" : "#f87171" }}>
                    {diff >= 0 ? `+${diff}` : diff} pts vs benchmark ({targetBenchmark.toFixed(1)})
                </p>
                {payload[0].payload.callCount != null && (
                    <p className="text-[10px] mt-1 pt-1 border-t" style={{ borderColor: T.panelBorder, color: T.textFaint }}>
                        Based on {payload[0].payload.callCount} conversation{payload[0].payload.callCount !== 1 ? "s" : ""}
                    </p>
                )}
            </div>
        );
    };

    return (
        <div className="min-h-screen flex" style={{ background: T.pageBg, color: T.text, transition: "background 0.3s ease" }}>
            <Sidebar
                collapsed={sidebarCollapsed}
                setCollapsed={setSidebarCollapsed}
                T={T}
                user={user}
                handleLogout={handleLogout}
                currentPath={location.pathname}
                needsAttentionCount={overview?.criticalCallsCount ?? 0}
                totalCalls={totalCalls}
            />

            <div className="flex-1 min-w-0 flex flex-col">
                {/* ── 1. Top Performance Header ── */}
                <header className="sticky top-0 z-30" style={{ background: T.headerBg, borderBottom: `1px solid ${T.divider}`, backdropFilter: "blur(20px)" }}>
                    <div className="px-4 sm:px-6 h-15 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="md:hidden flex items-center gap-2 flex-shrink-0">
                                <img src={logo} alt="Convexa AI" className="h-6 w-auto" />
                            </div>
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                                style={{ background: "rgba(255,255,255,0.06)", border: `1px solid ${T.panelBorder}` }}>
                                <BarChart3 size={16} className="text-slate-200" />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <h1 className="text-sm sm:text-base font-black tracking-tight truncate" style={{ color: T.text }}>
                                        Performance Center
                                    </h1>
                                    <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider"
                                        style={{ background: "rgba(16,185,129,0.1)", color: "#34d399", border: "1px solid rgba(16,185,129,0.25)" }}>
                                        Sales Performance OS
                                    </span>
                                </div>
                                <p className="text-[11px] truncate hidden sm:block" style={{ color: T.textFaint }}>
                                    Sales Execution, Rep Benchmarking & Coaching Management
                                </p>
                            </div>
                        </div>

                        {/* Top Controls */}
                        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
                            {/* Representative Scope Selector (Enterprise Popover) */}
                            {isExecutiveOrAdmin && (
                                <div className="hidden sm:flex items-center">
                                    <RepresentativeScopeSelector
                                        members={members}
                                        totalRepCount={members.length || overview?.totalTeamMembers || 0}
                                        selectedEmployeeId={selectedEmployeeId}
                                        onSelectEmployee={handleEmployeeChange}
                                        scopedRep={scopedRep}
                                        selectedMemberName={selectedMemberName}
                                        leaderboard={performanceData?.leaderboard || []}
                                        T={T}
                                    />
                                </div>
                            )}

                            {/* Date Range Selector */}
                            <div className="flex items-center gap-0.5 rounded-lg p-0.5 border" style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                {[
                                    { id: "7d", label: "7D" },
                                    { id: "30d", label: "30D" },
                                    { id: "90d", label: "90D" },
                                    { id: "all", label: "All" }
                                ].map(({ id, label }) => (
                                    <button
                                        key={id}
                                        onClick={() => handleRangeChange(id)}
                                        className="px-2.5 py-1 rounded text-xs font-bold transition-all cursor-pointer"
                                        style={range === id
                                            ? { background: "rgba(255,255,255,0.12)", color: "#ffffff" }
                                            : { color: T.textFaint }}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>

                            {/* Theme Toggle */}
                            <button
                                onClick={toggleTheme}
                                className="flex items-center justify-center w-8 h-8 rounded-lg flex-shrink-0 transition-colors cursor-pointer"
                                style={{ background: T.panelHover, border: `1px solid ${T.panelBorder}` }}
                                title="Toggle Theme"
                            >
                                {themeMode === "dark" ? <Sun size={13} style={{ color: T.textMuted }} /> : <Moon size={13} style={{ color: T.textMuted }} />}
                            </button>

                            {/* Mobile menu button */}
                            <button
                                onClick={() => setMobileMenuOpen(o => !o)}
                                className="md:hidden flex items-center justify-center w-8 h-8 rounded-lg flex-shrink-0"
                                style={{ background: T.panelHover, border: `1px solid ${T.panelBorder}` }}
                            >
                                <Menu size={14} style={{ color: T.textMuted }} />
                            </button>
                        </div>
                    </div>

                    {/* Scope context sub-strip */}
                    <div className="px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                        style={{ background: T.panelHover, borderTop: `1px solid ${T.divider}` }}>
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="font-bold uppercase tracking-wider text-[10px]" style={{ color: T.textMuted }}>
                                Active Scope:
                            </span>
                            <span className="font-bold" style={{ color: T.text }}>
                                {selectedMemberName ? selectedMemberName : "All Sales Representatives"}
                            </span>
                            <span style={{ color: T.textFaint }}>·</span>
                            <span style={{ color: T.textMuted }}>{rangeLabel}</span>
                            {selectedMemberName && (
                                <button
                                    onClick={() => handleEmployeeChange("")}
                                    className="text-[10px] font-bold text-slate-400 hover:text-white underline cursor-pointer ml-1"
                                >
                                    Reset to All Reps
                                </button>
                            )}
                        </div>

                        {isLowSample && (
                            <div className="flex items-center gap-1.5 text-amber-400 font-bold text-[10px]">
                                <AlertCircle size={11} />
                                <span>Low sample size ({totalCalls} calls) · Metrics will calibrate as call volume increases</span>
                            </div>
                        )}
                    </div>
                </header>

                {/* ── Main Performance Workspace ── */}
                <main className="flex-1 px-4 sm:px-6 py-4 space-y-4 max-w-7xl w-full mx-auto">
                    {loading ? (
                        <div className="space-y-4">
                            <Skeleton className="h-20 w-full" T={T} />
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                                <Skeleton className="lg:col-span-8 h-96" T={T} />
                                <Skeleton className="lg:col-span-4 h-96" T={T} />
                            </div>
                            <Skeleton className="h-44 w-full" T={T} />
                            <Skeleton className="h-64 w-full" T={T} />
                        </div>
                    ) : error ? (
                        <Panel T={T} className="text-center py-16 border-rose-500/20">
                            <AlertTriangle size={32} className="mx-auto mb-3 text-rose-400" />
                            <h2 className="text-base font-black" style={{ color: T.text }}>Failed to Load Performance Data</h2>
                            <p className="text-xs mt-1 max-w-md mx-auto" style={{ color: T.textMuted }}>{error}</p>
                            <button
                                onClick={() => fetchPerformanceData(range, selectedEmployeeId)}
                                className="mt-4 px-4 py-1.5 rounded-lg text-xs font-bold transition-opacity hover:opacity-90 inline-flex items-center gap-1.5 text-white cursor-pointer"
                                style={{ background: "#2563eb" }}
                            >
                                <RefreshCw size={12} /> Retry Analysis
                            </button>
                        </Panel>
                    ) : totalCalls === 0 ? (
                        <Panel T={T} className="text-center py-20">
                            <BarChart3 size={36} className="mx-auto mb-4 text-slate-400" />
                            <h2 className="text-base font-black" style={{ color: T.text }}>No Conversation Performance Data Found</h2>
                            <p className="text-xs mt-1.5 max-w-md mx-auto" style={{ color: T.textMuted }}>
                                No calls have been scored in this time period ({rangeLabel}). Upload call recordings or connect meeting integrations to establish sales team execution metrics.
                            </p>
                            <div className="mt-6 flex justify-center gap-3">
                                <Link
                                    to={`/w/${companySlug}/upload`}
                                    state={{ from: `${location.pathname}${location.search}` }}
                                    className="px-4 py-2 rounded-lg text-xs font-bold transition-opacity hover:opacity-90 inline-flex items-center gap-2 text-white shadow-sm"
                                    style={{ background: "#2563eb" }}
                                >
                                    Upload Call Recording
                                </Link>
                                <button
                                    onClick={() => handleRangeChange("all")}
                                    className="px-4 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer"
                                    style={{ borderColor: T.panelBorder, color: T.text, background: T.panelHover }}
                                >
                                    View All Time
                                </button>
                            </div>
                        </Panel>
                    ) : (
                        <>
                            {/* ── SECTION 1: COMPACT PERFORMANCE STATUS STRIP (TEAM MODE ONLY) ── */}
                            {!isIndividualMode && (() => {
                                const benchmarkDelta = Math.round((overview.teamQaScore - targetBenchmark) * 10) / 10;
                                const coachingRepsCount = (performanceData?.leaderboard || []).filter(r => r.coachingStatus === "COACHING_NEEDED" || r.coachingFlag).length;
                                const criticalCount = overview.criticalCallsCount ?? 0;
                                const coveragePct = Math.round((overview.activeRepsCount / Math.max(overview.totalTeamMembers, 1)) * 100);

                                const activeScore = overview.teamQaScore;
                                const activeTargetDelta = benchmarkDelta;

                                return (
                                    <div
                                        className="rounded-xl border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x overflow-hidden shadow-sm"
                                        style={{ background: T.panel, borderColor: T.panelBorder }}
                                    >
                                        {/* Status 1: Rep QA Score (Individual) or Team QA Score (Team) */}
                                        <div className="p-3.5 sm:p-4 flex flex-col justify-between" style={{ borderColor: T.panelBorder }}>
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                                    {isIndividualMode ? "Rep QA Score" : "Team QA Score"}
                                                </span>
                                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${activeScore >= targetBenchmark ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-amber-500/10 text-amber-400 border border-amber-500/20"}`}>
                                                    {activeScore >= targetBenchmark ? "Above Target" : "Below Target"}
                                                </span>
                                            </div>
                                            <div className="my-2">
                                                <div className="flex items-baseline gap-2">
                                                    <span className="text-2xl sm:text-3xl font-black tracking-tight" style={{ color: T.text }}>
                                                        {activeScore}
                                                    </span>
                                                    <span className="text-xs font-semibold" style={{ color: T.textMuted }}>/ 100</span>
                                                    <span
                                                        title="Difference from the company's configured QA target."
                                                        className={`text-xs font-bold cursor-help ${activeTargetDelta >= 0 ? "text-emerald-400" : "text-amber-400"}`}
                                                    >
                                                        {activeTargetDelta >= 0 ? `+${activeTargetDelta}` : activeTargetDelta} pts vs {targetBenchmark.toFixed(1)} target
                                                    </span>
                                                </div>
                                                {/* Inline Benchmark Gauge */}
                                                <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2 relative overflow-hidden">
                                                    <div
                                                        className="h-full rounded-full transition-all duration-500"
                                                        style={{
                                                            width: `${Math.min(activeScore, 100)}%`,
                                                            background: activeScore >= targetBenchmark ? "#10b981" : activeScore >= coachingThreshold ? "#f59e0b" : "#f87171"
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                            <div className="flex items-center justify-between text-[11px]" style={{ color: T.textFaint }}>
                                                {isIndividualMode ? (
                                                    <>
                                                        <span>Team Avg: <strong className="text-slate-300 font-mono">{overview.teamQaScore}</strong></span>
                                                        <span className={`font-bold inline-flex items-center gap-0.5 ${deltaVsTeam >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                                            {deltaVsTeam >= 0 ? `+${deltaVsTeam}` : deltaVsTeam} pts vs team
                                                        </span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <span
                                                            title={COMPANY_QA_TARGET_TOOLTIP}
                                                            className="cursor-help"
                                                        >
                                                            Target: {targetBenchmark.toFixed(1)} QA
                                                        </span>
                                                        {overview.teamQaScoreDelta != null ? (
                                                            <span className={`font-bold inline-flex items-center gap-0.5 ${overview.teamQaScoreDelta >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                                                {overview.teamQaScoreDelta >= 0 ? <ArrowUp size={10} /> : <ArrowDown size={10} />}
                                                                {overview.teamQaScoreDelta >= 0 ? `+${overview.teamQaScoreDelta}` : overview.teamQaScoreDelta} pts vs prior
                                                            </span>
                                                        ) : (
                                                            <span>Baseline Period</span>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        </div>

                                        {/* Status 2: Rep Coverage & Volume */}
                                        <div className="p-3.5 sm:p-4 flex flex-col justify-between" style={{ borderColor: T.panelBorder }}>
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                                    {isIndividualMode ? "Rep Volume & Standing" : "Rep Coverage & Volume"}
                                                </span>
                                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                                                    {isIndividualMode ? `Team Rank: #${scopedRep?.rank || 1} of ${overview.totalTeamMembers || overview.activeRepsCount || 1}` : `${coveragePct}% Active`}
                                                </span>
                                            </div>
                                            <div className="my-2">
                                                <div className="flex items-baseline gap-2">
                                                    <span className="text-2xl sm:text-3xl font-black tracking-tight" style={{ color: T.text }}>
                                                        {isIndividualMode ? (scopedRep?.callsCount || 0) : totalCalls}
                                                    </span>
                                                    <span className="text-xs font-semibold" style={{ color: T.textMuted }}>analyzed calls</span>
                                                </div>
                                                <p className="text-xs font-medium text-slate-300 mt-0.5">
                                                    {isIndividualMode ? `Team Benchmark: ${totalCalls} total company calls` : `${overview.activeRepsCount} of ${overview.totalTeamMembers} representatives active`}
                                                </p>
                                            </div>
                                            <div className="flex items-center justify-between text-[11px]" style={{ color: T.textFaint }}>
                                                <span>{rangeLabel}</span>
                                                {isIndividualMode ? (
                                                    scopedRep?.scoreDelta != null ? (
                                                        <span className={`font-bold ${scopedRep.scoreDelta >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                                            {scopedRep.scoreDelta >= 0 ? `+${scopedRep.scoreDelta}` : scopedRep.scoreDelta} pts vs prior
                                                        </span>
                                                    ) : (
                                                        <span>Baseline Period</span>
                                                    )
                                                ) : (
                                                    overview.totalCallsDelta != null && (
                                                        <span className={`font-bold ${overview.totalCallsDelta >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                                            {overview.totalCallsDelta >= 0 ? `+${overview.totalCallsDelta}` : overview.totalCallsDelta} vs prior
                                                        </span>
                                                    )
                                                )}
                                            </div>
                                        </div>

                                        {/* Status 3: Coaching Needed / Priority / Workflow */}
                                        <div className="p-3.5 sm:p-4 flex flex-col justify-between" style={{ borderColor: T.panelBorder }}>
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                                    {isIndividualMode ? "Coaching Workflow" : "Coaching Priority"}
                                                </span>
                                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                                                    isIndividualMode
                                                        ? (repActiveActions.length > 0
                                                            ? (repActiveActions[0].status === "IN_PROGRESS"
                                                                ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                                                : "bg-blue-500/10 text-blue-400 border border-blue-500/20")
                                                            : (scopedRep?.coachingFlag || scopedRep?.coachingStatus === "COACHING_NEEDED"
                                                                ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                                                                : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"))
                                                        : (coachingRepsCount > 0 ? "bg-amber-500/10 text-amber-400 border border-amber-500/20" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20")
                                                }`}>
                                                    {isIndividualMode
                                                        ? (repActiveActions.length > 0
                                                            ? repActiveActions[0].status.replace("_", " ")
                                                            : (scopedRep?.coachingFlag || scopedRep?.coachingStatus === "COACHING_NEEDED"
                                                                ? "FLAGGED"
                                                                : "ALL CLEAR"))
                                                        : (coachingRepsCount > 0 ? "Action Needed" : "On Track")}
                                                </span>
                                            </div>
                                            <div className="my-2">
                                                {isIndividualMode ? (
                                                    repActiveActions.length > 0 ? (
                                                        <div>
                                                            <div className="flex items-baseline gap-2">
                                                                <span className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                                                                    {repActiveActions.length}
                                                                </span>
                                                                <span className="text-xs font-semibold" style={{ color: T.textMuted }}>
                                                                    {repActiveActions.length === 1 ? "active action" : "active actions"}
                                                                </span>
                                                            </div>
                                                            <p className="text-xs font-medium text-amber-400 truncate mt-0.5">
                                                                Focus: {repActiveActions[0].sourceCompetency || scopedRep?.weakestDimension || "Core Execution"}
                                                                {repActiveActions[0].dueDate ? ` · Due ${new Date(repActiveActions[0].dueDate).toLocaleDateString()}` : ""}
                                                            </p>
                                                        </div>
                                                    ) : (
                                                        <div>
                                                            <div className="flex items-baseline gap-2">
                                                                <span className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-400">
                                                                    0
                                                                </span>
                                                                <span className="text-xs font-semibold" style={{ color: T.textMuted }}>
                                                                    active actions
                                                                </span>
                                                            </div>
                                                            <p className="text-xs font-medium text-slate-300 truncate mt-0.5">
                                                                {scopedRep?.weakestDimension ? `Focus Area: ${scopedRep.weakestDimension}` : "Execution meets benchmark standard"}
                                                            </p>
                                                        </div>
                                                    )
                                                ) : (
                                                    <>
                                                        <div className="flex items-baseline gap-2">
                                                            <span className={`text-2xl sm:text-3xl font-black tracking-tight ${coachingRepsCount > 0 ? "text-amber-400" : "text-emerald-400"}`}>
                                                                {coachingRepsCount}
                                                            </span>
                                                            <span className="text-xs font-semibold" style={{ color: T.textMuted }}>
                                                                {coachingRepsCount === 1 ? "rep needing focus" : "reps needing focus"}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs font-medium text-amber-400 truncate mt-0.5">
                                                            {coachingRepsCount > 0
                                                                ? `Primary gap: ${overview.primaryTeamGap || overview.weakestDimension || "Problem Resolution"}`
                                                                : "All active reps meet benchmark"}
                                                        </p>
                                                    </>
                                                )}
                                            </div>
                                            <div className="flex items-center justify-between text-[11px]" style={{ color: T.textFaint }}>
                                                <span>{isIndividualMode ? "Action Pipeline" : "Management Target"}</span>
                                                {isIndividualMode ? (
                                                    repActiveActions.length > 0 ? (
                                                        <button
                                                            onClick={() => {
                                                                const el = document.getElementById("active-coaching-section");
                                                                if (el) el.scrollIntoView({ behavior: "smooth" });
                                                            }}
                                                            className="font-bold text-amber-400 hover:underline cursor-pointer"
                                                        >
                                                            View Action ↓
                                                        </button>
                                                    ) : (
                                                        <button
                                                            onClick={() => setCreateActionModal({
                                                                repId: scopedRep?.repId,
                                                                repName: scopedRep?.repName,
                                                                dimensionName: scopedRep?.weakestDimension,
                                                                title: `Coaching Plan for ${scopedRep?.repName}`
                                                            })}
                                                            className="font-bold text-emerald-400 hover:underline cursor-pointer"
                                                        >
                                                            + New Action
                                                        </button>
                                                    )
                                                ) : (
                                                    <button
                                                        onClick={() => {
                                                            setStatusFilter("COACHING_NEEDED");
                                                            const el = document.getElementById("rep-leaderboard-section");
                                                            if (el) el.scrollIntoView({ behavior: "smooth" });
                                                        }}
                                                        className="font-bold text-amber-400 hover:underline cursor-pointer"
                                                    >
                                                        View in Table →
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Status 4: QA Audit Queue */}
                                        <div className="p-3.5 sm:p-4 flex flex-col justify-between" style={{ borderColor: T.panelBorder }}>
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                                    QA Audit Queue
                                                </span>
                                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${criticalCount > 0 ? "bg-rose-500/10 text-rose-400 border border-rose-500/20" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"}`}>
                                                    {criticalCount > 0 ? "Review Required" : "All Clear"}
                                                </span>
                                            </div>
                                            <div className="my-2">
                                                <div className="flex items-baseline gap-2">
                                                    <span className={`text-2xl sm:text-3xl font-black tracking-tight ${criticalCount > 0 ? "text-rose-400" : "text-emerald-400"}`}>
                                                        {criticalCount}
                                                    </span>
                                                    <span className="text-xs font-semibold" style={{ color: T.textMuted }}>
                                                        {criticalCount === 1 ? "call requires review" : "calls require review"}
                                                    </span>
                                                </div>
                                                <p className="text-xs font-medium truncate mt-0.5" style={{ color: criticalCount > 0 ? "#f87171" : "#34d399" }}>
                                                    {criticalCount > 0 ? "Negative sentiment / QA deficit" : (isIndividualMode ? "✓ No audit flags on scored calls" : "✓ All calls above QA threshold")}
                                                </p>
                                            </div>
                                            <div className="flex items-center justify-between text-[11px]" style={{ color: T.textFaint }}>
                                                <span>Audit Trigger</span>
                                                {criticalCount > 0 ? (
                                                    <button
                                                        onClick={() => {
                                                            const el = document.getElementById("qa-audit-section");
                                                            if (el) el.scrollIntoView({ behavior: "smooth" });
                                                        }}
                                                        className="font-bold text-rose-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                                                    >
                                                        Inspect Queue ↓
                                                    </button>
                                                ) : (
                                                    <span className="text-emerald-400 font-medium">No Open Audits</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* ── SECTION 2: SIGNATURE REP PERFORMANCE LEADERBOARD & SYNCHRONIZED DOSSIER (TEAM) / REPRESENTATIVE OPERATIONAL WORKSPACE (INDIVIDUAL) ── */}
                            {isIndividualMode ? (
                                /* ── INDIVIDUAL REPRESENTATIVE OPERATIONAL WORKSPACE ── */
                                <div id="rep-workspace-section" className="space-y-6">
                                    {/* ── LEVEL 1: REPRESENTATIVE HERO (FULL-WIDTH ANCHOR) ── */}
                                    {(() => {
                                        const repRank = scopedRep?.rank || 1;
                                        const totalMembers = overview.totalTeamMembers || overview.activeRepsCount || 1;
                                        const tier = getPerformanceTier(scopedRep?.overallScore, benchmarks, repRank);
                                        const repCallsCount = scopedRep?.callsCount ?? 0;
                                        const repCriticalCalls = (performanceData?.criticalCalls || []).filter(c => String(c.repId) === String(selectedEmployeeId));

                                        return (
                                            <div
                                                className="rounded-2xl border p-5 sm:p-6 shadow-xl space-y-5"
                                                style={{ background: T.panel, borderColor: T.panelBorder }}
                                            >
                                                {/* Top Identity Header */}
                                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b" style={{ borderColor: T.panelBorder }}>
                                                    <div className="flex items-center gap-4 min-w-0">
                                                        <div className={`w-14 h-14 rounded-2xl flex-shrink-0 flex items-center justify-center font-black text-xl text-white border shadow-md ${tier.borderClass} ${tier.ringClass} ring-2 ring-offset-2 ring-offset-slate-950`} style={{ background: "linear-gradient(135deg, rgba(99,102,241,0.2) 0%, rgba(16,185,129,0.15) 100%)" }}>
                                                            {(scopedRep?.repName || selectedMemberName || "R").charAt(0)}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                                                    Representative Dossier
                                                                </span>
                                                                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded border ${tier.bgClass} ${tier.textClass} ${tier.borderClass}`}>
                                                                    {tier.label}
                                                                </span>
                                                            </div>
                                                            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight truncate mt-0.5">
                                                                {scopedRep?.repName || selectedMemberName}
                                                            </h2>
                                                            <p className="text-xs text-slate-400 truncate mt-0.5">
                                                                {scopedRep?.repEmail || scopedRep?.department || "Active Representative"}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    {/* Top Right Badges */}
                                                    <div className="flex items-center gap-2.5 self-start sm:self-auto flex-wrap">
                                                        <div className="px-3 py-1.5 rounded-xl border flex items-center gap-2" style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Team Standing</span>
                                                            <span className="text-xs font-black text-white font-mono">Rank #{repRank} of {totalMembers}</span>
                                                        </div>
                                                        <div className="px-3 py-1.5 rounded-xl border flex items-center gap-2" style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                                            <span
                                                                title={COMPANY_QA_TARGET_TOOLTIP}
                                                                className="text-[10px] font-bold uppercase tracking-wider text-slate-400 cursor-help"
                                                            >
                                                                Target Standard
                                                            </span>
                                                            <span className="text-xs font-black text-emerald-400 font-mono">{targetBenchmark.toFixed(1)} QA</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* 4 Unified Metric Modules with hairline dividers */}
                                                <div
                                                    className="rounded-xl border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x overflow-hidden shadow-sm"
                                                    style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                                >
                                                    {/* Module 1: QA Score */}
                                                    <div className="p-4 flex flex-col justify-between" style={{ borderColor: T.panelBorder }}>
                                                        <div className="flex items-center justify-between">
                                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                                                QA Score
                                                            </span>
                                                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${scopedRep?.overallScore >= targetBenchmark ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-amber-500/10 text-amber-400 border border-amber-500/20"}`}>
                                                                {scopedRep?.overallScore >= targetBenchmark ? "Above Target" : "Below Target"}
                                                            </span>
                                                        </div>
                                                        <div className="my-2.5">
                                                            <div className="flex items-baseline gap-1.5">
                                                                <span className="text-3xl font-mono font-black text-white">
                                                                    {scopedRep?.overallScore ?? "—"}
                                                                </span>
                                                                <span className="text-xs font-semibold text-slate-400">/ 100</span>
                                                                <span
                                                                    title={COMPANY_QA_TARGET_TOOLTIP}
                                                                    className={`text-xs font-bold ml-1.5 cursor-help ${deltaVsTarget >= 0 ? "text-emerald-400" : "text-amber-400"}`}
                                                                >
                                                                    {deltaVsTarget >= 0 ? `+${deltaVsTarget}` : deltaVsTarget} pts vs Target
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1.5 border-t" style={{ borderColor: T.panelBorder }}>
                                                            <span>Team Avg: <strong className="text-slate-300 font-mono">{overview.teamQaScore}</strong></span>
                                                            <span className={`font-bold ${deltaVsTeam >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                                                {deltaVsTeam >= 0 ? `+${deltaVsTeam}` : deltaVsTeam} pts vs team
                                                            </span>
                                                        </div>
                                                    </div>

                                                    {/* Module 2: Volume */}
                                                    <div className="p-4 flex flex-col justify-between" style={{ borderColor: T.panelBorder }}>
                                                        <div className="flex items-center justify-between">
                                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                                                Analyzed Volume
                                                            </span>
                                                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 uppercase tracking-wider">
                                                                Indexed
                                                            </span>
                                                        </div>
                                                        <div className="my-2.5">
                                                            <div className="flex items-baseline gap-1.5">
                                                                <span className="text-3xl font-mono font-black text-white">
                                                                    {repCallsCount}
                                                                </span>
                                                                <span className="text-xs font-semibold text-slate-400">
                                                                    {repCallsCount === 1 ? "analyzed call" : "analyzed calls"}
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1.5 border-t" style={{ borderColor: T.panelBorder }}>
                                                            <span>Team Scope:</span>
                                                            <span className="text-slate-300 font-semibold">{totalCalls} team calls analyzed</span>
                                                        </div>
                                                    </div>

                                                    {/* Module 3: Coaching Workflow */}
                                                    <div className="p-4 flex flex-col justify-between" style={{ borderColor: T.panelBorder }}>
                                                        <div className="flex items-center justify-between">
                                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                                                Coaching Workflow
                                                            </span>
                                                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${repActiveActions.length > 0 ? "bg-amber-500/10 text-amber-400 border border-amber-500/20" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"}`}>
                                                                {repActiveActions.length > 0 ? `${repActiveActions.length} Active` : "On Track"}
                                                            </span>
                                                        </div>
                                                        <div className="my-2.5">
                                                            <div className="flex items-baseline gap-1.5">
                                                                <span className={`text-3xl font-mono font-black ${repActiveActions.length > 0 ? "text-amber-400" : "text-emerald-400"}`}>
                                                                    {repActiveActions.length}
                                                                </span>
                                                                <span className="text-xs font-semibold text-slate-400">
                                                                    {repActiveActions.length === 1 ? "active action" : "active actions"}
                                                                </span>
                                                            </div>
                                                            <p className="text-[11px] font-medium text-amber-300 truncate mt-0.5">
                                                                {repActiveActions.length > 0
                                                                    ? `Focus: ${repActiveActions[0].sourceCompetency || scopedRep?.weakestDimension || "Core Execution"}${repActiveActions[0].dueDate ? ` · Due ${new Date(repActiveActions[0].dueDate).toLocaleDateString()}` : ""}`
                                                                    : (scopedRep?.weakestDimension ? `Focus Area: ${scopedRep.weakestDimension}` : "Execution meets benchmark standard")}
                                                            </p>
                                                        </div>
                                                        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1.5 border-t" style={{ borderColor: T.panelBorder }}>
                                                            <span>Accountability:</span>
                                                            {repActiveActions.length > 0 ? (
                                                                <button
                                                                    onClick={() => {
                                                                        const el = document.getElementById("active-coaching-section");
                                                                        if (el) el.scrollIntoView({ behavior: "smooth" });
                                                                    }}
                                                                    className="font-bold text-amber-400 hover:underline cursor-pointer"
                                                                >
                                                                    Inspect Action ↓
                                                                </button>
                                                            ) : (
                                                                <button
                                                                    onClick={() => setCreateActionModal({
                                                                        repId: scopedRep?.repId,
                                                                        repName: scopedRep?.repName,
                                                                        dimensionName: scopedRep?.weakestDimension,
                                                                        title: `Coaching Plan for ${scopedRep?.repName}`
                                                                    })}
                                                                    className="font-bold text-emerald-400 hover:underline cursor-pointer"
                                                                >
                                                                    + New Action
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Module 4: QA Audit */}
                                                    <div className="p-4 flex flex-col justify-between" style={{ borderColor: T.panelBorder }}>
                                                        <div className="flex items-center justify-between">
                                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                                                QA Audit
                                                            </span>
                                                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${repCriticalCalls.length > 0 ? "bg-rose-500/10 text-rose-400 border border-rose-500/20" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"}`}>
                                                                {repCriticalCalls.length > 0 ? "Review Required" : "All Clear"}
                                                            </span>
                                                        </div>
                                                        <div className="my-2.5">
                                                            <div className="flex items-baseline gap-1.5">
                                                                <span className={`text-3xl font-mono font-black ${repCriticalCalls.length > 0 ? "text-rose-400" : "text-emerald-400"}`}>
                                                                    {repCriticalCalls.length}
                                                                </span>
                                                                <span className="text-xs font-semibold text-slate-400">
                                                                    {repCriticalCalls.length === 1 ? "flagged call" : "flagged calls"}
                                                                </span>
                                                            </div>
                                                            <p className="text-[11px] font-medium truncate mt-0.5" style={{ color: repCriticalCalls.length > 0 ? "#f87171" : "#34d399" }}>
                                                                {repCriticalCalls.length > 0 ? "Score deficit / sentiment trigger" : "✓ 0 audit flags on scored calls"}
                                                            </p>
                                                        </div>
                                                        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1.5 border-t" style={{ borderColor: T.panelBorder }}>
                                                            <span>Integrity Status:</span>
                                                            {repCriticalCalls.length > 0 ? (
                                                                <button
                                                                    onClick={() => {
                                                                        const el = document.getElementById("qa-audit-section");
                                                                        if (el) el.scrollIntoView({ behavior: "smooth" });
                                                                    }}
                                                                    className="font-bold text-rose-400 hover:underline cursor-pointer"
                                                                >
                                                                    Review Flags ↓
                                                                </button>
                                                            ) : (
                                                                <span className="text-emerald-400 font-medium">Clear</span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Integrated Target Attainment Track */}
                                                <div className="space-y-1.5 pt-1">
                                                    <div className="flex items-center justify-between text-xs font-semibold">
                                                        <div className="flex items-center gap-2">
                                                            <span
                                                                title={COMPANY_QA_TARGET_TOOLTIP}
                                                                className="text-slate-400 text-[11px] font-bold uppercase tracking-wider cursor-help"
                                                            >
                                                                Company Target Benchmark:
                                                            </span>
                                                            <span className="font-mono font-bold text-slate-200">{targetBenchmark.toFixed(1)} QA Score</span>
                                                        </div>
                                                        <span className="font-mono font-black text-white text-xs">
                                                            {Math.min(Math.round(scopedRep?.overallScore || 0), 100)}% of Target
                                                        </span>
                                                    </div>
                                                    <div className="w-full h-2 rounded-full bg-slate-900 border border-slate-700/60 overflow-hidden relative shadow-inner">
                                                        <div
                                                            className={`h-full rounded-full transition-all duration-700 ${scopedRep?.overallScore >= targetBenchmark ? "bg-gradient-to-r from-emerald-500 to-teal-400" : scopedRep?.overallScore >= coachingThreshold ? "bg-gradient-to-r from-amber-500 to-amber-400" : "bg-gradient-to-r from-rose-500 to-red-400"}`}
                                                            style={{ width: `${Math.min(scopedRep?.overallScore || 0, 100)}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })()}

                                    {/* ── LEVEL 2: OPERATIONAL WORKSPACE (7:5 SPLIT) ── */}
                                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                                        {/* ── LEFT COLUMN: PERFORMANCE & COMPETENCIES (Col span 7) ── */}
                                        <div className="lg:col-span-7 xl:col-span-7 space-y-5">

                                        {/* 2. Canonical Representative Competency Diagnostic Grid */}
                                        {(() => {
                                            const repMatrixRow = performanceData?.matrix?.find(m => String(m.repId) === String(scopedRep?.repId));

                                            const diagnosticCompetencies = [
                                                {
                                                    key: "communication",
                                                    title: "Communication",
                                                    icon: MessageSquare,
                                                    iconBg: "bg-indigo-500/15 text-indigo-400 border-indigo-500/30",
                                                    teamAvg: overview.avgCommunication
                                                },
                                                {
                                                    key: "problemResolution",
                                                    title: "Problem Resolution",
                                                    icon: Shield,
                                                    iconBg: "bg-purple-500/15 text-purple-400 border-purple-500/30",
                                                    teamAvg: overview.avgProblemResolution
                                                },
                                                {
                                                    key: "professionalism",
                                                    title: "Professionalism",
                                                    icon: Award,
                                                    iconBg: "bg-amber-500/15 text-amber-400 border-amber-500/30",
                                                    teamAvg: overview.avgProfessionalism
                                                },
                                                {
                                                    key: "customerSatisfaction",
                                                    title: "Customer Satisfaction",
                                                    icon: Smile,
                                                    iconBg: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
                                                    teamAvg: overview.avgCustomerSatisfaction
                                                }
                                            ];

                                            return (
                                                <div
                                                    className="rounded-2xl border p-5 shadow-xl space-y-4"
                                                    style={{ background: T.panel, borderColor: T.panelBorder }}
                                                >
                                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: T.panelBorder }}>
                                                        <div>
                                                            <h3 className="text-xs font-black uppercase tracking-wider text-slate-300">
                                                                Representative Competency Diagnostic
                                                            </h3>
                                                            <p className="text-xs text-slate-400 mt-0.5">
                                                                Execution across core competency dimensions with conversation evidence.
                                                            </p>
                                                        </div>
                                                        <span
                                                            title={COMPANY_QA_TARGET_TOOLTIP}
                                                            className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono self-start sm:self-auto cursor-help"
                                                        >
                                                            Target Benchmark: {targetBenchmark.toFixed(1)}
                                                        </span>
                                                    </div>

                                                    {/* Competency 2x2 Grid with full diagnostics & evidence buttons */}
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                                        {diagnosticCompetencies.map((comp) => {
                                                            const cell = repMatrixRow?.cells?.find(c => c.dimensionKey === comp.key);
                                                            const score = cell?.score ?? (scopedRep?.[comp.key] || (scopedRep?.dimensionDetails?.find(d => d.dimensionKey === comp.key)?.score) || 0);
                                                            const teamAvg = cell?.teamAvg ?? comp.teamAvg;
                                                            const diffVsAvg = teamAvg != null ? Math.round((score - teamAvg) * 10) / 10 : null;
                                                            const diffVsTarget = Math.round((score - targetBenchmark) * 10) / 10;
                                                            const callCount = cell?.supportingCalls?.length || cell?.totalQualifyingCalls || scopedRep?.callsCount || 0;

                                                            return (
                                                                <div
                                                                    key={comp.key}
                                                                    className="p-4 rounded-xl border border-slate-800/80 bg-slate-900/60 hover:bg-slate-800/50 hover:border-slate-700/80 transition-all duration-200 flex flex-col justify-between gap-3 shadow-sm group"
                                                                >
                                                                    <div>
                                                                        <div className="flex items-center justify-between gap-2">
                                                                            <div className="flex items-center gap-2.5">
                                                                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center border flex-shrink-0 shadow-sm ${comp.iconBg}`}>
                                                                                    <comp.icon size={14} />
                                                                                </div>
                                                                                <div>
                                                                                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                                                                                        Competency
                                                                                    </span>
                                                                                    <h4 className="text-xs font-bold text-white group-hover:text-slate-100">
                                                                                        {comp.title}
                                                                                    </h4>
                                                                                </div>
                                                                            </div>
                                                                            <div className="text-right">
                                                                                <span className="text-base font-black font-mono text-white block">
                                                                                    {score}
                                                                                </span>
                                                                                <span className="text-[9px] font-medium text-slate-400">
                                                                                    / 100
                                                                                </span>
                                                                            </div>
                                                                        </div>

                                                                        {/* Deltas */}
                                                                        <div className="flex items-center justify-between text-[10px] text-slate-400 mt-3 pt-2.5 border-t border-slate-800/90">
                                                                            <span>
                                                                                vs Target: <strong className={diffVsTarget >= 0 ? "text-emerald-400 font-mono" : "text-amber-400 font-mono"}>
                                                                                    {diffVsTarget >= 0 ? `+${diffVsTarget}` : diffVsTarget} pts
                                                                                </strong>
                                                                            </span>
                                                                            {diffVsAvg != null && (
                                                                                <span>
                                                                                    vs Team Avg: <strong className={diffVsAvg >= 0 ? "text-emerald-400 font-mono" : "text-rose-400 font-mono"}>
                                                                                        {diffVsAvg >= 0 ? `+${diffVsAvg}` : diffVsAvg} pts
                                                                                    </strong>
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </div>

                                                                    <div className="flex items-center justify-between pt-2.5 border-t border-slate-800/90 text-[10px]">
                                                                        <span className="text-slate-400">
                                                                            {callCount} supporting call{callCount !== 1 ? "s" : ""}
                                                                        </span>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                handleOpenAllEvidence(
                                                                                    scopedRep.repId,
                                                                                    scopedRep.repName,
                                                                                    comp.key,
                                                                                    comp.title
                                                                                );
                                                                            }}
                                                                            className="font-bold text-blue-400 hover:text-blue-300 hover:underline cursor-pointer inline-flex items-center gap-1 transition-colors"
                                                                        >
                                                                            View Evidence →
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                        })()}

                                        {/* 3. Observed Strengths & Drivers */}
                                        <div
                                            className="rounded-2xl border p-5 shadow-xl space-y-3.5"
                                            style={{ background: T.panel, borderColor: T.panelBorder }}
                                        >
                                            <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: T.panelBorder }}>
                                                <div className="flex items-center gap-2">
                                                    <Sparkles size={14} className="text-emerald-400" />
                                                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-300">
                                                        Observed Strengths & Drivers
                                                    </h3>
                                                </div>
                                                {scopedRep?.strongestDimension && (
                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                                                        Top: {scopedRep.strongestDimension}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="space-y-2">
                                                {normalizeTextList(scopedRep?.strengths).slice(0, 3).map((str, idx) => (
                                                    <div
                                                        key={idx}
                                                        className="p-3 rounded-xl border text-xs leading-relaxed flex items-start gap-2.5"
                                                        style={{ background: T.panelHover, borderColor: T.panelBorder, color: T.text }}
                                                    >
                                                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 flex-shrink-0" />
                                                        <span className="text-slate-200">{str}</span>
                                                    </div>
                                                ))}
                                                {normalizeTextList(scopedRep?.strengths).length === 0 && (
                                                    <p className="text-xs text-slate-400 italic py-1">No specific strengths recorded in this period.</p>
                                                )}
                                            </div>
                                        </div>

                                        {/* ── SECTION 3.5: CONTEXTUAL COACHING SIGNALS & GROUNDED RECOMMENDATIONS (Phase 5C-P0) ── */}
                                        <div
                                            className="rounded-2xl border p-5 shadow-xl space-y-4"
                                            style={{ background: T.panel, borderColor: T.panelBorder }}
                                        >
                                            {/* Section Header */}
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: T.panelBorder }}>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-2 h-2 rounded-full bg-blue-400" />
                                                        <h3 className="text-xs font-black uppercase tracking-wider text-white">
                                                            Contextual Coaching Signals
                                                        </h3>
                                                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30 uppercase">
                                                            Phase 5C-P0 Evidence-Grounded
                                                        </span>
                                                    </div>
                                                    <p className="text-[11px] text-slate-400 mt-0.5">
                                                        Deterministic recurring patterns and commercial exposure synthesized for {scopedRep?.repName || selectedMemberName}
                                                    </p>
                                                </div>

                                                {/* Commercial Pipeline Badge */}
                                                {contextualIntelligence && contextualIntelligence.totalAssociatedPipeline != null && (
                                                    <div className="flex items-center gap-2">
                                                        <div
                                                            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold"
                                                            style={{
                                                                background: contextualIntelligence.activeDealsCount > 0 ? "rgba(16,185,129,0.12)" : T.panelHover,
                                                                borderColor: contextualIntelligence.activeDealsCount > 0 ? "rgba(16,185,129,0.3)" : T.panelBorder,
                                                                color: contextualIntelligence.activeDealsCount > 0 ? "#34d399" : T.textMuted
                                                            }}
                                                        >
                                                            <Briefcase size={12} className={contextualIntelligence.activeDealsCount > 0 ? "text-emerald-400" : "text-slate-400"} />
                                                            <span>
                                                                {contextualIntelligence.activeDealsCount > 0
                                                                    ? `$${Number(contextualIntelligence.totalAssociatedPipeline).toLocaleString()} Active Pipeline (${contextualIntelligence.activeDealsCount} deal${contextualIntelligence.activeDealsCount !== 1 ? "s" : ""})`
                                                                    : "No Active Deals Linked"}
                                                            </span>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Content Body */}
                                            {loadingContextualIntelligence ? (
                                                <div className="py-6 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                                                    <RefreshCw size={13} className="animate-spin text-blue-400" />
                                                    <span>Analyzing conversation patterns and commercial exposure...</span>
                                                </div>
                                            ) : contextualError ? (
                                                <p className="text-xs text-slate-400 italic py-2">{contextualError}</p>
                                            ) : !contextualIntelligence || (!contextualIntelligence.patterns?.length && !contextualIntelligence.recommendations?.length) ? (
                                                <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/40 text-xs text-slate-400 space-y-1">
                                                    <div className="flex items-center gap-2 text-slate-300 font-semibold">
                                                        <CheckCircle2 size={13} className="text-emerald-400" />
                                                        <span>No Recurring Conversation Deficits Detected</span>
                                                    </div>
                                                    <p className="text-[11px] text-slate-400 leading-relaxed">
                                                        Across {contextualIntelligence?.totalAnalyzedCalls || 0} analyzed call{contextualIntelligence?.totalAnalyzedCalls !== 1 ? "s" : ""} in this period, all objections and focus areas occurred with recurrence &lt; 2 or meet execution standards.
                                                    </p>
                                                </div>
                                            ) : (
                                                <div className="space-y-3.5">
                                                    {/* Patterns & Recommendations List */}
                                                    {contextualIntelligence.patterns.map((pattern, pIdx) => {
                                                        const rec = contextualIntelligence.recommendations?.find(r => r.patternId === pattern.id) || contextualIntelligence.recommendations?.[pIdx];
                                                        const isHighPriority = rec?.priority === "HIGH";

                                                        return (
                                                            <div
                                                                key={pattern.id || pIdx}
                                                                className="p-3.5 rounded-xl border space-y-3 transition-colors"
                                                                style={{
                                                                    background: T.panelHover,
                                                                    borderColor: isHighPriority ? "rgba(244,63,94,0.3)" : T.panelBorder
                                                                }}
                                                            >
                                                                {/* Pattern Header */}
                                                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                                                                    <div className="space-y-1">
                                                                        <div className="flex items-center gap-2 flex-wrap">
                                                                            <span
                                                                                className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded border ${
                                                                                    pattern.category === "OBJECTION"
                                                                                        ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                                                                                        : pattern.category === "IMPROVEMENT"
                                                                                        ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                                                                        : "bg-blue-500/15 text-blue-300 border-blue-500/30"
                                                                                }`}
                                                                            >
                                                                                Recurring {pattern.category}
                                                                            </span>
                                                                            <h4 className="text-xs font-black text-white break-words max-w-full">
                                                                                "{pattern.displayLabel}"
                                                                            </h4>
                                                                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700/80">
                                                                                Appeared in {pattern.supportingCallCount} of {pattern.totalAnalyzedCalls} analyzed calls ({pattern.recurrenceRate}%)
                                                                            </span>
                                                                        </div>

                                                                        {/* Associated Competency & Score Gap (Non-Causal Association) */}
                                                                        <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-300 pt-0.5">
                                                                            <span>
                                                                                Associated competency: <strong className="text-white">{pattern.affectedCompetency}</strong>
                                                                            </span>
                                                                            <span>·</span>
                                                                            <span>
                                                                                Rep score: <strong className="text-amber-400 font-mono">{pattern.competencyScore} pts</strong>
                                                                            </span>
                                                                            <span>·</span>
                                                                            <span>
                                                                                Team average: <strong className="text-slate-300 font-mono">{pattern.teamCompetencyAvg} pts</strong>
                                                                            </span>
                                                                            <span>·</span>
                                                                            <span>
                                                                                Gap: <strong className={pattern.scoreDelta >= 0 ? "text-emerald-400 font-mono font-bold" : "text-rose-400 font-mono font-bold"}>
                                                                                    {pattern.scoreDelta >= 0 ? `+${pattern.scoreDelta}` : pattern.scoreDelta} pts
                                                                                </strong>
                                                                            </span>
                                                                        </div>
                                                                    </div>

                                                                    {/* Priority Badge */}
                                                                    {rec && (
                                                                        <span
                                                                            className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border self-start ${
                                                                                rec.priority === "HIGH"
                                                                                    ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                                                                                    : rec.priority === "MEDIUM"
                                                                                    ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                                                                                    : "bg-slate-800 text-slate-400 border-slate-700"
                                                                            }`}
                                                                        >
                                                                            {rec.priority} PRIORITY
                                                                        </span>
                                                                    )}
                                                                </div>

                                                                {/* Commercial Context Strip */}
                                                                {pattern.commercialSummary && (
                                                                    <div
                                                                        className="px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center justify-between gap-2"
                                                                        style={{
                                                                            background: pattern.openDealsCount > 0 ? "rgba(16,185,129,0.06)" : "rgba(255,255,255,0.02)",
                                                                            borderColor: pattern.openDealsCount > 0 ? "rgba(16,185,129,0.2)" : T.panelBorder,
                                                                            color: T.textMuted
                                                                        }}
                                                                    >
                                                                        <span className="flex items-center gap-1.5">
                                                                            <Briefcase size={11} className={pattern.openDealsCount > 0 ? "text-emerald-400" : "text-slate-500"} />
                                                                            <span>{pattern.commercialSummary}</span>
                                                                        </span>
                                                                        {pattern.openPipelineValue && Number(pattern.openPipelineValue) > 0 && (
                                                                            <span className="font-mono font-bold text-emerald-400 text-xs">
                                                                                ${Number(pattern.openPipelineValue).toLocaleString()}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                )}

                                                                {/* Grounded Recommendation Box */}
                                                                {rec && rec.recommendation && (
                                                                    <div className="p-2.5 rounded-lg border bg-slate-900/50 space-y-1" style={{ borderColor: T.panelBorder }}>
                                                                        <div className="flex items-center gap-1.5 text-[10px] font-black uppercase text-blue-400">
                                                                            <Sparkles size={11} />
                                                                            <span>Contextual Recommendation</span>
                                                                        </div>
                                                                        <p className="text-xs text-slate-200 leading-relaxed font-medium">
                                                                            {rec.recommendation}
                                                                        </p>
                                                                    </div>
                                                                )}

                                                                {/* Action Buttons: Review Supporting Evidence & Create Grounded Action */}
                                                                <div className="flex items-center justify-between pt-1 border-t text-[11px] flex-wrap gap-2" style={{ borderColor: T.panelBorder }}>
                                                                    <span className="text-[10px] text-slate-400">
                                                                        {pattern.supportingCallCount} supporting conversation{pattern.supportingCallCount !== 1 ? "s" : ""} verified
                                                                    </span>

                                                                    <div className="flex items-center gap-2">
                                                                        {/* Review Evidence Button */}
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setEvidenceModal({
                                                                                    title: `Evidence: "${pattern.displayLabel}" · ${scopedRep?.repName || selectedMemberName}`,
                                                                                    repName: scopedRep?.repName || selectedMemberName,
                                                                                    repId: scopedRep?.repId || selectedEmployeeId,
                                                                                    dimensionKey: pattern.affectedCompetency ? pattern.affectedCompetency.toLowerCase().replace(/\s+/g, "_") : "problem_resolution",
                                                                                    dimensionName: pattern.affectedCompetency,
                                                                                    score: pattern.competencyScore,
                                                                                    teamAvg: pattern.teamCompetencyAvg,
                                                                                    delta: pattern.scoreDelta,
                                                                                    description: `Supporting conversation evidence where pattern "${pattern.displayLabel}" was detected (${pattern.supportingCallCount} calls).`,
                                                                                    supportingCalls: (pattern.supportingCalls || []).map(sc => ({
                                                                                        callId: sc.callId,
                                                                                        fileName: sc.fileName,
                                                                                        overallScore: sc.overallScore,
                                                                                        createdAt: sc.createdAt,
                                                                                        repName: scopedRep?.repName || selectedMemberName,
                                                                                        summary: sc.sampleSnippet || (sc.dealName ? `Deal: ${sc.dealName}` : null)
                                                                                    })),
                                                                                    supportingCallCount: pattern.supportingCallCount,
                                                                                    totalEligibleCalls: pattern.totalAnalyzedCalls,
                                                                                    totalQualifyingCalls: pattern.supportingCallCount
                                                                                });
                                                                            }}
                                                                            className="px-2.5 py-1 rounded text-xs font-bold border transition-colors inline-flex items-center gap-1 hover:text-white cursor-pointer"
                                                                            style={{ background: T.panel, borderColor: T.panelBorder, color: T.text }}
                                                                        >
                                                                            <Eye size={11} /> Review Evidence ({pattern.supportingCallCount})
                                                                        </button>

                                                                        {/* Create Grounded Action Button */}
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setCreateActionModal({
                                                                                    repId: scopedRep?.repId || selectedEmployeeId,
                                                                                    repName: scopedRep?.repName || selectedMemberName,
                                                                                    dimensionName: pattern.affectedCompetency,
                                                                                    title: rec?.actionTitle || `Coach on ${pattern.displayLabel} (${pattern.affectedCompetency})`,
                                                                                    notes: rec?.prepopulatedNotes || `Address recurring pattern "${pattern.displayLabel}" identified across ${pattern.supportingCallCount} calls.`,
                                                                                    sourceCallId: rec?.sourceCallId || pattern.supportingCalls?.[0]?.callId
                                                                                });
                                                                            }}
                                                                            className="px-2.5 py-1 rounded text-xs font-bold border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/15 inline-flex items-center gap-1 cursor-pointer transition-colors shadow-sm"
                                                                        >
                                                                            <Plus size={11} /> Create Grounded Action
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>

                                        {/* 4. Recent Scored Conversations */}
                                        <div
                                            className="rounded-2xl border p-5 shadow-xl space-y-3.5"
                                            style={{ background: T.panel, borderColor: T.panelBorder }}
                                        >
                                            <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: T.panelBorder }}>
                                                <div className="flex items-center gap-2">
                                                    <Clock size={14} className="text-slate-400" />
                                                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-300">
                                                        Recent Scored Conversations ({scopedRep?.recentCalls?.length ?? 0})
                                                    </h3>
                                                </div>
                                                <span className="text-[10px] text-slate-400 font-medium">
                                                    {rangeLabel}
                                                </span>
                                            </div>
                                            {scopedRep?.recentCalls?.length > 0 ? (
                                                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                                                    {scopedRep.recentCalls.map((c, i) => (
                                                        <div
                                                            key={c.callId || i}
                                                            className="p-3 rounded-xl border flex items-center justify-between gap-3 text-xs hover:border-slate-700 transition-colors"
                                                            style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                                        >
                                                            <div className="min-w-0 flex-1 flex items-center gap-3">
                                                                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700/80 flex-shrink-0">
                                                                    {c.createdAt ? new Date(c.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "Recent"}
                                                                </span>
                                                                <div className="min-w-0">
                                                                    <p className="font-bold truncate text-white text-xs">
                                                                        {c.fileName || `Call #${c.callId}`}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center gap-2.5 flex-shrink-0">
                                                                {c.overallScore != null && (
                                                                    <span className="text-xs font-mono font-black px-2 py-0.5 rounded" style={{
                                                                        background: c.overallScore >= targetBenchmark ? "rgba(16,185,129,0.15)" : "rgba(245,158,11,0.15)",
                                                                        color: c.overallScore >= targetBenchmark ? "#34d399" : "#fbbf24",
                                                                        border: `1px solid ${c.overallScore >= targetBenchmark ? "rgba(16,185,129,0.3)" : "rgba(245,158,11,0.3)"}`
                                                                    }}>
                                                                        {c.overallScore} QA
                                                                    </span>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setSelectedEvidenceCall({
                                                                            callId: c.callId,
                                                                            dimensionKey: c.weakestDimension ? c.weakestDimension.toLowerCase().replace(/\s+/g, '') : "overallScore",
                                                                            dimensionName: c.weakestDimension || "Overall QA",
                                                                            repId: effectiveRepId,
                                                                            repName: effectiveRepName
                                                                        });
                                                                    }}
                                                                    className="px-2.5 py-1 rounded text-xs font-bold border transition-colors inline-flex items-center gap-1 text-slate-300 hover:text-white hover:bg-slate-700/50 cursor-pointer"
                                                                    style={{ background: T.panel, borderColor: T.panelBorder }}
                                                                >
                                                                    Inspect Evidence →
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <p className="text-xs text-slate-400 italic py-1">No recent calls recorded in this time range.</p>
                                            )}
                                        </div>
                                    </div>

                                    {/* ── RIGHT COLUMN: MANAGER REVIEW & ACTIVE COACHING WORKSPACE (Col span 5) ── */}
                                    <div className="lg:col-span-5 xl:col-span-5 space-y-5">
                                        {/* Active Coaching Actions Card */}
                                        <div
                                            id="active-coaching-section"
                                            className="rounded-2xl border p-5 shadow-xl space-y-4"
                                            style={{ background: T.panel, borderColor: T.panelBorder }}
                                        >
                                            <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: T.panelBorder }}>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-2 h-2 rounded-full bg-amber-400" />
                                                        <h3 className="text-xs font-black uppercase tracking-wider text-white">
                                                            Active Coaching Actions
                                                        </h3>
                                                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                                            {repActiveActions.length} Active
                                                        </span>
                                                    </div>
                                                    <p className="text-[11px] text-slate-400 mt-0.5">
                                                        Manager Workflows for {scopedRep?.repName || selectedMemberName}
                                                    </p>
                                                </div>
                                                <button
                                                    onClick={() => setCreateActionModal({
                                                        repId: scopedRep?.repId,
                                                        repName: scopedRep?.repName,
                                                        dimensionName: scopedRep?.weakestDimension,
                                                        title: `Coaching Plan for ${scopedRep?.repName}`
                                                    })}
                                                    className="px-2.5 py-1 rounded-lg text-xs font-bold border transition-all flex items-center gap-1 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/15 cursor-pointer shadow-sm"
                                                >
                                                    <Plus size={11} /> New Action
                                                </button>
                                            </div>

                                            {/* List of active actions scoped to this rep */}
                                            {repActiveActions.length === 0 ? (
                                                <div className="p-6 rounded-xl border border-dashed text-center space-y-3 bg-slate-900/40" style={{ borderColor: T.panelBorder }}>
                                                    <div className="w-9 h-9 rounded-full bg-slate-800/80 border border-slate-700/60 flex items-center justify-center mx-auto text-slate-400">
                                                        <Target size={16} />
                                                    </div>
                                                    <div>
                                                        <p className="text-xs font-semibold text-slate-200">
                                                            No Active Coaching Actions
                                                        </p>
                                                        <p className="text-[11px] text-slate-400 mt-0.5 max-w-xs mx-auto leading-relaxed">
                                                            No active coaching workflows currently assigned to {scopedRep?.repName || selectedMemberName}.
                                                        </p>
                                                    </div>
                                                    <button
                                                        onClick={() => setCreateActionModal({
                                                            repId: scopedRep?.repId,
                                                            repName: scopedRep?.repName,
                                                            dimensionName: scopedRep?.weakestDimension,
                                                            title: `Coaching Plan for ${scopedRep?.repName}`
                                                        })}
                                                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-sm hover:shadow-emerald-900/20 cursor-pointer inline-flex items-center gap-1.5"
                                                    >
                                                        <Plus size={13} /> Create Coaching Action
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="space-y-3">
                                                    {repActiveActions.map((action) => {
                                                        const isOpen = action.status === "OPEN";
                                                        const isInProgress = action.status === "IN_PROGRESS";
                                                        const statusBadge = isOpen
                                                            ? { label: "OPEN", bg: "bg-blue-500/15", text: "text-blue-400", border: "border-blue-500/30" }
                                                            : { label: "IN PROGRESS", bg: "bg-amber-500/15", text: "text-amber-400", border: "border-amber-500/30" };

                                                        return (
                                                            <div
                                                                key={action.id}
                                                                className="p-3.5 rounded-xl border space-y-2.5 transition-all hover:border-slate-600/70"
                                                                style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                                            >
                                                                <div className="flex items-start justify-between gap-2">
                                                                    <div className="min-w-0 flex-1">
                                                                        <div className="flex items-center gap-2 flex-wrap">
                                                                            <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${statusBadge.bg} ${statusBadge.text} ${statusBadge.border}`}>
                                                                                {statusBadge.label}
                                                                            </span>
                                                                            <h4 className="text-xs font-bold text-white truncate">
                                                                                {action.title}
                                                                            </h4>
                                                                        </div>
                                                                        <p className="text-[11px] text-slate-300 mt-1 flex items-center gap-1.5 flex-wrap">
                                                                            <span className="font-semibold text-emerald-400">{action.repName}</span>
                                                                            {action.sourceCompetency && (
                                                                                <span className="text-[10px] text-slate-400">· Focus: <strong className="text-slate-200">{action.sourceCompetency}</strong></span>
                                                                            )}
                                                                            {action.dueDate && (
                                                                                <span className="text-[10px] text-slate-400">· Due: {new Date(action.dueDate).toLocaleDateString()}</span>
                                                                            )}
                                                                        </p>
                                                                    </div>
                                                                </div>

                                                                {action.notes && (
                                                                    <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed bg-slate-900/40 p-2.5 rounded-lg border border-slate-800/80">
                                                                        {action.notes}
                                                                    </p>
                                                                )}

                                                                <div className="flex items-center justify-between pt-2 border-t text-[10px] text-slate-400 flex-wrap gap-2" style={{ borderColor: T.panelBorder }}>
                                                                    <div>
                                                                        {action.sourceCallId ? (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => {
                                                                                    setSelectedEvidenceCall({
                                                                                        callId: action.sourceCallId,
                                                                                        dimensionKey: action.sourceCompetency ? action.sourceCompetency.toLowerCase().replace(/\s+/g, '') : "overallScore",
                                                                                        dimensionName: action.sourceCompetency || "Competency",
                                                                                        repId: action.repId,
                                                                                        repName: action.repName
                                                                                    });
                                                                                }}
                                                                                className="text-blue-400 hover:underline inline-flex items-center gap-1 font-semibold cursor-pointer"
                                                                            >
                                                                                <FileText size={10} /> Source: Call #{action.sourceCallId} ↗
                                                                            </button>
                                                                        ) : (
                                                                            <span className="text-slate-500">Source: Identified in QA Review</span>
                                                                        )}
                                                                    </div>

                                                                    {/* Action Status Controls */}
                                                                    <div className="flex items-center gap-1.5">
                                                                        {isOpen && (
                                                                            <>
                                                                                <button
                                                                                    onClick={() => handleUpdateActionStatus(action.id, "IN_PROGRESS")}
                                                                                    className="px-2 py-1 rounded text-[10px] font-bold border border-amber-500/40 text-amber-400 hover:bg-amber-500/15 flex items-center gap-1 cursor-pointer transition-colors"
                                                                                    title="Start Action"
                                                                                >
                                                                                    <Play size={9} /> Start
                                                                                </button>
                                                                                <button
                                                                                    onClick={() => handleUpdateActionStatus(action.id, "COMPLETED")}
                                                                                    className="px-2 py-1 rounded text-[10px] font-bold border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/15 flex items-center gap-1 cursor-pointer transition-colors"
                                                                                    title="Mark Completed"
                                                                                >
                                                                                    <CheckCheck size={9} /> Complete
                                                                                </button>
                                                                            </>
                                                                        )}
                                                                        {isInProgress && (
                                                                            <button
                                                                                onClick={() => handleUpdateActionStatus(action.id, "COMPLETED")}
                                                                                className="px-2 py-1 rounded text-[10px] font-bold border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/15 flex items-center gap-1 cursor-pointer transition-colors"
                                                                                title="Mark Completed"
                                                                            >
                                                                                <CheckCheck size={9} /> Complete
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}

                                            {/* Collapsible Completed Actions & Phase 5C-P1 Closed-Loop Coaching Measurement */}
                                            {repCompletedActions.length > 0 && (
                                                <div className="pt-2 border-t mt-2" style={{ borderColor: T.panelBorder }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowCompleted(!showCompleted)}
                                                        className="text-[11px] font-bold text-slate-400 hover:text-white flex items-center justify-between w-full py-1 cursor-pointer transition-colors"
                                                    >
                                                        <span className="flex items-center gap-1.5">
                                                            <CheckCheck size={11} className="text-emerald-400" />
                                                            Completed Actions & Measurement ({repCompletedActions.length})
                                                        </span>
                                                        <ChevronDown size={11} className={`transform transition-transform duration-200 ${showCompleted ? "rotate-180" : ""}`} />
                                                    </button>
                                                    {showCompleted && (
                                                        <div className="space-y-3 pt-2">
                                                            {repCompletedActions.map(action => {
                                                                const m = action.measurement;
                                                                return (
                                                                    <div
                                                                        key={action.id}
                                                                        className="p-3.5 rounded-xl border space-y-2.5 transition-all"
                                                                        style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                                                    >
                                                                        {/* Header: Title, Competency, Completed Date */}
                                                                        <div className="flex items-start justify-between gap-2">
                                                                            <div className="min-w-0 flex-1">
                                                                                <div className="flex items-center gap-2 flex-wrap">
                                                                                    <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded border bg-emerald-500/15 text-emerald-400 border-emerald-500/30">
                                                                                        COMPLETED
                                                                                    </span>
                                                                                    <h4 className="text-xs font-bold text-white truncate">
                                                                                        {action.title}
                                                                                    </h4>
                                                                                </div>
                                                                                <p className="text-[11px] text-slate-300 mt-1 flex items-center gap-1.5 flex-wrap">
                                                                                    <span className="font-semibold text-emerald-400">{action.repName}</span>
                                                                                    {action.sourceCompetency && (
                                                                                        <span className="text-[10px] text-slate-400">· Focus: <strong className="text-slate-200">{action.sourceCompetency}</strong></span>
                                                                                    )}
                                                                                    {action.completedAt && (
                                                                                        <span className="text-[10px] text-slate-400">· Completed: {new Date(action.completedAt).toLocaleDateString()}</span>
                                                                                    )}
                                                                                </p>
                                                                            </div>
                                                                            <button
                                                                                onClick={() => handleUpdateActionStatus(action.id, "OPEN")}
                                                                                className="px-2 py-0.5 rounded text-[10px] font-bold border border-slate-600 text-slate-400 hover:bg-slate-700/50 hover:text-white flex items-center gap-1 cursor-pointer transition-colors flex-shrink-0"
                                                                                title="Reopen Action"
                                                                            >
                                                                                <RotateCcw size={9} /> Reopen
                                                                            </button>
                                                                        </div>

                                                                        {action.notes && (
                                                                            <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed bg-slate-900/40 p-2.5 rounded-lg border border-slate-800/80">
                                                                                {action.notes}
                                                                            </p>
                                                                        )}

                                                                        {action.sourceCallId && (
                                                                            <div className="text-[10px]">
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        setSelectedEvidenceCall({
                                                                                            callId: action.sourceCallId,
                                                                                            dimensionKey: action.sourceCompetency ? action.sourceCompetency.toLowerCase().replace(/\s+/g, '') : "overallScore",
                                                                                            dimensionName: action.sourceCompetency || "Competency",
                                                                                            repId: action.repId,
                                                                                            repName: action.repName
                                                                                        });
                                                                                    }}
                                                                                    className="text-blue-400 hover:underline inline-flex items-center gap-1 font-semibold cursor-pointer"
                                                                                >
                                                                                    <FileText size={10} /> Source Conversation: Call #{action.sourceCallId} ↗
                                                                                </button>
                                                                            </div>
                                                                        )}

                                                                        {/* Phase 5C-P1: Observed Post-Coaching Signal Strip */}
                                                                        {m ? (
                                                                            <div className="p-3 rounded-lg border bg-slate-900/60 space-y-2.5" style={{ borderColor: T.panelBorder }}>
                                                                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                                                                    <div className="flex items-center gap-1.5">
                                                                                        <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                                                                                            Observed Post-Coaching Signal
                                                                                        </span>
                                                                                        {m.cycleNumber > 1 && (
                                                                                            <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                                                                                Cycle {m.cycleNumber}
                                                                                            </span>
                                                                                        )}
                                                                                    </div>
                                                                                    <div className="flex items-center gap-2 flex-wrap">
                                                                                        {/* Status Badge */}
                                                                                        {m.status === "IMPROVED" && (
                                                                                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border bg-emerald-500/15 text-emerald-400 border-emerald-500/30 flex items-center gap-1">
                                                                                                <TrendingUp size={10} /> IMPROVED
                                                                                            </span>
                                                                                        )}
                                                                                        {m.status === "DECLINED" && (
                                                                                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border bg-rose-500/15 text-rose-400 border-rose-500/30 flex items-center gap-1">
                                                                                                <TrendingDown size={10} /> DECLINED
                                                                                            </span>
                                                                                        )}
                                                                                        {m.status === "UNCHANGED" && (
                                                                                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border bg-slate-500/15 text-slate-300 border-slate-500/30 flex items-center gap-1">
                                                                                                <Minus size={10} /> UNCHANGED
                                                                                            </span>
                                                                                        )}
                                                                                        {m.status === "AWAITING_CALLS" && (
                                                                                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border bg-amber-500/15 text-amber-300 border-amber-500/30 flex items-center gap-1">
                                                                                                <Clock size={10} /> AWAITING CALLS ({m.postCallCount}/3)
                                                                                            </span>
                                                                                        )}
                                                                                        {m.status === "INSUFFICIENT_DATA" && (
                                                                                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border bg-amber-500/15 text-amber-300 border-amber-500/30 flex items-center gap-1">
                                                                                                <AlertCircle size={10} /> INSUFFICIENT DATA ({m.postCallCount}/3)
                                                                                            </span>
                                                                                        )}
                                                                                        {m.status === "NO_BASELINE_DATA" && (
                                                                                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border bg-slate-500/15 text-slate-400 border-slate-500/30 flex items-center gap-1">
                                                                                                <AlertCircle size={10} /> NO BASELINE DATA ({m.baselineCallCount}/3)
                                                                                            </span>
                                                                                        )}
                                                                                        {m.status === "EXPIRED_INSUFFICIENT_DATA" && (
                                                                                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border bg-slate-500/15 text-slate-400 border-slate-500/30 flex items-center gap-1">
                                                                                                <Clock size={10} /> WINDOW EXPIRED (&lt; 3 calls)
                                                                                            </span>
                                                                                        )}

                                                                                        {/* Delta Chip */}
                                                                                        {m.observedChange != null && (
                                                                                            <span className={`text-[11px] font-mono font-black px-2 py-0.5 rounded ${
                                                                                                m.status === "IMPROVED" ? "text-emerald-400 bg-emerald-500/10" :
                                                                                                m.status === "DECLINED" ? "text-rose-400 bg-rose-500/10" :
                                                                                                "text-slate-300 bg-slate-500/10"
                                                                                            }`}>
                                                                                                {m.observedChange > 0 ? `+${m.observedChange.toFixed(1)}` : m.observedChange.toFixed(1)} pts
                                                                                            </span>
                                                                                        )}
                                                                                    </div>
                                                                                </div>

                                                                                {/* Metrics breakdown */}
                                                                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 border-t text-[10px]" style={{ borderColor: T.panelBorder }}>
                                                                                    <div>
                                                                                        <span className="text-slate-400 block font-medium">Baseline (up to 10 most recent):</span>
                                                                                        <span className="font-mono font-bold text-slate-200">
                                                                                            {m.baselineScore != null ? `${m.baselineScore.toFixed(1)} avg` : "—"}
                                                                                            <span className="text-slate-400 font-normal"> ({m.baselineCallCount} calls)</span>
                                                                                        </span>
                                                                                    </div>
                                                                                    <div>
                                                                                        <span className="text-slate-400 block font-medium">Post-Coaching (first 10 calls):</span>
                                                                                        <span className="font-mono font-bold text-slate-200">
                                                                                            {m.postScore != null ? `${m.postScore.toFixed(1)} avg` : "—"}
                                                                                            <span className="text-slate-400 font-normal"> ({m.postCallCount} calls)</span>
                                                                                        </span>
                                                                                    </div>
                                                                                    <div>
                                                                                        <span className="text-slate-400 block font-medium">Observation Window:</span>
                                                                                        <span className="font-mono font-bold text-slate-300">
                                                                                            {m.daysInPostWindow ?? (action.completedAt ? Math.min(45, Math.max(0, Math.floor((new Date() - new Date(action.completedAt)) / (1000 * 60 * 60 * 24)))) : 0)}d / 45d elapsed
                                                                                        </span>
                                                                                    </div>
                                                                                </div>

                                                                                {/* Footer: Non-causal Footnote & CTA */}
                                                                                <div className="pt-2 border-t flex items-center justify-between gap-2 flex-wrap" style={{ borderColor: T.panelBorder }}>
                                                                                    <p className="text-[9.5px] text-slate-400 italic leading-tight flex-1">
                                                                                        Observed changes reflect competency score comparisons before and after action completion. Convexa evaluates an observed change of at least ±3.0 points as a meaningful product-level signal. It does not establish direct causality.
                                                                                    </p>
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => setMeasurementEvidenceModal({
                                                                                            actionId: action.id,
                                                                                            title: action.title,
                                                                                            repName: action.repName,
                                                                                            repId: action.repId,
                                                                                            sourceCompetency: action.sourceCompetency,
                                                                                            completedAt: action.completedAt,
                                                                                            measurement: m
                                                                                        })}
                                                                                        className="px-2.5 py-1 rounded text-[10px] font-bold border border-blue-500/40 text-blue-400 hover:bg-blue-500/15 flex items-center gap-1 cursor-pointer transition-colors shadow-sm flex-shrink-0"
                                                                                    >
                                                                                        <Eye size={10} /> Review Measurement Evidence ↗
                                                                                    </button>
                                                                                </div>
                                                                            </div>
                                                                        ) : (
                                                                            <div className="p-2 rounded bg-slate-900/40 text-[10px] text-slate-400 italic">
                                                                                Measurement snapshot will be generated upon coaching completion.
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        {/* Performance Telemetry Status Card (Strict Telemetry vs Workflow Independence) */}
                                        <div
                                            className="rounded-2xl border p-5 shadow-xl space-y-3"
                                            style={{ background: T.panel, borderColor: T.panelBorder }}
                                        >
                                            <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: T.panelBorder }}>
                                                <div className="flex items-center gap-2">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-300 block">
                                                        Telemetry Deficit Signal
                                                    </span>
                                                </div>
                                                <span className="text-[10px] font-mono text-slate-400 font-semibold px-2 py-0.5 rounded bg-slate-800/80 border border-slate-700/60">
                                                    Threshold: {coachingThreshold.toFixed(0)} QA
                                                </span>
                                            </div>

                                            {scopedRep?.coachingFlag || scopedRep?.coachingStatus === "COACHING_NEEDED" ? (
                                                <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 space-y-1.5">
                                                    <div className="flex items-center gap-2">
                                                        <AlertTriangle size={14} className="text-rose-400 flex-shrink-0" />
                                                        <span className="text-xs font-black uppercase text-rose-400">
                                                            DEFICIT FLAG DETECTED
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-rose-200">
                                                        Overall score ({scopedRep.overallScore}) falls below the coaching threshold ({coachingThreshold.toFixed(0)}). Focus area: <strong>{scopedRep.weakestDimension || "Problem Resolution"}</strong>.
                                                    </p>
                                                </div>
                                            ) : (
                                                <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-1.5">
                                                    <div className="flex items-center gap-2">
                                                        <CheckCircle2 size={14} className="text-emerald-400 flex-shrink-0" />
                                                        <span className="text-xs font-black uppercase text-emerald-400">
                                                            NO DEFICIT FLAGS DETECTED
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-emerald-200">
                                                        Representative call scores ({scopedRep?.overallScore || 0} QA) comfortably exceed the coaching threshold (≥{coachingThreshold.toFixed(0)}).
                                                    </p>
                                                </div>
                                            )}

                                            <p className="text-[11px] text-slate-400 leading-relaxed pt-1 border-t" style={{ borderColor: T.panelBorder }}>
                                                <strong className="text-slate-300 font-semibold">Telemetry vs Workflow:</strong> Deficit signals evaluate call scores objectively against thresholds. Manager Actions track operational coaching accountability independently.
                                            </p>
                                        </div>

                                        {/* Performance Evidence Vault Explorer */}
                                        <div
                                            className="rounded-2xl border p-5 shadow-xl space-y-3.5"
                                            style={{ background: T.panel, borderColor: T.panelBorder }}
                                        >
                                            <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: T.panelBorder }}>
                                                <div className="flex items-center gap-2">
                                                    <Quote size={13} className="text-blue-400" />
                                                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-300">
                                                        Performance Evidence Vault
                                                    </span>
                                                </div>
                                                <span className="text-[10px] font-mono text-blue-400 font-bold px-1.5 py-0.2 rounded bg-blue-500/15 border border-blue-500/30">
                                                    {scopedRep?.callsCount || 0} Scored Calls
                                                </span>
                                            </div>

                                            <p className="text-xs text-slate-400 leading-relaxed">
                                                Inspect comprehensive call transcripts, sentiment curves, and competency evaluations for {scopedRep?.repName || selectedMemberName}.
                                            </p>

                                            <button
                                                onClick={() => setEvidenceModal({
                                                    title: `${scopedRep?.repName || selectedMemberName} · Performance Evidence`,
                                                    repName: scopedRep?.repName || selectedMemberName,
                                                    repId: scopedRep?.repId || selectedEmployeeId,
                                                    score: scopedRep?.overallScore,
                                                    teamAvg: overview?.teamQaScore,
                                                    delta: deltaVsTeam,
                                                    description: `Scored calls and competency breakdown for ${scopedRep?.repName || selectedMemberName} (${scopedRep?.callsCount || 0} call${scopedRep?.callsCount !== 1 ? "s" : ""} analyzed).`,
                                                    supportingCalls: scopedRep?.recentCalls || [],
                                                    totalEligibleCalls: scopedRep?.callsCount || (scopedRep?.recentCalls?.length ?? 0),
                                                    totalQualifyingCalls: scopedRep?.recentCalls?.length ?? 0
                                                })}
                                                className="w-full py-2.5 rounded-xl text-xs font-bold text-white shadow-md flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 transition-all cursor-pointer hover:shadow-blue-900/30"
                                            >
                                                <Quote size={13} /> Review Full Conversation Evidence →
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                                /* ── TEAM MODE: SIGNATURE REP PERFORMANCE LEADERBOARD & SYNCHRONIZED DOSSIER ── */
                                <div id="rep-leaderboard-section" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                                    {/* ── LEFT COLUMN: SIGNATURE LEADERBOARD (Col span 7 / 8) ── */}
                                    <div className="lg:col-span-7 xl:col-span-8">
                                        <div
                                            className="rounded-2xl border p-4 sm:p-5 shadow-xl space-y-4"
                                            style={{ background: T.panel, borderColor: T.panelBorder }}
                                        >
                                            {/* 1. Top Header Toolbar */}
                                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-1 border-b" style={{ borderColor: T.panelBorder }}>
                                                {/* Title & Compare Breadcrumb */}
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                                        <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-white">
                                                            Representative Leaderboard
                                                        </h2>
                                                        <span
                                                            title={COMPANY_QA_TARGET_TOOLTIP}
                                                            className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono cursor-help"
                                                        >
                                                            Company QA Target: {targetBenchmark.toFixed(1)}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-1">
                                                        <span>Team Roster</span>
                                                    </div>
                                                </div>

                                            {/* Controls: Search, Sort Dropdown */}
                                            <div className="flex flex-wrap items-center gap-2">
                                                {/* Search Rep */}
                                                <div className="relative min-w-[130px] sm:min-w-[150px]">
                                                    <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                                    <input
                                                        type="text"
                                                        value={searchRep}
                                                        onChange={(e) => setSearchRep(e.target.value)}
                                                        placeholder="Search rep..."
                                                        className="w-full text-xs pl-7 pr-6 py-1.5 rounded-lg border outline-none transition-colors"
                                                        style={{ background: T.panelHover, borderColor: T.panelBorder, color: T.text }}
                                                    />
                                                    {searchRep && (
                                                        <button
                                                            onClick={() => setSearchRep("")}
                                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white cursor-pointer"
                                                        >
                                                            ×
                                                        </button>
                                                    )}
                                                </div>

                                                {/* Metric / Sort Dropdown */}
                                                <div className="relative">
                                                    <select
                                                        value={sortBy}
                                                        onChange={(e) => setSortBy(e.target.value)}
                                                        className="text-xs font-semibold px-2.5 py-1.5 pr-7 rounded-lg border outline-none cursor-pointer appearance-none"
                                                        style={{ background: T.panelHover, borderColor: T.panelBorder, color: T.text }}
                                                    >
                                                        <option value="rank">Sort: Overall Rank</option>
                                                        <option value="qa_desc">QA Score: High → Low</option>
                                                        <option value="qa_asc">QA Score: Low → High</option>
                                                        <option value="calls_desc">Calls Analyzed</option>
                                                        <option value="trend_desc">Score Trend</option>
                                                    </select>
                                                    <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                                </div>
                                            </div>
                                        </div>

                                        {/* Leaderboard Status Filter Tabs */}
                                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-1">
                                            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl border" style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                                {[
                                                    { id: "ALL", label: "ALL", count: statusCounts.all, activeColor: "bg-slate-700 text-white shadow-sm" },
                                                    { id: "COACHING_NEEDED", label: "COACHING NEEDED", count: statusCounts.coachingNeeded, activeColor: "bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-sm" },
                                                    { id: "MONITOR", label: "MONITOR", count: statusCounts.monitor, activeColor: "bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm" },
                                                    { id: "ON_TRACK", label: "ON TRACK", count: statusCounts.onTrack, activeColor: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm" },
                                                ].map((tab) => (
                                                    <button
                                                        key={tab.id}
                                                        onClick={() => setStatusFilter(tab.id)}
                                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                                                            statusFilter === tab.id
                                                                ? tab.activeColor
                                                                : "text-slate-400 hover:text-slate-200"
                                                        }`}
                                                    >
                                                        <span>{tab.label}</span>
                                                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${statusFilter === tab.id ? "bg-black/30" : "bg-slate-800/80 text-slate-400"}`}>
                                                            {tab.count}
                                                        </span>
                                                    </button>
                                                ))}
                                            </div>

                                            {statusFilter !== "ALL" && (
                                                <button
                                                    onClick={() => setStatusFilter("ALL")}
                                                    className="text-[11px] font-bold text-slate-400 hover:text-white transition-colors cursor-pointer flex items-center gap-1"
                                                >
                                                    <span>Reset to All</span>
                                                    <span className="text-xs">×</span>
                                                </button>
                                            )}
                                        </div>

                                        {/* 2. TOP 3 EXECUTIVE SHOWCASE (PODIUM STRUCTURE IN CONVEXA DARK THEME) */}
                                        {(() => {
                                            if (!podiumLeaderboard || podiumLeaderboard.length === 0) {
                                                return null;
                                            }

                                            // Top 3 for Executive Podium (Authoritative Ranking)
                                            const rep1 = podiumLeaderboard[0] || null;
                                            const rep2 = podiumLeaderboard[1] || null;
                                            const rep3 = podiumLeaderboard[2] || null;

                                            return (
                                                <div
                                                    className="relative rounded-2xl overflow-hidden p-5 sm:p-6 text-white border"
                                                    style={{
                                                        background: "linear-gradient(180deg, rgba(30, 41, 59, 0.75) 0%, rgba(15, 23, 42, 0.95) 100%)",
                                                        borderColor: T.panelBorder,
                                                    }}
                                                >
                                                    {/* Header label inside banner */}
                                                    <div className="flex items-center justify-between text-xs pb-3 border-b border-slate-800/80">
                                                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                                            Executive Podium Showcase
                                                        </span>
                                                        <span
                                                            title={COMPANY_QA_TARGET_TOOLTIP}
                                                            className="text-[10px] font-bold text-slate-400 font-mono cursor-help"
                                                        >
                                                            Company QA Target: {targetBenchmark.toFixed(1)}
                                                        </span>
                                                    </div>

                                                    {/* Podium Columns */}
                                                    <div className="flex items-end justify-center gap-3 sm:gap-6 pt-5 pb-1 min-h-[220px]">
                                                        {/* Pedestal #2 (Left) */}
                                                        {rep2 ? (
                                                            (() => {
                                                                const tier2 = getPerformanceTier(rep2.overallScore, benchmarks, 2);
                                                                const delta2 = Math.round((rep2.overallScore - targetBenchmark) * 10) / 10;
                                                                const isSelected2 = activeRep?.repId === rep2.repId;

                                                                return (
                                                                    <div
                                                                        onClick={() => setActiveRepId(rep2.repId)}
                                                                        className={`flex flex-col items-center flex-1 max-w-[125px] sm:max-w-[145px] group cursor-pointer transition-all duration-300 ${isSelected2 ? "scale-105" : "hover:-translate-y-1"}`}
                                                                    >
                                                                        {/* Avatar & Info */}
                                                                        <div className="relative flex flex-col items-center mb-2.5">
                                                                            <div
                                                                                className={`w-12 h-12 sm:w-13 sm:h-13 rounded-full border-2 shadow-lg bg-slate-800 text-white font-black text-base flex items-center justify-center transition-all ${isSelected2 ? "border-emerald-400 ring-3 ring-emerald-500/30" : "border-slate-600 group-hover:border-slate-400"}`}
                                                                            >
                                                                                {rep2.repName.charAt(0)}
                                                                            </div>
                                                                            <p className="text-xs sm:text-sm font-bold text-white text-center truncate max-w-[105px] mt-1.5 group-hover:text-emerald-300 transition-colors">
                                                                                {rep2.repName}
                                                                            </p>
                                                                            <span className="text-xs font-mono font-bold text-emerald-400 mt-0.5">
                                                                                {rep2.overallScore} QA
                                                                            </span>
                                                                            <span
                                                                                title="Difference from the company's configured QA target."
                                                                                className="text-[10px] text-slate-400 font-medium text-center cursor-help"
                                                                            >
                                                                                {delta2 >= 0 ? `+${delta2}` : delta2} vs target
                                                                            </span>
                                                                        </div>

                                                                        {/* Pedestal Block with numeral "2" */}
                                                                        <div
                                                                            className={`w-full h-20 sm:h-24 rounded-t-xl bg-slate-800/80 border-t border-x flex flex-col items-center justify-center shadow-lg transition-all duration-300 ${isSelected2 ? "border-emerald-500/60 bg-slate-800 ring-1 ring-emerald-500/40" : "border-slate-700/60 group-hover:bg-slate-800"}`}
                                                                        >
                                                                            <span className="text-2xl sm:text-3xl font-mono font-black text-slate-400 tracking-tight">
                                                                                #02
                                                                            </span>
                                                                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                                                                                {tier2.label}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })()
                                                        ) : (
                                                            <div className="flex-1 max-w-[125px]" />
                                                        )}

                                                        {/* Pedestal #1 (Center - Elevated Champion) */}
                                                        {rep1 ? (
                                                            (() => {
                                                                const tier1 = getPerformanceTier(rep1.overallScore, benchmarks, 1);
                                                                const delta1 = Math.round((rep1.overallScore - targetBenchmark) * 10) / 10;
                                                                const isSelected1 = activeRep?.repId === rep1.repId;

                                                                return (
                                                                    <div
                                                                        onClick={() => setActiveRepId(rep1.repId)}
                                                                        className={`flex flex-col items-center flex-1 max-w-[140px] sm:max-w-[160px] group cursor-pointer transition-all duration-300 z-10 ${isSelected1 ? "scale-105" : "hover:-translate-y-1"}`}
                                                                    >
                                                                        {/* Avatar & Badge & Info */}
                                                                        <div className="relative flex flex-col items-center mb-2.5">
                                                                            <div className="flex items-center gap-1 mb-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-black uppercase tracking-wider shadow-sm">
                                                                                <Trophy size={11} className="text-amber-400" />
                                                                                #01 Leader
                                                                            </div>
                                                                            <div
                                                                                className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 shadow-xl bg-slate-800 text-white font-black text-lg flex items-center justify-center ring-4 transition-all ${isSelected1 ? "border-emerald-400 ring-emerald-500/50" : "border-amber-400/80 ring-amber-500/20 group-hover:scale-105"}`}
                                                                            >
                                                                                {rep1.repName.charAt(0)}
                                                                            </div>
                                                                            <p className="text-xs sm:text-sm font-black text-white text-center truncate max-w-[120px] mt-1.5 group-hover:text-emerald-300 transition-colors">
                                                                                {rep1.repName}
                                                                            </p>
                                                                            <span className="text-sm font-mono font-black text-emerald-400 mt-0.5">
                                                                                {rep1.overallScore} QA
                                                                            </span>
                                                                            <span
                                                                                title="Difference from the company's configured QA target."
                                                                                className="text-[10px] text-emerald-300 font-bold text-center cursor-help"
                                                                            >
                                                                                {delta1 >= 0 ? `+${delta1}` : delta1} vs target · {rep1.callsCount} calls
                                                                            </span>
                                                                        </div>

                                                                        {/* Pedestal Block with numeral "1" (Taller!) */}
                                                                        <div
                                                                            className={`w-full h-28 sm:h-32 rounded-t-xl sm:rounded-t-2xl bg-slate-800 border-t-2 border-x flex flex-col items-center justify-center shadow-2xl transition-all duration-300 ${isSelected1 ? "border-emerald-400 ring-2 ring-emerald-500/50 bg-slate-750" : "border-slate-600 group-hover:border-slate-500"}`}
                                                                        >
                                                                            <span className="text-3xl sm:text-4xl font-mono font-black text-white tracking-tight drop-shadow-md">
                                                                                #01
                                                                            </span>
                                                                            <span className="text-[10px] font-black text-emerald-400 uppercase tracking-wider mt-0.5">
                                                                                {tier1.label}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })()
                                                        ) : null}

                                                        {/* Pedestal #3 (Right) */}
                                                        {rep3 ? (
                                                            (() => {
                                                                const tier3 = getPerformanceTier(rep3.overallScore, benchmarks, 3);
                                                                const delta3 = Math.round((rep3.overallScore - targetBenchmark) * 10) / 10;
                                                                const isSelected3 = activeRep?.repId === rep3.repId;

                                                                return (
                                                                    <div
                                                                        onClick={() => setActiveRepId(rep3.repId)}
                                                                        className={`flex flex-col items-center flex-1 max-w-[125px] sm:max-w-[145px] group cursor-pointer transition-all duration-300 ${isSelected3 ? "scale-105" : "hover:-translate-y-1"}`}
                                                                    >
                                                                        {/* Avatar & Info */}
                                                                        <div className="relative flex flex-col items-center mb-2.5">
                                                                            <div
                                                                                className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 shadow-md bg-slate-800 text-white font-black text-sm flex items-center justify-center transition-all ${isSelected3 ? "border-emerald-400 ring-3 ring-emerald-500/30" : "border-slate-600 group-hover:border-slate-400"}`}
                                                                            >
                                                                                {rep3.repName.charAt(0)}
                                                                            </div>
                                                                            <p className="text-xs sm:text-sm font-bold text-white text-center truncate max-w-[105px] mt-1.5 group-hover:text-emerald-300 transition-colors">
                                                                                {rep3.repName}
                                                                            </p>
                                                                            <span className="text-xs font-mono font-bold text-emerald-400 mt-0.5">
                                                                                {rep3.overallScore} QA
                                                                            </span>
                                                                            <span
                                                                                title="Difference from the company's configured QA target."
                                                                                className="text-[10px] text-slate-400 font-medium text-center cursor-help"
                                                                            >
                                                                                {delta3 >= 0 ? `+${delta3}` : delta3} vs target
                                                                            </span>
                                                                        </div>

                                                                        {/* Pedestal Block with numeral "3" */}
                                                                        <div
                                                                            className={`w-full h-16 sm:h-18 rounded-t-xl bg-slate-850/70 border-t border-x flex flex-col items-center justify-center shadow-md transition-all duration-300 ${isSelected3 ? "border-emerald-500/60 bg-slate-800 ring-1 ring-emerald-500/40" : "border-slate-800 group-hover:bg-slate-800"}`}
                                                                        >
                                                                            <span className="text-xl sm:text-2xl font-mono font-black text-slate-400 tracking-tight">
                                                                                #03
                                                                            </span>
                                                                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                                                                                {tier3.label}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })()
                                                        ) : (
                                                            <div className="flex-1 max-w-[125px]" />
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })()}

                                        {/* 3. RANKED REP LIST (BELOW THE PODIUM) */}
                                        <div className="space-y-1.5 pt-1">
                                            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-400 px-3 pb-1">
                                                <span>Representative & Performance Status</span>
                                                <span>QA Attainment vs {targetBenchmark.toFixed(1)} & Trend</span>
                                            </div>

                                            {filteredAndSortedLeaderboard.length === 0 ? (
                                                <div className="p-8 text-center rounded-xl border" style={{ background: T.panelHover, borderColor: T.panelBorder, color: T.textMuted }}>
                                                    <p className="text-xs font-semibold">
                                                        No representatives found matching {searchRep ? `"${searchRep}"` : "the selected status filter"}.
                                                    </p>
                                                    <div className="mt-2 flex items-center justify-center gap-3">
                                                        {searchRep && (
                                                            <button onClick={() => setSearchRep("")} className="text-xs text-emerald-400 hover:underline cursor-pointer">
                                                                Clear search
                                                            </button>
                                                        )}
                                                        {statusFilter !== "ALL" && (
                                                            <button onClick={() => setStatusFilter("ALL")} className="text-xs text-emerald-400 hover:underline cursor-pointer">
                                                                Show all representatives
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            ) : (
                                                filteredAndSortedLeaderboard.map((rep) => {
                                                const isSelected = activeRep?.repId === rep.repId;
                                                const tier = getPerformanceTier(rep.overallScore, benchmarks, rep.rank);
                                                const delta = Math.round((rep.overallScore - targetBenchmark) * 10) / 10;

                                                return (
                                                    <div
                                                        key={rep.repId}
                                                        onClick={() => setActiveRepId(rep.repId)}
                                                        className={`p-3 sm:p-3.5 rounded-xl border transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 group ${
                                                            isSelected
                                                                ? "bg-slate-800/80 border-emerald-500/50 ring-1 ring-emerald-500/40 shadow-sm"
                                                                : "border-slate-800/80 bg-slate-900/40 hover:bg-slate-800/60 hover:border-slate-700"
                                                        }`}
                                                    >
                                                        {/* Left: Rank, Avatar, Name & Status */}
                                                        <div className="flex items-center gap-3 min-w-0">
                                                            {/* Rank Number */}
                                                            <span className="w-6 text-center font-mono font-bold text-xs text-slate-400 group-hover:text-white transition-colors flex-shrink-0">
                                                                #{rep.rank < 10 ? `0${rep.rank}` : rep.rank}
                                                            </span>

                                                            {/* Avatar */}
                                                            <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center font-black text-xs text-white bg-slate-800 border flex-shrink-0 transition-colors ${isSelected ? "border-emerald-400 ring-2 ring-emerald-500/20" : "border-slate-700 group-hover:border-slate-500"}`}>
                                                                {rep.repName.charAt(0)}
                                                            </div>

                                                            {/* Name & Subtitle */}
                                                            <div className="min-w-0">
                                                                <div className="flex items-center gap-2 flex-wrap">
                                                                    <h4 className={`text-xs sm:text-sm font-bold truncate transition-colors ${isSelected ? "text-emerald-400" : "text-white group-hover:text-emerald-300"}`}>
                                                                        {rep.repName}
                                                                    </h4>
                                                                    <span className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded border ${tier.bgClass} ${tier.textClass} ${tier.borderClass}`}>
                                                                        {tier.label}
                                                                    </span>
                                                                </div>
                                                                <p className="text-[11px] text-slate-400 truncate mt-0.5 flex items-center gap-2">
                                                                    <span>{rep.department || "Sales"} · {rep.callsCount} call{rep.callsCount !== 1 ? "s" : ""} analyzed</span>
                                                                    {isIndividualMode && (
                                                                        <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">
                                                                            Team Rank: #{rep.rank} of {overview.totalTeamMembers || overview.activeRepsCount || 1}
                                                                        </span>
                                                                    )}
                                                                </p>
                                                            </div>
                                                        </div>

                                                        {/* Right: Score, Delta vs Target, Trend Indicator */}
                                                        <div className="flex items-center gap-3 sm:gap-4 flex-shrink-0">
                                                            {/* Score & Target Delta */}
                                                            <div className="text-right">
                                                                <span className="font-mono text-xs sm:text-sm font-black text-white block">
                                                                    {rep.overallScore} <span className="text-[10px] text-slate-400 font-normal">QA</span>
                                                                </span>
                                                                <span
                                                                    title="Difference from the company's configured QA target."
                                                                    className={`text-[10px] font-bold block cursor-help ${delta >= 0 ? "text-emerald-400" : "text-amber-400"}`}
                                                                >
                                                                    {delta >= 0 ? `+${delta}` : delta} vs target
                                                                </span>
                                                            </div>

                                                            {/* Score Trend */}
                                                            <div className="min-w-[70px] text-right">
                                                                {rep.scoreDelta != null ? (
                                                                    rep.scoreDelta >= 0 ? (
                                                                        <span className="inline-flex items-center gap-0.5 text-xs font-bold text-emerald-400">
                                                                            <ArrowUpRight size={13} /> +{rep.scoreDelta} pts
                                                                        </span>
                                                                    ) : (
                                                                        <span className="inline-flex items-center gap-0.5 text-xs font-bold text-rose-400">
                                                                            <ArrowDownRight size={13} /> {rep.scoreDelta} pts
                                                                        </span>
                                                                    )
                                                                ) : (
                                                                    <span className="text-xs text-slate-500 font-medium">– Baseline</span>
                                                                )}
                                                                <span className="text-[9px] text-slate-500 block">vs prior</span>
                                                            </div>

                                                            <div className={`w-1.5 h-1.5 rounded-full transition-colors ${isSelected ? "bg-emerald-400" : "bg-transparent group-hover:bg-slate-600"}`} />
                                                        </div>
                                                    </div>
                                                );
                                            }))}
                                        </div>
                                    </div>
                                </div>

                                {/* ── RIGHT COLUMN: SELECTED REPRESENTATIVE DOSSIER (Col span 5 / 4) ── */}
                                <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20">
                                    {activeRep ? (
                                        (() => {
                                            const tier = getPerformanceTier(activeRep.overallScore, benchmarks, activeRep.rank);
                                            const deltaVsTarget = Math.round((activeRep.overallScore - targetBenchmark) * 10) / 10;

                                            // Calculate distinct dates with scored calls for activeRep
                                            const activeRepDistinctDates = (() => {
                                                const dates = new Set();

                                                // 1. From activeRep.recentCalls
                                                (activeRep.recentCalls || []).forEach(c => {
                                                    const raw = c?.createdAt || c?.callDate;
                                                    if (raw) {
                                                        const d = typeof raw === "string" ? raw.split("T")[0] : new Date(raw).toISOString().split("T")[0];
                                                        if (d && d.length === 10) dates.add(d);
                                                    }
                                                });

                                                // 2. From matrix cells for this rep
                                                const matrixRow = (performanceData?.matrix || []).find(r => r.repId === activeRep.repId);
                                                if (matrixRow?.cells) {
                                                    matrixRow.cells.forEach(cell => {
                                                        (cell.supportingCalls || []).forEach(c => {
                                                            const raw = c?.createdAt || c?.callDate;
                                                            if (raw) {
                                                                const d = typeof raw === "string" ? raw.split("T")[0] : new Date(raw).toISOString().split("T")[0];
                                                                if (d && d.length === 10) dates.add(d);
                                                            }
                                                        });
                                                    });
                                                }

                                                // 3. From repDrilldown if scoped to this rep
                                                if (drilldownRep?.repId === activeRep.repId || String(selectedEmployeeId) === String(activeRep.repId)) {
                                                    (drilldownRep?.recentCalls || []).forEach(c => {
                                                        const raw = c?.createdAt || c?.callDate;
                                                        if (raw) {
                                                            const d = typeof raw === "string" ? raw.split("T")[0] : new Date(raw).toISOString().split("T")[0];
                                                            if (d && d.length === 10) dates.add(d);
                                                        }
                                                    });
                                                    (drilldownRep?.supportingCalls || []).forEach(c => {
                                                        const raw = c?.createdAt || c?.callDate;
                                                        if (raw) {
                                                            const d = typeof raw === "string" ? raw.split("T")[0] : new Date(raw).toISOString().split("T")[0];
                                                            if (d && d.length === 10) dates.add(d);
                                                        }
                                                    });
                                                }

                                                // 4. From trends if in individual mode
                                                if (String(selectedEmployeeId) === String(activeRep.repId) && Array.isArray(performanceData?.trends)) {
                                                    performanceData.trends.forEach(t => {
                                                        if (t?.date) dates.add(t.date);
                                                    });
                                                }

                                                return dates;
                                            })();

                                            const repCallsCount = activeRep.callsCount ?? 0;
                                            const distinctDatesCount = repCallsCount === 0 ? 0 : (activeRepDistinctDates.size > 0 ? activeRepDistinctDates.size : 1);
                                            const isZeroCalls = repCallsCount === 0;
                                            const hasInsufficientDates = !isZeroCalls && distinctDatesCount < 2;

                                            // 4 Core Competencies mapped to real Convexa dimensions
                                            const competencies = [
                                                {
                                                    key: "comm",
                                                    title: "Communication",
                                                    score: activeRep.communication || (activeRep.dimensionDetails?.find(d => d.dimensionKey === "communication")?.score) || 0,
                                                    icon: MessageSquare,
                                                    iconBg: "bg-indigo-500/15 text-indigo-400 border-indigo-500/30",
                                                },
                                                {
                                                    key: "csat",
                                                    title: "Customer Satisfaction",
                                                    score: activeRep.customerSatisfaction || (activeRep.dimensionDetails?.find(d => d.dimensionKey === "customerSatisfaction")?.score) || 0,
                                                    icon: Smile,
                                                    iconBg: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
                                                },
                                                {
                                                    key: "resol",
                                                    title: "Problem Resolution",
                                                    score: activeRep.problemResolution || (activeRep.dimensionDetails?.find(d => d.dimensionKey === "problemResolution")?.score) || 0,
                                                    icon: Shield,
                                                    iconBg: "bg-purple-500/15 text-purple-400 border-purple-500/30",
                                                },
                                                {
                                                    key: "prof",
                                                    title: "Professionalism",
                                                    score: activeRep.professionalism || (activeRep.dimensionDetails?.find(d => d.dimensionKey === "professionalism")?.score) || 0,
                                                    icon: Award,
                                                    iconBg: "bg-amber-500/15 text-amber-400 border-amber-500/30",
                                                },
                                            ];

                                            return (
                                                <div
                                                    className="rounded-2xl border p-5 sm:p-5.5 shadow-xl space-y-4"
                                                    style={{ background: T.panel, borderColor: T.panelBorder }}
                                                >
                                                    {/* Top Section: Avatar, Name, Status Designation (No fake stars/levels) */}
                                                    <div className="flex items-center gap-3.5 pb-3 border-b" style={{ borderColor: T.panelBorder }}>
                                                        {/* Avatar with status ring */}
                                                        <div className={`w-13 h-13 sm:w-14 sm:h-14 rounded-full p-0.5 border-2 flex-shrink-0 flex items-center justify-center ${tier.borderClass} ${tier.ringClass} ring-2`}>
                                                            <div className="w-full h-full rounded-full bg-slate-800 flex items-center justify-center font-black text-base text-white">
                                                                {activeRep.repName.charAt(0)}
                                                            </div>
                                                        </div>

                                                        {/* Identity & Status */}
                                                        <div className="min-w-0 flex-1">
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                <h3 className="text-base font-black text-white truncate tracking-tight">
                                                                    {activeRep.repName}
                                                                </h3>
                                                                <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${tier.bgClass} ${tier.textClass} ${tier.borderClass}`}>
                                                                    {tier.label}
                                                                </span>
                                                            </div>
                                                            <p className="text-xs text-slate-400 truncate mt-0.5">
                                                                {activeRep.department || activeRep.repEmail || "Sales Representative"} · Rank #{activeRep.rank}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    {/* Executive Key Metric Cards (4 compact chips) */}
                                                    <div className="grid grid-cols-4 gap-1.5">
                                                        <div className="p-2 rounded-lg border text-center flex flex-col justify-center" style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                                            <span className="text-[9px] font-bold uppercase tracking-wider block text-slate-400">QA Score</span>
                                                            <span className="text-sm sm:text-base font-mono font-black mt-0.5 block text-white">
                                                                {activeRep.overallScore}
                                                            </span>
                                                        </div>
                                                        <div className="p-2 rounded-lg border text-center flex flex-col justify-center" style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                                            <span className="text-[9px] font-bold uppercase tracking-wider block text-slate-400">vs Target</span>
                                                            <span className={`text-sm sm:text-base font-mono font-black mt-0.5 block ${deltaVsTarget >= 0 ? "text-emerald-400" : "text-amber-400"}`}>
                                                                {deltaVsTarget >= 0 ? `+${deltaVsTarget}` : deltaVsTarget}
                                                            </span>
                                                        </div>
                                                        <div
                                                            className={`p-2 rounded-lg border text-center flex flex-col justify-center ${isZeroCalls || hasInsufficientDates ? "cursor-help" : ""}`}
                                                            style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                                            title={
                                                                isZeroCalls
                                                                    ? "No scored conversations are available for this representative in the selected time range."
                                                                    : hasInsufficientDates
                                                                    ? `Not enough historical data to calculate a trend. This representative has scored calls on only ${distinctDatesCount} distinct date${distinctDatesCount === 1 ? "" : "s"}. At least 2 dates are required.`
                                                                    : undefined
                                                            }
                                                        >
                                                            <span className="text-[9px] font-bold uppercase tracking-wider block text-slate-400">Trend</span>
                                                            <span className="text-sm sm:text-base font-mono font-black mt-0.5 block">
                                                                {isZeroCalls || hasInsufficientDates ? (
                                                                    <span className="text-slate-500">—</span>
                                                                ) : activeRep.scoreDelta != null ? (
                                                                    <span className={activeRep.scoreDelta >= 0 ? "text-emerald-400" : "text-rose-400"}>
                                                                        {activeRep.scoreDelta >= 0 ? `+${activeRep.scoreDelta} pts` : `${activeRep.scoreDelta} pts`}
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-slate-500">–</span>
                                                                )}
                                                            </span>
                                                            {isZeroCalls && (
                                                                <span className="text-[9px] font-medium text-slate-400 block -mt-0.5 font-mono">
                                                                    0 calls
                                                                </span>
                                                            )}
                                                            {hasInsufficientDates && (
                                                                <span className="text-[9px] font-medium text-slate-400 block -mt-0.5 font-mono">
                                                                    {distinctDatesCount} date{distinctDatesCount === 1 ? "" : "s"}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="p-2 rounded-lg border text-center flex flex-col justify-center" style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                                            <span className="text-[9px] font-bold uppercase tracking-wider block text-slate-400">Calls</span>
                                                            <span className="text-sm sm:text-base font-mono font-black mt-0.5 block text-white">
                                                                {activeRep.callsCount}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    {/* Observed Execution Strengths */}
                                                    <div className="space-y-2 pt-1">
                                                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                                                            Observed Strengths & Drivers
                                                        </span>
                                                        <div className="space-y-1.5">
                                                            {activeRep.strongestDimension && (
                                                                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                                                                    <CheckCircle2 size={13} className="text-emerald-400 flex-shrink-0" />
                                                                    <span>Top Competency: {activeRep.strongestDimension}</span>
                                                                </div>
                                                            )}
                                                            {normalizeTextList(activeRep.strengths).slice(0, 2).map((str, idx) => (
                                                                <div
                                                                    key={idx}
                                                                    className="p-2 rounded-lg border text-xs leading-relaxed"
                                                                    style={{ background: T.panelHover, borderColor: T.panelBorder, color: T.text }}
                                                                >
                                                                    <span className="italic">"{str}"</span>
                                                                </div>
                                                            ))}
                                                            {!activeRep.strongestDimension && normalizeTextList(activeRep.strengths).length === 0 && (
                                                                <p className="text-xs text-slate-400 italic">No specific strengths recorded in this period.</p>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Core Competencies Matrix (The Reference "Achievements" 2x2 Grid pattern) */}
                                                    <div className="space-y-2 pt-1 border-t" style={{ borderColor: T.panelBorder }}>
                                                        <div className="flex items-center justify-between">
                                                            <span
                                                                title={COMPANY_QA_TARGET_TOOLTIP}
                                                                className="text-[10px] font-black uppercase tracking-wider text-slate-400 cursor-help"
                                                            >
                                                                Core Competencies vs Company QA Target
                                                            </span>
                                                            <span
                                                                title={COMPANY_QA_TARGET_TOOLTIP}
                                                                className="text-[10px] font-mono font-bold text-slate-400 cursor-help"
                                                            >
                                                                Target: {targetBenchmark.toFixed(1)}
                                                            </span>
                                                        </div>

                                                        {/* 2x2 Grid of Competency Cards */}
                                                        <div className="grid grid-cols-2 gap-2">
                                                            {competencies.map((item) => {
                                                                const isAbove = item.score >= targetBenchmark;
                                                                const diff = Math.round((item.score - targetBenchmark) * 10) / 10;

                                                                return (
                                                                    <div
                                                                        key={item.key}
                                                                        className="p-2.5 rounded-xl border border-slate-800 bg-slate-900/60 hover:bg-slate-800/50 transition-colors flex items-center gap-2.5"
                                                                    >
                                                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center border flex-shrink-0 ${item.iconBg}`}>
                                                                            <item.icon size={15} />
                                                                        </div>
                                                                        <div className="min-w-0 flex-1">
                                                                            <div className="flex items-center justify-between">
                                                                                <span className="text-sm font-black font-mono text-white">
                                                                                    {item.score}
                                                                                </span>
                                                                                <span
                                                                                    title="Difference from the company's configured QA target."
                                                                                    className={`text-[9px] font-mono font-bold cursor-help ${isAbove ? "text-emerald-400" : "text-amber-400"}`}
                                                                                >
                                                                                    {diff >= 0 ? `+${diff}` : diff}
                                                                                </span>
                                                                            </div>
                                                                            <p className="text-[11px] font-medium text-slate-300 truncate mt-0.5">
                                                                                {item.title}
                                                                            </p>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>

                                                    {/* Benchmark Attainment (The Reference "Overall Completion" pattern) */}
                                                    <div className="space-y-1.5 pt-1 border-t" style={{ borderColor: T.panelBorder }}>
                                                        <div className="flex items-center justify-between text-xs font-semibold">
                                                            <span className="text-slate-300 text-[11px]">Benchmark Attainment</span>
                                                            <span className="font-mono font-black text-white text-xs">
                                                                {Math.min(Math.round(activeRep.overallScore), 100)}% of Target ({targetBenchmark.toFixed(1)})
                                                            </span>
                                                        </div>

                                                        {/* Attainment Progress Track */}
                                                        <div className="w-full h-2 rounded-full bg-slate-800 border border-slate-700/50 overflow-hidden relative shadow-inner">
                                                            <div
                                                                className={`h-full rounded-full transition-all duration-700 ${activeRep.overallScore >= targetBenchmark ? "bg-emerald-500" : activeRep.overallScore >= coachingThreshold ? "bg-amber-500" : "bg-rose-500"}`}
                                                                style={{ width: `${Math.min(activeRep.overallScore, 100)}%` }}
                                                            />
                                                        </div>

                                                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                                                            <span
                                                                title={COMPANY_QA_TARGET_TOOLTIP}
                                                                className="cursor-help"
                                                            >
                                                                Company QA Target: {targetBenchmark.toFixed(1)}
                                                            </span>
                                                            <span
                                                                title="Difference from the company's configured QA target."
                                                                className={`cursor-help ${deltaVsTarget >= 0 ? "text-emerald-400 font-bold" : "text-amber-400 font-bold"}`}
                                                            >
                                                                {deltaVsTarget >= 0 ? `+${deltaVsTarget} pts above target` : `${deltaVsTarget} pts below target`}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    {/* Coaching Focus Areas */}
                                                    {(() => {
                                                        const focusItems = normalizeTextList(activeRep.improvements);
                                                        if (!focusItems.length) return null;
                                                        return (
                                                            <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: T.panelBorder }}>
                                                                <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 block">
                                                                    Coaching Focus
                                                                </span>
                                                                <ul className="space-y-1.5 text-xs text-slate-300">
                                                                    {focusItems.slice(0, 2).map((imp, idx) => (
                                                                        <li key={idx} className="flex items-start gap-2 leading-relaxed">
                                                                            <AlertTriangle size={12} className="text-amber-400 mt-0.5 flex-shrink-0" />
                                                                            <span className="break-words">{imp}</span>
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            </div>
                                                        );
                                                    })()}

                                                    {/* Recent Scored Calls (Quick inspect) */}
                                                    {activeRep.recentCalls?.length > 0 && (
                                                        <div className="space-y-1.5 pt-1 border-t" style={{ borderColor: T.panelBorder }}>
                                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                                                Recent Scored Calls ({activeRep.recentCalls.length})
                                                            </span>
                                                            <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                                                                {activeRep.recentCalls.slice(0, 2).map((c, i) => (
                                                                    <div
                                                                        key={c.callId || i}
                                                                        className="p-1.5 rounded-lg border flex items-center justify-between gap-2 text-xs"
                                                                        style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                                                    >
                                                                        <div className="min-w-0 flex-1">
                                                                            <p className="font-bold truncate text-white text-[11px]">
                                                                                {c.fileName || `Call #${c.callId}`}
                                                                            </p>
                                                                            <span className="text-[10px] text-slate-400">
                                                                                {c.createdAt ? new Date(c.createdAt).toLocaleDateString() : ""}
                                                                            </span>
                                                                        </div>
                                                                        <div className="flex items-center gap-1.5 flex-shrink-0">
                                                                            {c.overallScore != null && (
                                                                                <span className="text-xs font-mono font-black" style={{ color: c.overallScore >= targetBenchmark ? "#34d399" : "#fbbf24" }}>
                                                                                    {c.overallScore}
                                                                                </span>
                                                                            )}
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => {
                                                                                    setSelectedEvidenceCall({
                                                                                        callId: c.callId,
                                                                                        dimensionKey: "overallScore",
                                                                                        dimensionName: "Overall QA",
                                                                                        repId: activeRep.repId,
                                                                                        repName: activeRep.repName
                                                                                    });
                                                                                }}
                                                                                className="px-1.5 py-0.5 rounded text-[10px] font-bold border transition-colors inline-flex items-center gap-0.5 text-slate-300 hover:text-white cursor-pointer"
                                                                                style={{ background: T.panel, borderColor: T.panelBorder }}
                                                                            >
                                                                                Inspect <ArrowRight size={8} />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Section: Action Buttons */}
                                                    <div className="pt-2 border-t space-y-2" style={{ borderColor: T.panelBorder }}>
                                                        <button
                                                            onClick={() => setEvidenceModal({
                                                                title: `${activeRep.repName} · Performance Evidence`,
                                                                repName: activeRep.repName,
                                                                repId: activeRep.repId,
                                                                score: activeRep.overallScore,
                                                                teamAvg: overview?.teamQaScore,
                                                                delta: overview?.teamQaScore != null ? Math.round((activeRep.overallScore - overview.teamQaScore) * 10) / 10 : 0,
                                                                description: `Scored calls and competency breakdown for ${activeRep.repName} (${activeRep.callsCount} call${activeRep.callsCount !== 1 ? "s" : ""} analyzed).`,
                                                                supportingCalls: activeRep.recentCalls || [],
                                                                totalEligibleCalls: activeRep.callsCount || (activeRep.recentCalls?.length ?? 0),
                                                                totalQualifyingCalls: activeRep.recentCalls?.length ?? 0
                                                            })}
                                                            className="w-full py-2.5 rounded-xl text-xs font-bold text-white shadow-md flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 transition-colors cursor-pointer"
                                                        >
                                                            <Quote size={13} /> Review Performance Evidence →
                                                        </button>
                                                        <button
                                                            onClick={() => setCreateActionModal({
                                                                repId: activeRep.repId,
                                                                repName: activeRep.repName,
                                                                title: `Coaching Plan for ${activeRep.repName}`,
                                                                notes: normalizeTextList(activeRep.improvements).length ? `Focus on: ${normalizeTextList(activeRep.improvements).join("; ")}` : ""
                                                            })}
                                                            className="w-full py-2 rounded-xl text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10 cursor-pointer"
                                                        >
                                                            <Plus size={12} /> Create Coaching Action
                                                        </button>
                                                        <button
                                                            onClick={() => handleEmployeeChange(activeRep.repId)}
                                                            className="w-full py-2 rounded-xl text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 text-slate-300 hover:text-white cursor-pointer"
                                                            style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                                            title="Filter entire dashboard to this representative"
                                                        >
                                                            <Filter size={11} /> Scope Dashboard to Rep
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })()
                                    ) : (
                                        <Panel T={T} className="p-8 text-center text-xs" style={{ color: T.textMuted }}>
                                            Select any representative from the leaderboard to view their performance dossier.
                                        </Panel>
                                    )}
                                </div>
                            </div>
                        )}

                            {/* ── SECTION 3: PEER STANDING & TEAM BENCHMARK COMPARISON (INDIVIDUAL) / TEAM DISTRIBUTION (TEAM) ── */}
                            {isIndividualMode ? (
                                <Panel T={T} className="p-4 sm:p-5 space-y-3">
                                    <SectionHeading
                                        T={T}
                                        title="Peer Standing & Team Benchmark Comparison"
                                        subtitle={`Comparative standing of ${scopedRep?.repName || selectedMemberName || "Representative"} relative to team average and company benchmark.`}
                                        right={
                                            <span className="text-xs font-bold text-slate-400">
                                                Team Rank: #{scopedRep?.rank || 1} of {overview.totalTeamMembers || overview.activeRepsCount || 1}
                                            </span>
                                        }
                                    />
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                                        <div className="p-3.5 rounded-xl border flex flex-col justify-between" style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Representative QA</span>
                                            <div className="my-2">
                                                <div className="flex items-baseline gap-2">
                                                    <span className="text-2xl font-mono font-black text-white">
                                                        {scopedRep?.overallScore ?? "—"}
                                                    </span>
                                                    <span className="text-xs font-semibold text-slate-400">/ 100</span>
                                                </div>
                                                <p className="text-xs font-semibold text-emerald-400 mt-0.5">
                                                    {getPerformanceTier(scopedRep?.overallScore, benchmarks, scopedRep?.rank).label}
                                                </p>
                                            </div>
                                            <div className="text-[10px] text-slate-400 pt-1 border-t" style={{ borderColor: T.panelBorder }}>
                                                {scopedRep?.callsCount || 0} scored call{scopedRep?.callsCount !== 1 ? "s" : ""} evaluated
                                            </div>
                                        </div>

                                        <div className="p-3.5 rounded-xl border flex flex-col justify-between" style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Team Standing & Rank</span>
                                            <div className="my-2">
                                                <div className="flex items-baseline gap-2">
                                                    <span className="text-2xl font-mono font-black text-white">
                                                        #{scopedRep?.rank || 1}
                                                    </span>
                                                    <span className="text-xs font-semibold text-slate-400">of {overview.totalTeamMembers || overview.activeRepsCount || 1} reps</span>
                                                </div>
                                                <p className="text-xs font-semibold text-emerald-400 mt-0.5">
                                                    Rank #{scopedRep?.rank || 1} in active team
                                                </p>
                                            </div>
                                            <div className="text-[10px] text-slate-400 pt-1 border-t" style={{ borderColor: T.panelBorder }}>
                                                Across {overview.totalTeamMembers || overview.activeRepsCount || 1} team members
                                            </div>
                                        </div>

                                        <div className="p-3.5 rounded-xl border flex flex-col justify-between" style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                            <span
                                                title={COMPANY_QA_TARGET_TOOLTIP}
                                                className="text-[10px] font-bold uppercase tracking-wider text-slate-400 cursor-help"
                                            >
                                                Company QA Target
                                            </span>
                                            <div className="my-2">
                                                <div className="flex items-baseline gap-2">
                                                    <span className="text-2xl font-mono font-black text-white">
                                                        {targetBenchmark.toFixed(1)}
                                                    </span>
                                                    <span className="text-xs font-semibold text-slate-400">QA</span>
                                                </div>
                                                <p className={`text-xs font-semibold mt-0.5 ${deltaVsTarget >= 0 ? "text-emerald-400" : "text-amber-400"}`}>
                                                    {deltaVsTarget >= 0 ? `+${deltaVsTarget} pts vs target` : `${deltaVsTarget} pts vs target`}
                                                </p>
                                            </div>
                                            <div className="text-[10px] text-slate-400 pt-1 border-t" style={{ borderColor: T.panelBorder }}>
                                                Configured in Company Settings
                                            </div>
                                        </div>

                                        <div className="p-3.5 rounded-xl border flex flex-col justify-between" style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Team Average QA</span>
                                            <div className="my-2">
                                                <div className="flex items-baseline gap-2">
                                                    <span className="text-2xl font-mono font-black text-white">
                                                        {overview.teamQaScore}
                                                    </span>
                                                    <span className="text-xs font-semibold text-slate-400">QA</span>
                                                </div>
                                                <p className={`text-xs font-semibold mt-0.5 ${deltaVsTeam >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                                    {deltaVsTeam >= 0 ? `+${deltaVsTeam} pts vs team avg` : `${deltaVsTeam} pts vs team avg`}
                                                </p>
                                            </div>
                                            <div className="text-[10px] text-slate-400 pt-1 border-t" style={{ borderColor: T.panelBorder }}>
                                                {totalCalls} total calls across {overview.activeRepsCount} active reps
                                            </div>
                                        </div>
                                    </div>
                                </Panel>
                            ) : (
                                <Panel T={T} className="p-4 sm:p-4.5 space-y-3">
                                    <SectionHeading
                                        T={T}
                                        title="Team Performance Distribution"
                                        subtitle={`Representative dispersion relative to the ${targetBenchmark.toFixed(1)} benchmark. Shows organizational consistency vs outlier skew.`}
                                        right={
                                            <span className="text-xs font-bold text-slate-400">
                                                {performanceDistribution.totalActive} Active Representatives Scored
                                            </span>
                                        }
                                    />

                                    {/* Horizontal Distribution Progress Stack */}
                                    <div className="h-3 w-full rounded-full overflow-hidden flex bg-slate-800 border" style={{ borderColor: T.panelBorder }}>
                                        {performanceDistribution.tiers.map((tier) => (
                                            tier.pct > 0 && (
                                                <div
                                                    key={tier.key}
                                                    style={{ width: `${tier.pct}%`, background: tier.color }}
                                                    className="h-full transition-all duration-500 relative group"
                                                    title={`${tier.label}: ${tier.count} reps (${tier.pct}%)`}
                                                />
                                            )
                                        ))}
                                    </div>

                                    {/* 4 Tier Columns */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
                                        {performanceDistribution.tiers.map((tier) => (
                                            <div
                                                key={tier.key}
                                                className="p-3 rounded-lg border flex flex-col justify-between gap-2"
                                                style={{ background: tier.bg, borderColor: tier.border }}
                                            >
                                                <div>
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-xs font-black" style={{ color: tier.color }}>
                                                            {tier.label}
                                                        </span>
                                                        <span className="text-xs font-bold px-1.5 py-0.5 rounded" style={{ background: `${tier.color}20`, color: tier.color }}>
                                                            {tier.count} reps ({tier.pct}%)
                                                        </span>
                                                    </div>
                                                    <p className="text-[11px] font-semibold text-slate-400 mt-0.5">
                                                        {tier.subLabel}
                                                    </p>
                                                </div>

                                                {/* Rep Chips in this tier */}
                                                <div className="pt-2 border-t flex flex-wrap gap-1" style={{ borderColor: tier.border }}>
                                                    {tier.reps.length > 0 ? (
                                                        tier.reps.map(rep => (
                                                            <button
                                                                key={rep.repId}
                                                                onClick={() => setActiveRepId(rep.repId)}
                                                                className="text-[10px] font-bold px-2 py-0.5 rounded border transition-colors cursor-pointer hover:brightness-125"
                                                                style={{
                                                                    background: activeRep?.repId === rep.repId ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.25)",
                                                                    borderColor: tier.color,
                                                                    color: "#ffffff"
                                                                }}
                                                            >
                                                                {rep.repName} ({rep.overallScore})
                                                            </button>
                                                        ))
                                                    ) : (
                                                        <span className="text-[10px] italic text-slate-500">0 reps in this tier</span>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </Panel>
                            )}

                            {/* ── SECTION 4: THE SIGNATURE CONVEXA PERFORMANCE MATRIX ── */}
                            {!isIndividualMode && (
                                <Panel T={T} className="p-4 sm:p-4.5 space-y-3">
                                    <SectionHeading
                                        T={T}
                                        title="Competency Matrix"
                                        subtitle="Interactive Rep × Competency Heat Grid · Click any cell to inspect supporting conversation evidence"
                                    right={
                                        <div className="flex items-center gap-3 text-xs font-semibold" style={{ color: T.textMuted }}>
                                            <span className="flex items-center gap-1.5">
                                                <span className="w-2 h-2 rounded bg-emerald-400" /> Above Team Avg
                                            </span>
                                            <span className="flex items-center gap-1.5">
                                                <span className="w-2 h-2 rounded bg-rose-400" /> Below Team Avg
                                            </span>
                                        </div>
                                    }
                                />

                                <div className="overflow-x-auto rounded-lg border" style={{ borderColor: T.panelBorder }}>
                                    <table className="w-full text-left text-xs border-collapse">
                                        <thead>
                                            <tr style={{ background: T.panelHover, color: T.textMuted }}>
                                                <th className="py-2.5 px-4 font-bold uppercase text-[10px] w-48">Representative</th>
                                                <th className="py-2.5 px-4 font-bold uppercase text-[10px] text-center">
                                                    Communication
                                                    <span className="block text-[9px] font-medium" style={{ color: T.textFaint }}>
                                                        Team Avg: {overview.avgCommunication}
                                                    </span>
                                                </th>
                                                <th className="py-2.5 px-4 font-bold uppercase text-[10px] text-center">
                                                    Problem Resolution
                                                    <span className="block text-[9px] font-medium" style={{ color: T.textFaint }}>
                                                        Team Avg: {overview.avgProblemResolution}
                                                    </span>
                                                </th>
                                                <th className="py-2.5 px-4 font-bold uppercase text-[10px] text-center">
                                                    Professionalism
                                                    <span className="block text-[9px] font-medium" style={{ color: T.textFaint }}>
                                                        Team Avg: {overview.avgProfessionalism}
                                                    </span>
                                                </th>
                                                <th className="py-2.5 px-4 font-bold uppercase text-[10px] text-center">
                                                    Customer Satisfaction
                                                    <span className="block text-[9px] font-medium" style={{ color: T.textFaint }}>
                                                        Team Avg: {overview.avgCustomerSatisfaction}
                                                    </span>
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y" style={{ borderColor: T.panelBorder }}>
                                            {(performanceData?.matrix || []).map((row) => (
                                                <tr key={row.repId} className="hover:bg-slate-500/5 transition-colors">
                                                    <td className="py-2.5 px-4 cursor-pointer" onClick={() => setActiveRepId(row.repId)}>
                                                        <span className="font-bold block hover:underline" style={{ color: T.text }}>
                                                            {row.repName}
                                                        </span>
                                                        <span className="text-[10px]" style={{ color: T.textMuted }}>
                                                            {row.callsCount} calls · {row.overallScore} QA
                                                        </span>
                                                    </td>

                                                    {row.cells.map((cell) => {
                                                        const isAbove = cell.status === "ABOVE";
                                                        const isBelow = cell.status === "BELOW";
                                                        const cellBg = isAbove
                                                            ? "rgba(16,185,129,0.08)"
                                                            : isBelow
                                                            ? "rgba(239,68,68,0.08)"
                                                            : "transparent";
                                                        const cellColor = isAbove ? "#34d399" : isBelow ? "#f87171" : T.text;

                                                        return (
                                                            <td
                                                                key={cell.dimensionKey}
                                                                onClick={() => setEvidenceModal({
                                                                    title: `${row.repName} · ${cell.dimensionName}`,
                                                                    repName: row.repName,
                                                                    repId: row.repId,
                                                                    dimensionKey: cell.dimensionKey,
                                                                    dimensionName: cell.dimensionName,
                                                                    score: cell.score,
                                                                    teamAvg: cell.teamAvg,
                                                                    delta: cell.delta,
                                                                    status: cell.status,
                                                                    supportingCalls: cell.supportingCalls || [],
                                                                    supportingCallCount: cell.supportingCallCount || cell.supportingCalls?.length || 0,
                                                                    totalEligibleCalls: cell.totalEligibleCalls || row.callsCount || 0,
                                                                    totalQualifyingCalls: cell.totalQualifyingCalls || (cell.supportingCalls?.length ?? 0)
                                                                })}
                                                                className="py-2.5 px-4 text-center cursor-pointer transition-all hover:brightness-125 group"
                                                                style={{ background: cellBg }}
                                                                title="Click to inspect supporting conversations"
                                                            >
                                                                <div className="flex flex-col items-center">
                                                                    <span className="font-black text-sm group-hover:scale-105 transition-transform" style={{ color: cellColor }}>
                                                                        {cell.score}
                                                                    </span>
                                                                    <span className="text-[10px] font-bold" style={{ color: isAbove ? "#10b981" : isBelow ? "#f87171" : T.textFaint }}>
                                                                        {cell.delta > 0 ? `+${cell.delta}` : cell.delta}
                                                                    </span>
                                                                    <span className="text-[9px] font-semibold opacity-75 mt-0.5" style={{ color: T.textFaint }}>
                                                                        {cell.supportingCallCount || cell.supportingCalls?.length || 0}/{cell.totalEligibleCalls || row.callsCount} calls
                                                                    </span>
                                                                </div>
                                                            </td>
                                                        );
                                                    })}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </Panel>
                        )}

                            {/* ── SECTION 5: OPERATIONAL COACHING PRIORITY QUEUE & MANAGER ACTION RAIL ── */}
                            {!isIndividualMode && (
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                                {/* Coaching Priority Queue (2 cols) */}
                                <div className="lg:col-span-2">
                                    <Panel T={T} className="p-4 space-y-3 h-full flex flex-col justify-between">
                                        <div>
                                            <SectionHeading
                                                T={T}
                                                title="Coaching Priority Queue"
                                                subtitle="Performance Telemetry — Identifies reps needing intervention based on actual call QA scores and thresholds."
                                                right={
                                                    <span className="text-xs font-bold text-amber-400">
                                                        {coachingQueue.length} Reps Needing Intervention
                                                    </span>
                                                }
                                            />

                                            {/* Telemetry vs Workflow semantic clarity notice */}
                                            <div
                                                className="text-[11px] px-2.5 py-1.5 rounded border my-2 flex items-center justify-between gap-2"
                                                style={{ background: "rgba(245,158,11,0.06)", borderColor: "rgba(245,158,11,0.2)", color: T.textMuted }}
                                            >
                                                <span>
                                                    <strong className="text-amber-400 font-semibold">Telemetry Signal:</strong> Coaching Priority is driven by performance telemetry. Manager Actions track coaching work created from identified opportunities.
                                                </span>
                                            </div>

                                            <div className="space-y-2">
                                                {coachingQueue.length > 0 ? (
                                                    coachingQueue.map((rep, idx) => (
                                                        <div
                                                            key={rep.repId}
                                                            className="p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all"
                                                            style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                                        >
                                                            <div className="min-w-0 flex-1 space-y-1">
                                                                <div className="flex items-center gap-2 flex-wrap">
                                                                    <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 border border-rose-500/30">
                                                                        Priority #{idx + 1}
                                                                    </span>
                                                                    <span className="text-xs font-black" style={{ color: T.text }}>
                                                                        {rep.repName}
                                                                    </span>
                                                                    <span className="text-xs font-mono font-bold text-rose-400">
                                                                        {rep.overallScore} QA
                                                                    </span>
                                                                    {overview?.teamQaScore != null && (
                                                                        <span className="text-[10px] font-bold text-slate-400">
                                                                            ({(rep.overallScore - overview.teamQaScore).toFixed(1)} vs team)
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <p className="text-xs font-medium" style={{ color: T.textMuted }}>
                                                                    Execution deficit in <strong className="text-amber-400">{rep.weakestDimension || "Problem Resolution"}</strong>.
                                                                    {normalizeTextList(rep.improvements).length > 0 && ` Focus: ${normalizeTextList(rep.improvements)[0]}`}
                                                                </p>
                                                                <span className="text-[10px] font-semibold text-slate-400 block">
                                                                    Based on {rep.callsCount} analyzed conversation{rep.callsCount !== 1 ? "s" : ""}
                                                                </span>
                                                            </div>

                                                            <div className="flex items-center gap-2 flex-shrink-0 flex-wrap sm:flex-nowrap">
                                                                <button
                                                                    onClick={() => {
                                                                        const cleanImps = normalizeTextList(rep.improvements);
                                                                        setCreateActionModal({
                                                                            repId: rep.repId,
                                                                            repName: rep.repName,
                                                                            dimensionName: rep.weakestDimension,
                                                                            title: `Coach ${rep.repName} on ${rep.weakestDimension || 'Competency'}`,
                                                                            notes: cleanImps.length ? `Focus areas: ${cleanImps.join("; ")}` : ""
                                                                        });
                                                                    }}
                                                                    className="px-2.5 py-1.5 rounded text-xs font-bold border transition-colors cursor-pointer hover:bg-emerald-500/10 flex items-center gap-1"
                                                                    style={{ borderColor: "rgba(16,185,129,0.3)", color: "#34d399" }}
                                                                >
                                                                    <Plus size={11} /> Create Action
                                                                </button>
                                                                <button
                                                                    onClick={() => setActiveRepId(rep.repId)}
                                                                    className="px-2.5 py-1.5 rounded text-xs font-bold border transition-colors cursor-pointer hover:text-white"
                                                                    style={{ background: T.panel, borderColor: T.panelBorder, color: T.textMuted }}
                                                                >
                                                                    Dossier ↗
                                                                </button>
                                                                <button
                                                                    onClick={() => setEvidenceModal({
                                                                        title: `${rep.repName} · Coaching Evidence`,
                                                                        repName: rep.repName,
                                                                        repId: rep.repId,
                                                                        dimensionName: rep.weakestDimension,
                                                                        score: rep.overallScore,
                                                                        teamAvg: overview?.teamQaScore,
                                                                        delta: overview?.teamQaScore != null ? Math.round((rep.overallScore - overview.teamQaScore) * 10) / 10 : 0,
                                                                        description: `Supporting conversation evidence for coaching priority #${idx + 1}: ${rep.repName}.`,
                                                                        supportingCalls: rep.recentCalls || [],
                                                                        supportingCallCount: rep.recentCalls?.length ?? 0,
                                                                        totalEligibleCalls: rep.callsCount || (rep.recentCalls?.length ?? 0),
                                                                        totalQualifyingCalls: rep.recentCalls?.length ?? 0
                                                                    })}
                                                                    className="px-2.5 py-1.5 rounded text-xs font-bold text-white transition-opacity hover:opacity-90 cursor-pointer"
                                                                    style={{ background: "#2563eb" }}
                                                                >
                                                                    Review Evidence →
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ))
                                                ) : (() => {
                                                    // Positive Intelligence Panel — when all reps are on track
                                                    const strongestDim = (performanceData?.dimensions || []).find(d => d.name === overview?.strongestDimension);
                                                    const topRep = (performanceData?.leaderboard || []).filter(r => r.callsCount > 0)[0];
                                                    const cleanTopStrengths = normalizeTextList(topRep?.strengths);
                                                    const observedPattern = cleanTopStrengths.length > 0 ? cleanTopStrengths[0] : null;

                                                    return (
                                                        <div className="p-4 rounded-lg border space-y-2.5"
                                                            style={{ background: "rgba(16,185,129,0.06)", borderColor: "rgba(16,185,129,0.25)" }}>
                                                            <div className="flex items-center justify-between">
                                                                <div className="flex items-center gap-2">
                                                                    <CheckCircle2 size={16} className="text-emerald-400 flex-shrink-0" />
                                                                    <span className="text-xs font-black uppercase tracking-wider text-emerald-400">
                                                                        All Reps Meeting Coaching Threshold (≥{coachingThreshold.toFixed(0)})
                                                                    </span>
                                                                </div>
                                                                {strongestDim && (
                                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 uppercase">
                                                                        Top: {strongestDim.name}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-xs" style={{ color: T.textMuted }}>
                                                                Zero active reps currently flag for deficit coaching. The team average is driven by high execution in <strong>{strongestDim?.name || "Core Competencies"}</strong>.
                                                            </p>
                                                            {observedPattern && (
                                                                <div className="p-2.5 rounded border text-xs" style={{ background: T.panel, borderColor: T.panelBorder }}>
                                                                    <span className="text-[10px] font-black uppercase text-emerald-400 block mb-0.5">
                                                                        Observed Benchmark Pattern ({topRep?.repName})
                                                                    </span>
                                                                    <p className="italic" style={{ color: T.text }}>"{observedPattern}"</p>
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })()}
                                            </div>
                                        </div>
                                    </Panel>
                                </div>

                                {/* Manager Review Rail (1 col) */}
                                <div>
                                    <Panel T={T} className="p-4 space-y-3 h-full flex flex-col justify-between">
                                        <div>
                                            <SectionHeading
                                                T={T}
                                                title="Manager Review"
                                                subtitle="Operational Workflow — Tracks manager coaching actions and accountability created from telemetry signals."
                                                right={
                                                    <button
                                                        onClick={() => setCreateActionModal({})}
                                                        className="px-2.5 py-1 rounded text-xs font-bold border transition-colors flex items-center gap-1 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/10 cursor-pointer"
                                                    >
                                                        <Plus size={11} /> New Action
                                                    </button>
                                                }
                                            />

                                            {/* Tab switcher: Active Actions vs Telemetry Queue */}
                                            <div className="flex items-center gap-1 p-0.5 rounded-lg border my-2" style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                                <button
                                                    onClick={() => setCoachingTab("actions")}
                                                    className={`flex-1 py-1 px-2 rounded text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                                                        coachingTab === "actions"
                                                            ? "bg-slate-700 text-white shadow-sm"
                                                            : "text-slate-400 hover:text-white"
                                                    }`}
                                                >
                                                    <ClipboardList size={11} />
                                                    Active Actions
                                                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-400 font-mono">
                                                        {activeActions.length}
                                                    </span>
                                                </button>
                                                <button
                                                    onClick={() => setCoachingTab("telemetry")}
                                                    className={`flex-1 py-1 px-2 rounded text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                                                        coachingTab === "telemetry"
                                                            ? "bg-slate-700 text-white shadow-sm"
                                                            : "text-slate-400 hover:text-white"
                                                    }`}
                                                >
                                                    <AlertTriangle size={11} />
                                                    Telemetry
                                                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-400 font-mono">
                                                        {coachingQueue.length + (overview?.criticalCallsCount ?? 0)}
                                                    </span>
                                                </button>
                                            </div>

                                            {/* Tab 1: Real Active Coaching Actions (OPEN and IN_PROGRESS only) */}
                                            {coachingTab === "actions" && (
                                                <div className="space-y-2">
                                                    {loadingCoachingActions ? (
                                                        <div className="p-6 text-center text-xs text-slate-400">
                                                            Loading coaching actions...
                                                        </div>
                                                    ) : activeActions.length === 0 ? (
                                                        <div className="p-5 rounded-lg border border-dashed text-center space-y-2" style={{ borderColor: T.panelBorder }}>
                                                            <p className="text-xs text-slate-400 font-medium">
                                                                No active coaching actions logged.
                                                            </p>
                                                            <button
                                                                onClick={() => setCreateActionModal({})}
                                                                className="px-3 py-1.5 rounded text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer inline-flex items-center gap-1.5"
                                                            >
                                                                <Plus size={12} /> Create Coaching Action
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                                                            {activeActions.map((action) => {
                                                                const isOpen = action.status === "OPEN";
                                                                const isInProgress = action.status === "IN_PROGRESS";

                                                                const statusBadge = isOpen
                                                                    ? { label: "OPEN", bg: "bg-blue-500/15", text: "text-blue-400", border: "border-blue-500/30" }
                                                                    : { label: "IN PROGRESS", bg: "bg-amber-500/15", text: "text-amber-400", border: "border-amber-500/30" };

                                                                return (
                                                                    <div
                                                                        key={action.id}
                                                                        className="p-3 rounded-lg border space-y-1.5 transition-colors"
                                                                        style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                                                    >
                                                                        <div className="flex items-start justify-between gap-2">
                                                                            <div className="min-w-0 flex-1">
                                                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                                                    <span className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded border ${statusBadge.bg} ${statusBadge.text} ${statusBadge.border}`}>
                                                                                        {statusBadge.label}
                                                                                    </span>
                                                                                    <h4 className="text-xs font-bold truncate text-white">
                                                                                        {action.title}
                                                                                    </h4>
                                                                                </div>
                                                                                <p className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-1.5">
                                                                                    <span className="font-semibold text-emerald-400">{action.repName}</span>
                                                                                    {action.sourceCompetency && (
                                                                                        <span className="text-[10px] text-slate-400">· {action.sourceCompetency}</span>
                                                                                    )}
                                                                                </p>
                                                                            </div>
                                                                        </div>

                                                                        {action.notes && (
                                                                            <p className="text-[11px] text-slate-400 line-clamp-2">
                                                                                {action.notes}
                                                                            </p>
                                                                        )}

                                                                        <div className="flex items-center justify-between pt-1 border-t text-[10px] text-slate-400 flex-wrap gap-1" style={{ borderColor: T.panelBorder }}>
                                                                            <div className="flex items-center gap-2">
                                                                                <span>Assigned: {action.assignedToName || "Unassigned"}</span>
                                                                                {action.dueDate && (
                                                                                    <span>· Due {new Date(action.dueDate).toLocaleDateString()}</span>
                                                                                )}
                                                                                {action.sourceCallId && (
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => setSelectedEvidenceCall({
                                                                                            callId: action.sourceCallId,
                                                                                            dimensionKey: action.sourceCompetency ? action.sourceCompetency.toLowerCase().replace(/\s+/g, '') : "overallScore",
                                                                                            dimensionName: action.sourceCompetency || "Competency",
                                                                                            repId: action.repId,
                                                                                            repName: action.repName
                                                                                        })}
                                                                                        className="text-blue-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer bg-transparent border-none p-0 text-[10px]"
                                                                                    >
                                                                                        <FileText size={9} /> Call #{action.sourceCallId} ↗
                                                                                    </button>
                                                                                )}
                                                                            </div>

                                                                            {/* Action Buttons */}
                                                                            <div className="flex items-center gap-1">
                                                                                {isOpen && (
                                                                                    <>
                                                                                        <button
                                                                                            onClick={() => handleUpdateActionStatus(action.id, "IN_PROGRESS")}
                                                                                            className="px-2 py-0.5 rounded text-[10px] font-bold border border-amber-500/40 text-amber-400 hover:bg-amber-500/15 flex items-center gap-1 cursor-pointer"
                                                                                            title="Start Action"
                                                                                        >
                                                                                            <Play size={9} /> Start
                                                                                        </button>
                                                                                        <button
                                                                                            onClick={() => handleUpdateActionStatus(action.id, "COMPLETED")}
                                                                                            className="px-2 py-0.5 rounded text-[10px] font-bold border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/15 flex items-center gap-1 cursor-pointer"
                                                                                            title="Mark Completed"
                                                                                        >
                                                                                            <CheckCheck size={9} /> Complete
                                                                                        </button>
                                                                                    </>
                                                                                )}
                                                                                {isInProgress && (
                                                                                    <button
                                                                                        onClick={() => handleUpdateActionStatus(action.id, "COMPLETED")}
                                                                                        className="px-2 py-0.5 rounded text-[10px] font-bold border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/15 flex items-center gap-1 cursor-pointer"
                                                                                        title="Mark Completed"
                                                                                    >
                                                                                        <CheckCheck size={9} /> Complete
                                                                                    </button>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    )}

                                                    {/* Collapsible Completed Actions Drawer to allow reviewing and reopening completed actions */}
                                                    {completedActions.length > 0 && (
                                                        <div className="pt-2 border-t mt-2" style={{ borderColor: T.panelBorder }}>
                                                            <button
                                                                type="button"
                                                                onClick={() => setShowCompleted(!showCompleted)}
                                                                className="text-[11px] font-bold text-slate-400 hover:text-white flex items-center justify-between w-full py-1 cursor-pointer transition-colors"
                                                            >
                                                                <span className="flex items-center gap-1.5">
                                                                    <CheckCheck size={11} className="text-emerald-400" />
                                                                    Completed Actions ({completedActions.length})
                                                                </span>
                                                                <ChevronDown size={12} className={`transition-transform duration-200 ${showCompleted ? "rotate-180" : ""}`} />
                                                            </button>
                                                            {showCompleted && (
                                                                <div className="space-y-2 mt-2 max-h-[220px] overflow-y-auto pr-1">
                                                                    {completedActions.map((action) => (
                                                                        <div
                                                                            key={action.id}
                                                                            className="p-3 rounded-lg border space-y-1.5 transition-colors opacity-90"
                                                                            style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                                                        >
                                                                            <div className="flex items-start justify-between gap-2">
                                                                                <div className="min-w-0 flex-1">
                                                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                                                        <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded border bg-emerald-500/15 text-emerald-400 border-emerald-500/30">
                                                                                            COMPLETED
                                                                                        </span>
                                                                                        <h4 className="text-xs font-bold truncate text-white">
                                                                                            {action.title}
                                                                                        </h4>
                                                                                    </div>
                                                                                    <p className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-1.5">
                                                                                        <span className="font-semibold text-emerald-400">{action.repName}</span>
                                                                                        {action.sourceCompetency && (
                                                                                            <span className="text-[10px] text-slate-400">· {action.sourceCompetency}</span>
                                                                                        )}
                                                                                    </p>
                                                                                </div>
                                                                            </div>

                                                                            {action.notes && (
                                                                                <p className="text-[11px] text-slate-400 line-clamp-2">
                                                                                    {action.notes}
                                                                                </p>
                                                                            )}

                                                                            <div className="flex items-center justify-between pt-1 border-t text-[10px] text-slate-400 flex-wrap gap-1" style={{ borderColor: T.panelBorder }}>
                                                                                <div className="flex items-center gap-2">
                                                                                    <span>Assigned: {action.assignedToName || "Unassigned"}</span>
                                                                                    {action.dueDate && (
                                                                                        <span>· Due {new Date(action.dueDate).toLocaleDateString()}</span>
                                                                                    )}
                                                                                    {action.sourceCallId && (
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => setSelectedEvidenceCall({
                                                                                                callId: action.sourceCallId,
                                                                                                dimensionKey: action.sourceCompetency ? action.sourceCompetency.toLowerCase().replace(/\s+/g, '') : "overallScore",
                                                                                                dimensionName: action.sourceCompetency || "Competency",
                                                                                                repId: action.repId,
                                                                                                repName: action.repName
                                                                                            })}
                                                                                            className="text-blue-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer bg-transparent border-none p-0 text-[10px]"
                                                                                        >
                                                                                            <FileText size={9} /> Call #{action.sourceCallId} ↗
                                                                                        </button>
                                                                                    )}
                                                                                </div>

                                                                                {/* Reopen Action Button: Sends status "OPEN" */}
                                                                                <button
                                                                                    onClick={() => handleUpdateActionStatus(action.id, "OPEN")}
                                                                                    className="px-2 py-0.5 rounded text-[10px] font-bold border border-slate-600 text-slate-400 hover:bg-slate-700/50 hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
                                                                                    title="Reopen Action"
                                                                                >
                                                                                    <RotateCcw size={9} /> Reopen
                                                                                </button>
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            {/* Tab 2: Telemetry Queue */}
                                            {coachingTab === "telemetry" && (
                                                <div className="space-y-2.5">
                                                    {/* Action 1: Reps below benchmark */}
                                                    <div className="p-3 rounded-lg border space-y-1.5" style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                                        <div className="flex items-center justify-between">
                                                            <span className="text-[10px] font-black uppercase text-amber-400">
                                                                Coaching Opportunities
                                                            </span>
                                                            <span className="text-xs font-black text-amber-400">
                                                                {coachingQueue.length} {coachingQueue.length === 1 ? "rep needs attention" : "reps need attention"}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs font-semibold" style={{ color: T.text }}>
                                                            {coachingQueue.length > 0 ? "Address Primary Execution Gaps" : "All Reps Meeting Target"}
                                                        </p>
                                                        <p className="text-[11px]" style={{ color: T.textMuted }}>
                                                            {coachingQueue.length > 0 ? `Review lowest scoring reps in ${overview.weakestDimension || "Problem Resolution"}.` : "Winning conversation frameworks replicated across team."}
                                                        </p>
                                                        {coachingQueue.length > 0 && (
                                                            <button
                                                                onClick={() => setActiveRepId(coachingQueue[0].repId)}
                                                                className="w-full mt-1 py-1 rounded text-xs font-bold border transition-colors cursor-pointer hover:text-white flex items-center justify-center gap-1"
                                                                style={{ background: T.panel, borderColor: T.panelBorder, color: T.textMuted }}
                                                            >
                                                                Review Deficit Rep <ArrowRight size={10} />
                                                            </button>
                                                        )}
                                                    </div>

                                                    {/* Action 2: Critical conversations */}
                                                    <div className="p-3 rounded-lg border space-y-1.5" style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                                        <div className="flex items-center justify-between">
                                                            <span className="text-[10px] font-black uppercase" style={{ color: (overview.criticalCallsCount ?? 0) > 0 ? "#f87171" : "#34d399" }}>
                                                                QA Audit Queue
                                                            </span>
                                                            <span className="text-xs font-black" style={{ color: (overview.criticalCallsCount ?? 0) > 0 ? "#f87171" : "#34d399" }}>
                                                                {overview.criticalCallsCount ?? 0} {overview.criticalCallsCount === 1 ? "call" : "calls"}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs font-semibold" style={{ color: T.text }}>
                                                            {(overview.criticalCallsCount ?? 0) > 0 ? "Review Critical Conversations" : "No Deficit Flags"}
                                                        </p>
                                                        <p className="text-[11px]" style={{ color: T.textMuted }}>
                                                            {(overview.criticalCallsCount ?? 0) > 0 ? "Conversations with QA < 70 or negative customer sentiment triggers." : "All indexed conversations meet or exceed the quality threshold."}
                                                        </p>
                                                        {(overview.criticalCallsCount ?? 0) > 0 && (
                                                            <button
                                                                onClick={() => {
                                                                    const el = document.getElementById("qa-audit-section");
                                                                    if (el) el.scrollIntoView({ behavior: "smooth" });
                                                                }}
                                                                className="w-full mt-1 py-1 rounded text-xs font-bold border transition-colors cursor-pointer hover:text-white flex items-center justify-center gap-1"
                                                                style={{ background: T.panel, borderColor: T.panelBorder, color: T.textMuted }}
                                                            >
                                                                Review QA Audit Queue <ArrowRight size={10} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </Panel>
                                </div>
                            </div>
                        )}

                            {/* ── SECTION 6: PERFORMANCE TRENDS ── */}
                            <Panel T={T} className="p-4 sm:p-4.5 space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: T.panelBorder }}>
                                    <div>
                                        <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
                                            Performance Trends Over Time
                                        </h2>
                                        <p className="text-xs font-medium mt-0.5" style={{ color: T.textMuted }}>
                                            Temporal execution tracking against the {targetBenchmark.toFixed(1)} benchmark line
                                        </p>
                                    </div>

                                    {/* Dimension switcher tabs */}
                                    <div className="flex items-center gap-1 p-0.5 rounded-lg border" style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                        {[
                                            { id: "overallScore", label: "QA Score" },
                                            { id: "communication", label: "Comm." },
                                            { id: "problemResolution", label: "Resol." },
                                            { id: "professionalism", label: "Prof." },
                                            { id: "customerSatisfaction", label: "CSAT" }
                                        ].map(tab => (
                                            <button
                                                key={tab.id}
                                                onClick={() => setActiveTrendTab(tab.id)}
                                                className="px-2.5 py-1 rounded text-xs font-bold transition-all cursor-pointer"
                                                style={activeTrendTab === tab.id
                                                    ? { background: "rgba(255,255,255,0.12)", color: "#ffffff" }
                                                    : { color: T.textFaint }}
                                            >
                                                {tab.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="h-64 w-full pt-2">
                                    {(() => {
                                        const trendData = performanceData?.trends || [];
                                        const validPoints = trendData.filter(t => t[activeTrendTab] != null);
                                        const distinctDates = new Set(validPoints.map(t => t.date));
                                        const hasSufficientData = validPoints.length >= 2 && distinctDates.size >= 2;

                                        if (!hasSufficientData) {
                                            const tabObj = [
                                                { id: "overallScore", label: "QA" },
                                                { id: "communication", label: "Communication" },
                                                { id: "problemResolution", label: "Problem Resolution" },
                                                { id: "professionalism", label: "Professionalism" },
                                                { id: "customerSatisfaction", label: "CSAT" }
                                            ].find(t => t.id === activeTrendTab);
                                            const metricLabel = tabObj?.id === "overallScore" ? "" : ` ${tabObj?.label || ""}`;
                                            const currentScopeCalls = isIndividualMode ? (scopedRep?.callsCount ?? 0) : totalCalls;

                                            return (
                                                <div
                                                    className="h-full rounded-xl border border-dashed flex flex-col items-center justify-center p-6 text-center space-y-2.5 relative overflow-hidden"
                                                    style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                                >
                                                    {/* Subtle chart grid background cue */}
                                                    <div className="absolute inset-0 opacity-10 pointer-events-none flex flex-col justify-between p-4">
                                                        <div className="w-full border-b border-dashed border-slate-500" />
                                                        <div className="w-full border-b border-dashed border-slate-500" />
                                                        <div className="w-full border-b border-dashed border-slate-500" />
                                                        <div className="w-full border-b border-dashed border-slate-500" />
                                                    </div>

                                                    <div className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-800 text-slate-400 relative z-10 shadow-sm">
                                                        <TrendingUp size={20} className="opacity-60" />
                                                    </div>
                                                    <div className="relative z-10">
                                                        <h4 className="text-xs font-black uppercase tracking-wider text-slate-300">
                                                            NOT ENOUGH HISTORICAL DATA
                                                        </h4>
                                                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700/80 text-[11px] font-mono font-medium mt-1.5">
                                                            <span>{currentScopeCalls} scored call{currentScopeCalls !== 1 ? "s" : ""}</span>
                                                            <span>·</span>
                                                            <span>{distinctDates.size} distinct date{distinctDates.size === 1 ? "" : "s"}</span>
                                                        </div>
                                                        <p className="text-xs text-slate-400 mt-2 max-w-md mx-auto leading-relaxed">
                                                            Performance trends activate automatically when scored conversations exist across at least 2 distinct dates.
                                                        </p>
                                                    </div>
                                                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1 relative z-10">
                                                        <span
                                                            title={COMPANY_QA_TARGET_TOOLTIP}
                                                            className="text-[11px] font-medium text-slate-500 font-mono cursor-help"
                                                        >
                                                            Configured Company QA Target: {targetBenchmark.toFixed(1)}
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        }

                                        const vals = validPoints.map(t => t[activeTrendTab]);
                                        const minVal = vals.length ? Math.min(...vals) : 40;
                                        const maxVal = vals.length ? Math.max(...vals) : 100;
                                        const domainMin = Math.max(Math.floor((minVal - 5) / 5) * 5, 0);
                                        const domainMax = Math.min(Math.ceil((maxVal + 5) / 5) * 5, 100);

                                        return (
                                            <ResponsiveContainer width="100%" height="100%">
                                                <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                                    <defs>
                                                        <linearGradient id="perfTrendGrad" x1="0" y1="0" x2="0" y2="1">
                                                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                                                            <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                                                        </linearGradient>
                                                    </defs>
                                                    <CartesianGrid strokeDasharray="3 3" stroke={T.panelBorder} vertical={false} />
                                                    <XAxis dataKey="date" stroke={T.textFaint} fontSize={10} tickLine={false} />
                                                    <YAxis domain={[domainMin, domainMax]} stroke={T.textFaint} fontSize={10} tickLine={false} />
                                                    <Tooltip content={<TrendTooltip />} />
                                                    {domainMin <= targetBenchmark && domainMax >= targetBenchmark && (
                                                        <ReferenceLine
                                                            y={targetBenchmark}
                                                            stroke="#94a3b8"
                                                            strokeDasharray="4 4"
                                                            label={{ value: `Company QA Target: ${targetBenchmark.toFixed(1)}`, position: "insideTopRight", fontSize: 9, fill: "#cbd5e1", fontWeight: 700 }}
                                                        />
                                                    )}
                                                    <Area type="monotone" dataKey={activeTrendTab} stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#perfTrendGrad)" />
                                                </AreaChart>
                                            </ResponsiveContainer>
                                        );
                                    })()}
                                </div>
                            </Panel>

                            {/* ── SECTION 7: QA AUDIT QUEUE ── */}
                            <div id="qa-audit-section">
                                {(() => {
                                    const criticalCallsList = isIndividualMode
                                        ? (performanceData?.criticalCalls || []).filter(c => String(c.repId) === String(selectedEmployeeId))
                                        : (performanceData?.criticalCalls || []);

                                    if (criticalCallsList.length === 0) {
                                        return (
                                            <div
                                                className="px-5 py-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-sm"
                                                style={{ background: "rgba(16,185,129,0.05)", borderColor: "rgba(16,185,129,0.2)", color: T.text }}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 flex-shrink-0">
                                                        <CheckCircle2 size={16} />
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400">
                                                                QA Audit Status
                                                            </span>
                                                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                                                All Clear
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-slate-300 mt-0.5">
                                                            {isIndividualMode
                                                                ? `No critical conversations flagged for ${scopedRep?.repName || selectedMemberName || "this representative"}. All scored calls meet or exceed the QA review threshold.`
                                                                : "No critical conversations flagged in this period. All indexed calls meet or exceed the QA review threshold."}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="text-[11px] text-slate-400 font-mono self-start sm:self-auto">
                                                    Threshold: {coachingThreshold.toFixed(0)} QA
                                                </div>
                                            </div>
                                        );
                                    }

                                    return (
                                        <Panel T={T} className="p-4 sm:p-4.5 space-y-3">
                                            <SectionHeading
                                                T={T}
                                                title="QA Audit Queue"
                                                subtitle={isIndividualMode
                                                    ? `Critical conversations for ${scopedRep?.repName || selectedMemberName || "this representative"} requiring managerial review`
                                                    : "Critical conversations requiring managerial review, prioritized by score deficit and sentiment triggers"}
                                                right={
                                                    <span className="text-xs font-bold text-rose-400">
                                                        {criticalCallsList.length} Critical Call{criticalCallsList.length !== 1 ? "s" : ""} Requiring Review
                                                    </span>
                                                }
                                            />

                                            <div className="overflow-x-auto rounded-lg border" style={{ borderColor: T.panelBorder }}>
                                                <table className="w-full text-left text-xs border-collapse">
                                                    <thead>
                                                        <tr style={{ background: T.panelHover, color: T.textMuted }}>
                                                            <th className="py-2.5 px-3 font-bold uppercase text-[10px]">Call Recording</th>
                                                            <th className="py-2.5 px-3 font-bold uppercase text-[10px]">Representative</th>
                                                            <th className="py-2.5 px-3 font-bold uppercase text-[10px]">QA Score</th>
                                                            <th className="py-2.5 px-3 font-bold uppercase text-[10px]">Weakest Area</th>
                                                            <th className="py-2.5 px-3 font-bold uppercase text-[10px]">Audit Trigger</th>
                                                            <th className="py-2.5 px-3 font-bold uppercase text-[10px] text-right">Actions</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y" style={{ borderColor: T.panelBorder }}>
                                                        {criticalCallsList.slice(0, 5).map((call) => (
                                                            <tr key={call.callId} className="hover:bg-slate-500/5 transition-colors">
                                                                <td className="py-2.5 px-3">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setSelectedEvidenceCall({
                                                                            callId: call.callId,
                                                                            dimensionKey: call.weakestDimension ? call.weakestDimension.toLowerCase().replace(/\s+/g, '') : "overallScore",
                                                                            dimensionName: call.weakestDimension || "QA Score",
                                                                            repId: call.repId,
                                                                            repName: call.repName
                                                                        })}
                                                                        className="font-bold hover:underline truncate max-w-[180px] block text-left bg-transparent border-none p-0 cursor-pointer"
                                                                        style={{ color: T.text }}
                                                                    >
                                                                        {call.fileName}
                                                                    </button>
                                                                    <span className="text-[10px]" style={{ color: T.textFaint }}>
                                                                        {call.createdAt ? new Date(call.createdAt).toLocaleDateString() : ""}
                                                                    </span>
                                                                </td>

                                                                <td className="py-2.5 px-3 font-semibold" style={{ color: T.text }}>
                                                                    {call.repName}
                                                                </td>

                                                                <td className="py-2.5 px-3 font-black text-rose-400">
                                                                    {call.overallScore != null ? `${call.overallScore}/100` : "–"}
                                                                </td>

                                                                <td className="py-2.5 px-3 font-bold text-amber-400">
                                                                    {call.weakestDimension}
                                                                </td>

                                                                <td className="py-2.5 px-3">
                                                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20">
                                                                        {call.triggerReason}
                                                                    </span>
                                                                </td>

                                                                <td className="py-2.5 px-3 text-right">
                                                                    <div className="flex items-center justify-end gap-1.5">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setSelectedEvidenceCall({
                                                                                callId: call.callId,
                                                                                dimensionKey: call.weakestDimension ? call.weakestDimension.toLowerCase().replace(/\s+/g, '') : "overallScore",
                                                                                dimensionName: call.weakestDimension || "QA Score",
                                                                                repId: call.repId,
                                                                                repName: call.repName
                                                                            })}
                                                                            className="px-2.5 py-1 rounded text-xs font-bold border transition-colors inline-flex items-center gap-1 hover:text-white cursor-pointer"
                                                                            style={{ background: T.panel, borderColor: T.panelBorder, color: T.text }}
                                                                        >
                                                                            Inspect Call <ArrowRight size={10} />
                                                                        </button>
                                                                        {call.dealId && (
                                                                            <Link
                                                                                to={`/w/${companySlug}/revenue-intelligence?highlightDeal=${call.dealId}`}
                                                                                state={{ from: `${location.pathname}${location.search}` }}
                                                                                className="px-2 py-1 rounded text-xs font-bold text-slate-300 hover:underline"
                                                                                title="View Deal in Revenue Intelligence"
                                                                            >
                                                                                Deal ↗
                                                                            </Link>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                            {criticalCallsList.length > 5 && (
                                                <p className="text-[11px] font-semibold text-center pt-1" style={{ color: T.textFaint }}>
                                                    Showing 5 of {criticalCallsList.length} critical conversations · Change range to narrow scope
                                                </p>
                                            )}
                                        </Panel>
                                    );
                                })()}
                            </div>
                        </>
                    )}
                </main>
            </div>

            {/* ── Performance Evidence Modal ── */}
            {evidenceModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
                    onClick={() => setEvidenceModal(null)}
                >
                    <div
                        className="rounded-xl border max-w-2xl w-full p-5 space-y-4 shadow-2xl relative max-h-[85vh] overflow-y-auto"
                        style={{ background: T.panel, borderColor: T.panelBorder, color: T.text }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3 border-b pb-3" style={{ borderColor: T.panelBorder }}>
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                                    Performance Evidence
                                </span>
                                <h3 className="text-base font-black mt-0.5" style={{ color: T.text }}>
                                    {evidenceModal.title}
                                </h3>
                                <p className="text-xs text-slate-400 mt-0.5">
                                    Showing {evidenceModal.supportingCalls?.length || 0} of {evidenceModal.totalEligibleCalls || evidenceModal.supportingCalls?.length || 0} eligible calls
                                    {evidenceModal.totalQualifyingCalls != null && ` (${evidenceModal.totalQualifyingCalls} qualifying calls)`}
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                {evidenceModal.repId && (
                                    <button
                                        onClick={() => {
                                            const repId = evidenceModal.repId;
                                            const dimKey = evidenceModal.dimensionKey;
                                            const repName = evidenceModal.repName;
                                            const dimName = evidenceModal.dimensionName;
                                            setEvidenceModal(null);
                                            handleOpenAllEvidence(repId, dimKey, dimName, repName);
                                        }}
                                        className="px-2.5 py-1 rounded text-xs font-bold border border-blue-500/40 text-blue-400 hover:bg-blue-500/10 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                        <FileText size={11} /> View All ({evidenceModal.totalEligibleCalls || evidenceModal.supportingCalls?.length || 0})
                                    </button>
                                )}
                                <button
                                    onClick={() => setEvidenceModal(null)}
                                    className="w-7 h-7 rounded flex items-center justify-center border transition-colors cursor-pointer"
                                    style={{ background: T.panelHover, borderColor: T.panelBorder, color: T.textMuted }}
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        </div>

                        {evidenceModal.score != null && (
                            <div className="p-3 rounded-lg border flex items-center justify-between"
                                style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                <div>
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                        Representative Score vs Team Average
                                    </span>
                                    <div className="flex items-baseline gap-2 mt-0.5">
                                        <span className="text-2xl font-black" style={{ color: T.text }}>
                                            {evidenceModal.score}
                                        </span>
                                        <span className="text-xs font-semibold" style={{ color: T.textMuted }}>
                                            (Team Average: {evidenceModal.teamAvg})
                                        </span>
                                    </div>
                                </div>
                                <span className={`text-xs font-bold px-2.5 py-1 rounded ${evidenceModal.delta >= 0 ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" : "bg-rose-500/15 text-rose-400 border border-rose-500/30"}`}>
                                    {evidenceModal.delta >= 0 ? `+${evidenceModal.delta} pts above average` : `${evidenceModal.delta} pts below average`}
                                </span>
                            </div>
                        )}

                        {evidenceModal.description && (
                            <p className="text-xs" style={{ color: T.textMuted }}>
                                {evidenceModal.description}
                            </p>
                        )}

                        {/* Supporting calls list */}
                        <div className="space-y-2 pt-1">
                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                                Supporting Conversations ({evidenceModal.supportingCalls?.length || 0})
                            </span>

                            {evidenceModal.supportingCalls?.length > 0 ? (
                                <div className="space-y-1.5">
                                    {evidenceModal.supportingCalls.map((call, idx) => (
                                        <div
                                            key={call.callId || idx}
                                            className="p-2.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                                            style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-black truncate max-w-[240px]" style={{ color: T.text }}>
                                                        {call.fileName || `Call #${call.callId}`}
                                                    </span>
                                                    {call.overallScore != null && (
                                                        <span className="text-[10px] font-bold text-amber-400">
                                                            {call.overallScore}/100 QA
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="text-[10px]" style={{ color: T.textFaint }}>
                                                    Rep: {call.repName} · {call.createdAt ? new Date(call.createdAt).toLocaleDateString() : ""}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <button
                                                    onClick={() => {
                                                        setCreateActionModal({
                                                            repId: evidenceModal.repId,
                                                            repName: evidenceModal.repName || call.repName,
                                                            sourceCallId: call.callId,
                                                            dimensionName: evidenceModal.dimensionName,
                                                            title: `Coach on ${evidenceModal.dimensionName || 'Competency'} (${call.fileName || `Call #${call.callId}`})`,
                                                            notes: `Call #${call.callId} scored ${call.overallScore != null ? call.overallScore : 'N/A'}`
                                                        });
                                                    }}
                                                    className="px-2 py-1 rounded text-xs font-bold border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 inline-flex items-center gap-1 cursor-pointer"
                                                >
                                                    <Plus size={10} /> Coach
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedEvidenceCall({
                                                            callId: call.callId,
                                                            dimensionKey: evidenceModal.dimensionKey,
                                                            dimensionName: evidenceModal.dimensionName,
                                                            repId: evidenceModal.repId,
                                                            repName: evidenceModal.repName || call.repName
                                                        });
                                                    }}
                                                    className="px-2.5 py-1 rounded text-xs font-bold border transition-colors inline-flex items-center gap-1 hover:text-white cursor-pointer"
                                                    style={{ background: T.panel, borderColor: T.panelBorder, color: T.text }}
                                                >
                                                    Inspect Call <ArrowRight size={10} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs italic" style={{ color: T.textFaint }}>
                                    No supporting conversations found for this competency.
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ── Paginated All Evidence Drawer ── */}
            {allEvidenceDrawer && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
                    onClick={() => setAllEvidenceDrawer(null)}
                >
                    <div
                        className="rounded-xl border max-w-3xl w-full p-5 space-y-4 shadow-2xl relative max-h-[85vh] flex flex-col"
                        style={{ background: T.panel, borderColor: T.panelBorder, color: T.text }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3 border-b pb-3 flex-shrink-0" style={{ borderColor: T.panelBorder }}>
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                                    All Conversation Evidence · Paginated Archive
                                </span>
                                <h3 className="text-base font-black mt-0.5" style={{ color: T.text }}>
                                    {allEvidenceDrawer.repName} · {allEvidenceDrawer.dimensionName}
                                </h3>
                                <p className="text-xs text-slate-400 mt-0.5">
                                    Showing {allEvidenceDrawer.calls.length} of {allEvidenceDrawer.totalEligibleCalls} eligible calls
                                    ({allEvidenceDrawer.totalQualifyingCalls} qualifying calls)
                                </p>
                            </div>
                            <button
                                onClick={() => setAllEvidenceDrawer(null)}
                                className="w-7 h-7 rounded flex items-center justify-center border transition-colors cursor-pointer"
                                style={{ background: T.panelHover, borderColor: T.panelBorder, color: T.textMuted }}
                            >
                                <X size={14} />
                            </button>
                        </div>

                        {allEvidenceDrawer.repScore != null && (
                            <div className="p-3 rounded-lg border flex items-center justify-between flex-shrink-0"
                                style={{ background: T.panelHover, borderColor: T.panelBorder }}>
                                <div>
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                        Representative Score vs Team Average
                                    </span>
                                    <div className="flex items-baseline gap-2 mt-0.5">
                                        <span className="text-2xl font-black" style={{ color: T.text }}>
                                            {allEvidenceDrawer.repScore}
                                        </span>
                                        <span className="text-xs font-semibold" style={{ color: T.textMuted }}>
                                            (Team Avg: {allEvidenceDrawer.teamAvg})
                                        </span>
                                    </div>
                                </div>
                                <span className={`text-xs font-bold px-2.5 py-1 rounded ${allEvidenceDrawer.delta >= 0 ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" : "bg-rose-500/15 text-rose-400 border border-rose-500/30"}`}>
                                    {allEvidenceDrawer.delta >= 0 ? `+${allEvidenceDrawer.delta} pts above average` : `${allEvidenceDrawer.delta} pts below average`}
                                </span>
                            </div>
                        )}

                        <div className="overflow-y-auto space-y-2 pr-1 flex-1">
                            {allEvidenceDrawer.calls.length > 0 ? (
                                allEvidenceDrawer.calls.map((call, idx) => (
                                    <div
                                        key={call.callId || idx}
                                        className="p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                                        style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                    >
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className="text-xs font-black truncate max-w-[260px]" style={{ color: T.text }}>
                                                    {call.fileName || `Call #${call.callId}`}
                                                </span>
                                                {call.overallScore != null && (
                                                    <span className="text-xs font-mono font-bold" style={{ color: call.overallScore >= targetBenchmark ? "#34d399" : "#fbbf24" }}>
                                                        {call.overallScore}/100 QA
                                                    </span>
                                                )}
                                                {call.competencyScore != null && (
                                                    <span className="text-[11px] font-mono font-semibold text-slate-300">
                                                        (Score: {call.competencyScore})
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                                                <span>{call.createdAt ? new Date(call.createdAt).toLocaleDateString() : ""}</span>
                                                {call.weakestDimension && (
                                                    <span>· Weakest: <span className="text-amber-400">{call.weakestDimension}</span></span>
                                                )}
                                                {call.triggerReason && (
                                                    <span>· <span className="text-rose-400">{call.triggerReason}</span></span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 flex-shrink-0">
                                            <button
                                                onClick={() => {
                                                    setCreateActionModal({
                                                        repId: allEvidenceDrawer.repId,
                                                        repName: allEvidenceDrawer.repName || call.repName,
                                                        sourceCallId: call.callId,
                                                        dimensionName: allEvidenceDrawer.dimensionName,
                                                        title: `Coach on ${allEvidenceDrawer.dimensionName} (${call.fileName || `Call #${call.callId}`})`,
                                                        notes: `Call #${call.callId} scored ${call.overallScore || 'N/A'}`
                                                    });
                                                }}
                                                className="px-2.5 py-1 rounded text-xs font-bold border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 flex items-center gap-1 cursor-pointer"
                                            >
                                                <Plus size={11} /> Coach
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedEvidenceCall({
                                                        callId: call.callId,
                                                        dimensionKey: allEvidenceDrawer.dimensionKey,
                                                        dimensionName: allEvidenceDrawer.dimensionName,
                                                        repId: allEvidenceDrawer.repId,
                                                        repName: allEvidenceDrawer.repName || call.repName
                                                    });
                                                }}
                                                className="px-2.5 py-1 rounded text-xs font-bold border transition-colors inline-flex items-center gap-1 hover:text-white cursor-pointer"
                                                style={{ background: T.panel, borderColor: T.panelBorder, color: T.text }}
                                            >
                                                Inspect Call <ArrowRight size={10} />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <p className="text-xs italic text-center py-6 text-slate-400">
                                    No evidence conversations found for this criteria.
                                </p>
                            )}
                        </div>

                        {allEvidenceDrawer.hasMore && (
                            <div className="pt-2 border-t flex justify-center flex-shrink-0" style={{ borderColor: T.panelBorder }}>
                                <button
                                    onClick={handleLoadMoreEvidence}
                                    disabled={loadingMoreEvidence}
                                    className="px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                                >
                                    {loadingMoreEvidence ? "Loading..." : "Load More Evidence"}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ── Create Coaching Action Modal Dialog ── */}
            {createActionModal && (
                <CreateCoachingActionModalDialog
                    initialData={createActionModal}
                    members={members}
                    leaderboard={performanceData?.leaderboard || []}
                    onClose={() => setCreateActionModal(null)}
                    onSubmit={handleCreateCoachingAction}
                    T={T}
                />
            )}

            {/* ── Deep Evidence Experience Drawer (Phase 5A) ── */}
            {selectedEvidenceCall && (
                <ConversationEvidenceDrawer
                    callId={selectedEvidenceCall.callId}
                    dimensionKey={selectedEvidenceCall.dimensionKey}
                    repId={selectedEvidenceCall.repId}
                    repName={selectedEvidenceCall.repName}
                    companySlug={companySlug}
                    targetBenchmark={targetBenchmark}
                    coachingThreshold={coachingThreshold}
                    onClose={() => setSelectedEvidenceCall(null)}
                    onCreateCoachingAction={(prefill) => setCreateActionModal(prefill)}
                    T={T}
                />
            )}

            {/* ── Phase 5C-P1: Closed-Loop Measurement Evidence Modal ── */}
            {measurementEvidenceModal && (
                <MeasurementEvidenceModalDialog
                    modalData={measurementEvidenceModal}
                    onClose={() => setMeasurementEvidenceModal(null)}
                    onInspectCall={(call) => {
                        setSelectedEvidenceCall({
                            callId: call.callId,
                            dimensionKey: measurementEvidenceModal.sourceCompetency ? measurementEvidenceModal.sourceCompetency.toLowerCase().replace(/\s+/g, '') : "overallScore",
                            dimensionName: measurementEvidenceModal.sourceCompetency || "Competency",
                            repId: measurementEvidenceModal.repId,
                            repName: measurementEvidenceModal.repName
                        });
                    }}
                    T={T}
                />
            )}
        </div>
    );
}

function CreateCoachingActionModalDialog({ initialData, members, leaderboard, onClose, onSubmit, T }) {
    const candidateReps = useMemo(() => {
        const set = new Map();
        if (Array.isArray(leaderboard)) {
            leaderboard.forEach(r => {
                if (r.repId) set.set(String(r.repId), { id: r.repId, name: r.repName, email: r.repEmail });
            });
        }
        if (Array.isArray(members)) {
            members.forEach(m => {
                if (m.id && !set.has(String(m.id))) {
                    set.set(String(m.id), { id: m.id, name: m.name, email: m.email });
                }
            });
        }
        return Array.from(set.values());
    }, [leaderboard, members]);

    const defaultRepId = initialData?.repId ? String(initialData.repId) : (candidateReps[0]?.id ? String(candidateReps[0].id) : "");
    const [repId, setRepId] = useState(defaultRepId);
    const [title, setTitle] = useState(initialData?.title || (initialData?.repName ? `Coaching for ${initialData.repName}` : "Coaching Plan"));
    const [sourceCompetency, setSourceCompetency] = useState(initialData?.dimensionName || "Communication");
    const [assignedToId, setAssignedToId] = useState(initialData?.assignedToId ? String(initialData.assignedToId) : "");
    const [dueDate, setDueDate] = useState(initialData?.dueDate || "");
    const [notes, setNotes] = useState(initialData?.notes || "");
    const [sourceCallId, setSourceCallId] = useState(initialData?.sourceCallId ? String(initialData.sourceCallId) : "");
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");

    const handleFormSubmit = async (e) => {
        e.preventDefault();
        if (!repId) {
            setErrorMsg("Please select a representative to coach.");
            return;
        }
        if (!title.trim()) {
            setErrorMsg("Please enter an action title.");
            return;
        }
        try {
            setSubmitting(true);
            setErrorMsg("");
            await onSubmit({
                repId: Number(repId),
                title: title.trim(),
                sourceCompetency: sourceCompetency || null,
                assignedToId: assignedToId ? Number(assignedToId) : null,
                dueDate: dueDate || null,
                notes: notes.trim() || null,
                sourceCallId: sourceCallId ? Number(sourceCallId) : null,
                source: "PERFORMANCE_CENTER"
            });
        } catch (err) {
            console.error("Error creating coaching action", err);
            setErrorMsg(err.response?.data?.message || err.message || "Failed to create coaching action.");
            setSubmitting(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="rounded-xl border max-w-lg w-full p-5 space-y-4 shadow-2xl relative max-h-[90vh] overflow-y-auto"
                style={{ background: T.panel, borderColor: T.panelBorder, color: T.text }}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-3 border-b pb-3" style={{ borderColor: T.panelBorder }}>
                    <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block">
                            Operational Coaching
                        </span>
                        <h3 className="text-base font-black mt-0.5" style={{ color: T.text }}>
                            Create Coaching Action
                        </h3>
                    </div>
                    <button
                        onClick={onClose}
                        className="w-7 h-7 rounded flex items-center justify-center border transition-colors cursor-pointer"
                        style={{ background: T.panelHover, borderColor: T.panelBorder, color: T.textMuted }}
                    >
                        <X size={14} />
                    </button>
                </div>

                {errorMsg && (
                    <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 text-xs font-semibold">
                        {errorMsg}
                    </div>
                )}

                <form onSubmit={handleFormSubmit} className="space-y-3">
                    {/* Representative Selection */}
                    <div>
                        <label className="text-[11px] font-bold text-slate-300 block mb-1">
                            Representative *
                        </label>
                        <select
                            value={repId}
                            onChange={(e) => setRepId(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg text-xs font-medium border bg-slate-900 text-white outline-none focus:border-emerald-500"
                            style={{ borderColor: T.panelBorder }}
                            required
                        >
                            <option value="">-- Select Representative --</option>
                            {candidateReps.map((r) => (
                                <option key={r.id} value={r.id}>
                                    {r.name} {r.email ? `(${r.email})` : ""}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Action Title */}
                    <div>
                        <label className="text-[11px] font-bold text-slate-300 block mb-1">
                            Action Title *
                        </label>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g. Master Discovery Call Objection Handling"
                            className="w-full px-3 py-2 rounded-lg text-xs font-medium border bg-slate-900 text-white outline-none focus:border-emerald-500"
                            style={{ borderColor: T.panelBorder }}
                            required
                        />
                    </div>

                    {/* 2-column: Competency & Assignee */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="text-[11px] font-bold text-slate-300 block mb-1">
                                Source Competency
                            </label>
                            <select
                                value={sourceCompetency}
                                onChange={(e) => setSourceCompetency(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg text-xs font-medium border bg-slate-900 text-white outline-none focus:border-emerald-500"
                                style={{ borderColor: T.panelBorder }}
                            >
                                <option value="Communication">Communication</option>
                                <option value="Problem Resolution">Problem Resolution</option>
                                <option value="Professionalism">Professionalism</option>
                                <option value="Customer Satisfaction">Customer Satisfaction</option>
                                <option value="Other">Other / General</option>
                            </select>
                        </div>

                        <div>
                            <label className="text-[11px] font-bold text-slate-300 block mb-1">
                                Assigned Coach / Manager
                            </label>
                            <select
                                value={assignedToId}
                                onChange={(e) => setAssignedToId(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg text-xs font-medium border bg-slate-900 text-white outline-none focus:border-emerald-500"
                                style={{ borderColor: T.panelBorder }}
                            >
                                <option value="">-- Unassigned (Self) --</option>
                                {members.map((m) => (
                                    <option key={m.id} value={m.id}>
                                        {m.name} ({m.role || "Member"})
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* 2-column: Due Date & Source Call ID */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="text-[11px] font-bold text-slate-300 block mb-1">
                                Target Due Date
                            </label>
                            <input
                                type="date"
                                value={dueDate}
                                onChange={(e) => setDueDate(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg text-xs font-medium border bg-slate-900 text-white outline-none focus:border-emerald-500"
                                style={{ borderColor: T.panelBorder }}
                            />
                        </div>

                        <div>
                            <label className="text-[11px] font-bold text-slate-300 block mb-1">
                                Source Call ID (Optional)
                            </label>
                            <input
                                type="number"
                                value={sourceCallId}
                                onChange={(e) => setSourceCallId(e.target.value)}
                                placeholder="e.g. 104"
                                className="w-full px-3 py-2 rounded-lg text-xs font-medium border bg-slate-900 text-white outline-none focus:border-emerald-500"
                                style={{ borderColor: T.panelBorder }}
                            />
                        </div>
                    </div>

                    {/* Notes / Action Plan */}
                    <div>
                        <label className="text-[11px] font-bold text-slate-300 block mb-1">
                            Coaching Notes & Success Criteria
                        </label>
                        <textarea
                            rows={3}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Specify clear coaching directives, frameworks to review, or scheduled 1-on-1 goals..."
                            className="w-full px-3 py-2 rounded-lg text-xs font-medium border bg-slate-900 text-white outline-none focus:border-emerald-500 resize-none"
                            style={{ borderColor: T.panelBorder }}
                        />
                    </div>

                    {/* Form actions */}
                    <div className="pt-2 flex items-center justify-end gap-2 border-t" style={{ borderColor: T.panelBorder }}>
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-3 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer hover:bg-slate-800 text-slate-300"
                            style={{ borderColor: T.panelBorder }}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                        >
                            <CheckCheck size={13} />
                            {submitting ? "Saving..." : "Create Coaching Action"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

function MeasurementEvidenceModalDialog({ modalData, onClose, onInspectCall, T }) {
    const [loading, setLoading] = useState(true);
    const [evidence, setEvidence] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        let isMounted = true;
        setLoading(true);
        setError(null);
        api.get(`/api/coaching-actions/${modalData.actionId}/measurement/evidence`)
            .then(res => {
                if (isMounted) {
                    setEvidence(res.data);
                    setLoading(false);
                }
            })
            .catch(err => {
                if (isMounted) {
                    console.error("Failed to load measurement evidence", err);
                    setError(err.response?.data?.message || err.message || "Failed to load measurement evidence.");
                    setLoading(false);
                }
            });
        return () => { isMounted = false; };
    }, [modalData.actionId]);

    const status = evidence?.status || modalData.measurement?.status;
    const scoreDelta = evidence?.scoreDelta ?? modalData.measurement?.observedChange;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="rounded-2xl border max-w-4xl w-full p-5 sm:p-6 space-y-4 shadow-2xl relative max-h-[92vh] flex flex-col"
                style={{ background: T.panel, borderColor: T.panelBorder, color: T.text }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-3 border-b pb-3.5 flex-shrink-0" style={{ borderColor: T.panelBorder }}>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-black uppercase tracking-wider text-blue-400">
                                Closed-Loop Coaching Measurement
                            </span>
                            {evidence?.cycleNumber > 1 && (
                                <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                    Cycle {evidence.cycleNumber}
                                </span>
                            )}
                            {status === "IMPROVED" && (
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border bg-emerald-500/15 text-emerald-400 border-emerald-500/30 flex items-center gap-1">
                                    <TrendingUp size={10} /> IMPROVED
                                </span>
                            )}
                            {status === "DECLINED" && (
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border bg-rose-500/15 text-rose-400 border-rose-500/30 flex items-center gap-1">
                                    <TrendingDown size={10} /> DECLINED
                                </span>
                            )}
                            {status === "UNCHANGED" && (
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border bg-slate-500/15 text-slate-300 border-slate-500/30 flex items-center gap-1">
                                    <Minus size={10} /> UNCHANGED
                                </span>
                            )}
                            {status === "AWAITING_CALLS" && (
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border bg-amber-500/15 text-amber-300 border-amber-500/30 flex items-center gap-1">
                                    <Clock size={10} /> AWAITING CALLS
                                </span>
                            )}
                            {status === "INSUFFICIENT_DATA" && (
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border bg-amber-500/15 text-amber-300 border-amber-500/30 flex items-center gap-1">
                                    <AlertCircle size={10} /> INSUFFICIENT DATA
                                </span>
                            )}
                            {status === "NO_BASELINE_DATA" && (
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border bg-slate-500/15 text-slate-400 border-slate-500/30 flex items-center gap-1">
                                    <AlertCircle size={10} /> NO BASELINE DATA
                                </span>
                            )}
                            {status === "EXPIRED_INSUFFICIENT_DATA" && (
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border bg-slate-500/15 text-slate-400 border-slate-500/30 flex items-center gap-1">
                                    <Clock size={10} /> WINDOW EXPIRED
                                </span>
                            )}
                            {scoreDelta != null && (
                                <span className={`text-xs font-mono font-black px-2 py-0.5 rounded ${
                                    status === "IMPROVED" ? "text-emerald-400 bg-emerald-500/10" :
                                    status === "DECLINED" ? "text-rose-400 bg-rose-500/10" :
                                    "text-slate-300 bg-slate-500/10"
                                }`}>
                                    {scoreDelta > 0 ? `+${scoreDelta.toFixed(1)}` : scoreDelta.toFixed(1)} pts
                                </span>
                            )}
                        </div>
                        <h3 className="text-base font-black mt-1 text-white truncate">
                            {modalData.title}
                        </h3>
                        <p className="text-xs text-slate-300 mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-emerald-400">{modalData.repName}</span>
                            {modalData.sourceCompetency && (
                                <span className="text-slate-400">· Focus: <strong className="text-slate-200">{modalData.sourceCompetency}</strong></span>
                            )}
                            {modalData.completedAt && (
                                <span className="text-slate-400">· Completed: {new Date(modalData.completedAt).toLocaleDateString()}</span>
                            )}
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 rounded-lg flex items-center justify-center border transition-colors cursor-pointer flex-shrink-0"
                        style={{ background: T.panelHover, borderColor: T.panelBorder, color: T.textMuted }}
                    >
                        <X size={16} />
                    </button>
                </div>

                {/* Content Area */}
                {loading ? (
                    <div className="py-16 text-center text-xs text-slate-400 flex-1 flex items-center justify-center">
                        <RefreshCw size={18} className="animate-spin text-blue-400 mr-2" />
                        Loading conversation measurement evidence...
                    </div>
                ) : error ? (
                    <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-medium my-4">
                        {error}
                    </div>
                ) : (
                    <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                        {/* 2-Column Comparison Layout */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Baseline Column */}
                            <div className="rounded-xl border p-4 space-y-3 bg-slate-900/50" style={{ borderColor: T.panelBorder }}>
                                <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: T.panelBorder }}>
                                    <div>
                                        <h4 className="text-xs font-black uppercase tracking-wider text-slate-300">
                                            Baseline Sample
                                        </h4>
                                        <p className="text-[10px] text-slate-400">
                                            Pre-coaching (60-day lookback · up to 10 most recent calls)
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-sm font-mono font-black text-white block">
                                            {evidence?.baseline?.averageScore != null ? `${evidence.baseline.averageScore.toFixed(1)} avg` : "—"}
                                        </span>
                                        <span className="text-[10px] text-slate-400">
                                            {evidence?.baseline?.callCount ?? 0} conversations
                                        </span>
                                    </div>
                                </div>

                                {/* Calls list */}
                                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                                    {(evidence?.baseline?.calls || []).length === 0 ? (
                                        <p className="text-xs italic text-slate-400 py-4 text-center">
                                            No eligible baseline calls found prior to completion.
                                        </p>
                                    ) : (
                                        evidence.baseline.calls.map(c => (
                                            <div
                                                key={c.callId}
                                                className="p-2.5 rounded-lg border flex items-center justify-between gap-2 text-xs"
                                                style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700/80">
                                                            {c.createdAt ? new Date(c.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "Call"}
                                                        </span>
                                                        <p className="font-bold truncate text-white text-xs">
                                                            {c.fileName || `Call #${c.callId}`}
                                                        </p>
                                                    </div>
                                                    {c.dealName && (
                                                        <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                                            Deal: {c.dealName}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2 flex-shrink-0">
                                                    <div className="text-right">
                                                        <span className="text-xs font-mono font-black text-emerald-400 block">
                                                            {c.competencyScore} pts
                                                        </span>
                                                        <span className="text-[9px] text-slate-400">
                                                            {c.overallScore} QA
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => onInspectCall(c)}
                                                        className="px-2 py-1 rounded text-[10px] font-bold border transition-colors inline-flex items-center gap-0.5 text-blue-400 border-blue-500/30 hover:bg-blue-500/15 cursor-pointer"
                                                        title="Inspect Conversation Evidence"
                                                    >
                                                        Inspect ↗
                                                    </button>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            {/* Post-Coaching Column */}
                            <div className="rounded-xl border p-4 space-y-3 bg-slate-900/50" style={{ borderColor: T.panelBorder }}>
                                <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: T.panelBorder }}>
                                    <div>
                                        <h4 className="text-xs font-black uppercase tracking-wider text-slate-300">
                                            Post-Coaching Sample
                                        </h4>
                                        <p className="text-[10px] text-slate-400">
                                            Post-coaching (45-day window · first 10 eligible calls)
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-sm font-mono font-black text-white block">
                                            {evidence?.postCoaching?.averageScore != null ? `${evidence.postCoaching.averageScore.toFixed(1)} avg` : "—"}
                                        </span>
                                        <span className="text-[10px] text-slate-400">
                                            {evidence?.postCoaching?.callCount ?? 0} conversations
                                        </span>
                                    </div>
                                </div>

                                {/* Calls list */}
                                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                                    {(evidence?.postCoaching?.calls || []).length === 0 ? (
                                        <div className="py-6 text-center space-y-1">
                                            <p className="text-xs font-semibold text-amber-300">
                                                Awaiting subsequent conversations
                                            </p>
                                            <p className="text-[10px] text-slate-400">
                                                Calls completed after {modalData.completedAt ? new Date(modalData.completedAt).toLocaleDateString() : "action completion"} will automatically populate here.
                                            </p>
                                        </div>
                                    ) : (
                                        evidence.postCoaching.calls.map(c => (
                                            <div
                                                key={c.callId}
                                                className="p-2.5 rounded-lg border flex items-center justify-between gap-2 text-xs"
                                                style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700/80">
                                                            {c.createdAt ? new Date(c.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "Call"}
                                                        </span>
                                                        <p className="font-bold truncate text-white text-xs">
                                                            {c.fileName || `Call #${c.callId}`}
                                                        </p>
                                                    </div>
                                                    {c.dealName && (
                                                        <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                                            Deal: {c.dealName}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2 flex-shrink-0">
                                                    <div className="text-right">
                                                        <span className="text-xs font-mono font-black text-emerald-400 block">
                                                            {c.competencyScore} pts
                                                        </span>
                                                        <span className="text-[9px] text-slate-400">
                                                            {c.overallScore} QA
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => onInspectCall(c)}
                                                        className="px-2 py-1 rounded text-[10px] font-bold border transition-colors inline-flex items-center gap-0.5 text-blue-400 border-blue-500/30 hover:bg-blue-500/15 cursor-pointer"
                                                        title="Inspect Conversation Evidence"
                                                    >
                                                        Inspect ↗
                                                    </button>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Commercial Context (if available) */}
                        {evidence?.commercialContext && (
                            <div className="p-3 rounded-lg border bg-slate-900/60 text-xs text-slate-300 space-y-1" style={{ borderColor: T.panelBorder }}>
                                <span className="text-[10px] font-black uppercase text-slate-400 block">
                                    Commercial Context
                                </span>
                                <p className="font-medium text-slate-200">
                                    {evidence.commercialContext}
                                </p>
                            </div>
                        )}
                    </div>
                )}

                {/* Footer: Non-causal Footnote and Close */}
                <div className="pt-3 border-t flex items-center justify-between gap-3 flex-wrap flex-shrink-0" style={{ borderColor: T.panelBorder }}>
                    <p className="text-[10px] text-slate-400 italic max-w-xl leading-normal">
                        Observed changes reflect competency score comparisons before and after action completion. Convexa evaluates an observed change of at least ±3.0 points as a meaningful product-level signal. It does not establish direct causality.
                    </p>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer hover:bg-slate-800 text-slate-300 ml-auto"
                        style={{ borderColor: T.panelBorder }}
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}
