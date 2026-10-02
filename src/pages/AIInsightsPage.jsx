import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import api, { getUser } from "../services/api.js";
import { logoutAndRedirect } from "../components/ProtectedRoute";
import logo from "../assets/CONVEXA_AI_logo.png";
import { Sidebar } from "../components/Sidebar.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import {
    Brain, TrendingUp, TrendingDown, Target, ShieldAlert, Gauge, Flame,
    Menu, Sun, Moon, ArrowRight, ArrowUp, ArrowDown, MessageSquareWarning,
    Users, Lightbulb, CalendarCheck, Award, Sparkles, ChevronRight, CheckCircle2,
    AlertTriangle, Search, Filter, Clock, ExternalLink, FileText, Layers, DollarSign,
    X, Eye, HelpCircle, RefreshCw, Briefcase, Zap, AlertCircle, Quote, Info
} from "lucide-react";

/* ─────────────────────────────────────────────────────────────────────────────
 * Convexa AI — Executive Conversation Intelligence Center
 *
 * Translates customer conversations into verified commercial signals,
 * systemic sales objections, and deal-level risk alerts — backed by direct
 * transcript evidence.
 *
 * Sourced directly from GET /api/insights/conversation-intelligence.
 * ───────────────────────────────────────────────────────────────────────────── */

const VALID_RANGES = ["7d", "30d", "90d", "all"];

function formatCurrency(val) {
    if (!val || isNaN(Number(val))) return "$0";
    const num = Number(val);
    if (num >= 1_000_000) return `$${(num / 1_000_000).toFixed(1)}M`;
    if (num >= 1_000) return `$${(num / 1_000).toFixed(1)}K`;
    return `$${num.toLocaleString()}`;
}

function SectionLabel({ icon: Icon, children, tone = "#8b5cf6" }) {
    return (
        <div className="flex items-center gap-2">
            {Icon && (
                <div
                    className="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0"
                    style={{ background: `${tone}1c`, border: `1px solid ${tone}35` }}
                >
                    <Icon size={11} style={{ color: tone }} strokeWidth={2.5} />
                </div>
            )}
            <span className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: tone }}>
                {children}
            </span>
        </div>
    );
}

function Panel({ children, className = "", style = {}, T }) {
    return (
        <div
            className={`rounded-2xl p-5 sm:p-6 transition-all ${className}`}
            style={{ background: T.panel, border: `1px solid ${T.panelBorder}`, ...style }}
        >
            {children}
        </div>
    );
}

function PanelHeader({ title, sub, right, T }) {
    return (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
                <p className="text-sm font-bold tracking-tight" style={{ color: T.text }}>
                    {title}
                </p>
                {sub && <p className="text-xs mt-0.5" style={{ color: T.textMuted }}>{sub}</p>}
            </div>
            {right && <div className="flex-shrink-0">{right}</div>}
        </div>
    );
}

function Skeleton({ className = "", T }) {
    return (
        <div
            className={`rounded-xl ${className}`}
            style={{
                background: `linear-gradient(90deg, transparent 25%, ${T.panelHover} 50%, transparent 75%)`,
                backgroundSize: "200% 100%",
                animation: "shimmer 1.5s infinite",
            }}
        />
    );
}

export default function AIInsightsPage() {
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const [searchParams, setSearchParams] = useSearchParams();
    const location = useLocation();
    const navigate = useNavigate();
    const user = getUser();
    const companySlug = user?.companySlug || "default";
    const isExecutiveOrAdmin = user?.role === "OWNER" || user?.role === "ADMIN" || user?.role === "MANAGER";

    // 1. Initial Range: URL search param -> sessionStorage fallback -> default "30d"
    const [range, setRange] = useState(() => {
        const paramRange = searchParams.get("range");
        if (paramRange && VALID_RANGES.includes(paramRange.toLowerCase())) {
            return paramRange.toLowerCase();
        }
        try {
            const saved = sessionStorage.getItem(`ai_insights_range_${companySlug}`);
            if (saved && VALID_RANGES.includes(saved.toLowerCase())) {
                return saved.toLowerCase();
            }
        } catch (e) {}
        return "30d";
    });

    // 2. Initial Employee Scope: URL search param -> sessionStorage fallback -> default ""
    const [selectedEmployeeId, setSelectedEmployeeId] = useState(() => {
        const paramEmp = searchParams.get("employeeId") || searchParams.get("employee");
        if (paramEmp !== null && paramEmp !== undefined && paramEmp !== "") {
            return String(paramEmp);
        }
        try {
            const saved = sessionStorage.getItem(`ai_insights_employee_${companySlug}`);
            if (saved) return String(saved);
        } catch (e) {}
        return "";
    });

    const [intelligenceData, setIntelligenceData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [members, setMembers] = useState([]);
    const [evidenceModal, setEvidenceModal] = useState(null);

    const { themeMode, toggleTheme, T } = useTheme();

    // 3. Ensure initial URL parameters match active state on mount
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

    // 4. Synchronize state when browser Back / Forward buttons are pressed
    useEffect(() => {
        const urlRange = searchParams.get("range");
        const urlEmp = searchParams.get("employeeId") || searchParams.get("employee") || "";

        if (urlRange && VALID_RANGES.includes(urlRange.toLowerCase()) && urlRange.toLowerCase() !== range) {
            setRange(urlRange.toLowerCase());
            try {
                sessionStorage.setItem(`ai_insights_range_${companySlug}`, urlRange.toLowerCase());
            } catch (e) {}
        }

        if (urlEmp !== selectedEmployeeId) {
            setSelectedEmployeeId(urlEmp);
            try {
                sessionStorage.setItem(`ai_insights_employee_${companySlug}`, urlEmp);
            } catch (e) {}
        }
    }, [searchParams, companySlug]);

    // 5. User interaction handlers
    const handleRangeChange = (newRange) => {
        const normalized = VALID_RANGES.includes(newRange) ? newRange : "30d";
        setRange(normalized);
        try {
            sessionStorage.setItem(`ai_insights_range_${companySlug}`, normalized);
            sessionStorage.setItem(`ai_insights_scroll_${companySlug}`, "0");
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
            sessionStorage.setItem(`ai_insights_employee_${companySlug}`, normalizedId);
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

    // 6. Scroll position preservation and restoration
    useEffect(() => {
        const handleScroll = () => {
            try {
                sessionStorage.setItem(`ai_insights_scroll_${companySlug}`, window.scrollY.toString());
            } catch (e) {}
        };
        window.addEventListener("scroll", handleScroll, { passive: true });
        return () => window.removeEventListener("scroll", handleScroll);
    }, [companySlug]);

    const scrollRestoredRef = useRef(false);
    useEffect(() => {
        if (!loading && !scrollRestoredRef.current) {
            try {
                const savedScroll = sessionStorage.getItem(`ai_insights_scroll_${companySlug}`);
                if (savedScroll && Number(savedScroll) > 0) {
                    setTimeout(() => {
                        window.scrollTo({ top: Number(savedScroll), behavior: "instant" });
                    }, 60);
                }
            } catch (e) {}
            scrollRestoredRef.current = true;
        }
    }, [loading, companySlug]);

    // 7. Fetch Company Members for Rep Filter (if executive)
    useEffect(() => {
        if (!isExecutiveOrAdmin) return;
        api.get("/api/company/members")
            .then(res => {
                if (Array.isArray(res.data)) {
                    setMembers(res.data);
                } else if (res.data?.content && Array.isArray(res.data.content)) {
                    setMembers(res.data.content);
                }
            })
            .catch(() => {
                // Non-fatal: fallback to employees endpoint if members fails
                api.get("/api/company/employees")
                    .then(res => { if (Array.isArray(res.data)) setMembers(res.data); })
                    .catch(() => {});
            });
    }, [isExecutiveOrAdmin]);

    // 8. Fetch Executive Conversation Intelligence Data
    const fetchIntelligence = useCallback(async (r, empId) => {
        setLoading(true);
        setError(null);
        try {
            let url = `/api/insights/conversation-intelligence?range=${r}`;
            if (empId) {
                url += `&employeeId=${empId}`;
            }
            const res = await api.get(url);
            setIntelligenceData(res.data);
        } catch (err) {
            console.error("Failed to load conversation intelligence:", err);
            setError("Unable to load conversation intelligence right now. Please try again.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchIntelligence(range, selectedEmployeeId);
    }, [range, selectedEmployeeId, fetchIntelligence]);

    // Close evidence modal on Escape key
    useEffect(() => {
        if (!evidenceModal) return;
        const handleKeyDown = (e) => {
            if (e.key === "Escape") setEvidenceModal(null);
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [evidenceModal]);

    const handleLogout = () => logoutAndRedirect();

    const totalCalls = intelligenceData?.totalAnalyzedCalls ?? 0;
    const isLowSampleSize = totalCalls > 0 && totalCalls < 5;

    const rangeLabel = range === "7d" ? "Last 7 Days" : range === "30d" ? "Last 30 Days" : range === "90d" ? "Last 90 Days" : "All Time";

    // Find selected member name if scoped
    const selectedMemberName = useMemo(() => {
        if (!selectedEmployeeId) return null;
        const m = members.find(mem => String(mem.id) === String(selectedEmployeeId));
        return m?.name || "Selected Representative";
    }, [members, selectedEmployeeId]);

    const brief = intelligenceData?.executiveBrief;

    return (
        <div className="min-h-screen flex" style={{ background: T.pageBg, color: T.text, transition: "background 0.3s ease" }}>
            <Sidebar
                collapsed={sidebarCollapsed}
                setCollapsed={setSidebarCollapsed}
                T={T}
                user={user}
                handleLogout={handleLogout}
                currentPath={location.pathname}
                needsAttentionCount={intelligenceData?.criticalCalls?.length ?? 0}
                totalCalls={totalCalls}
            />

            <div className="flex-1 min-w-0 flex flex-col">
                {/* ── Top Header ── */}
                <header className="sticky top-0 z-30" style={{ background: T.headerBg, borderBottom: `1px solid ${T.divider}`, backdropFilter: "blur(20px)" }}>
                    <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="md:hidden flex items-center gap-2 flex-shrink-0">
                                <img src={logo} alt="Convexa AI" className="h-6 w-auto" />
                            </div>
                            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                                style={{ background: "rgba(139,92,246,0.14)", border: "1px solid rgba(139,92,246,0.28)" }}>
                                <Brain size={18} style={{ color: "#a78bfa" }} />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <h1 className="text-sm sm:text-base font-black truncate" style={{ color: T.text }}>
                                        AI Conversation Intelligence
                                    </h1>
                                    <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold"
                                        style={{ background: "rgba(16,185,129,0.12)", color: "#10b981", border: "1px solid rgba(16,185,129,0.25)" }}>
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        Live Signals
                                    </span>
                                </div>
                                <p className="text-[11px] truncate hidden sm:block" style={{ color: T.textFaint }}>
                                    Turn customer conversations into verified commercial and market intelligence
                                </p>
                            </div>
                        </div>

                        {/* Top Right Controls */}
                        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
                            {/* Rep Filter Dropdown (for Owners/Admins) */}
                            {isExecutiveOrAdmin && members.length > 0 && (
                                <div className="hidden lg:flex items-center gap-1.5">
                                    <Users size={13} style={{ color: T.textFaint }} />
                                    <select
                                        value={selectedEmployeeId}
                                        onChange={(e) => handleEmployeeChange(e.target.value)}
                                        className="text-xs font-semibold px-2.5 py-1.5 rounded-xl border transition-colors outline-none cursor-pointer"
                                        style={{
                                            background: T.panel,
                                            borderColor: T.panelBorder,
                                            color: T.text,
                                        }}
                                    >
                                        <option value="">All Sales Reps ({members.length})</option>
                                        {members.map(m => (
                                            <option key={m.id} value={m.id}>{m.name || m.email}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Date Range Selector */}
                            <div className="flex items-center gap-0.5 rounded-xl p-1" style={{ background: T.panelHover }}>
                                {[
                                    { id: "7d", label: "7D" },
                                    { id: "30d", label: "30D" },
                                    { id: "90d", label: "90D" },
                                    { id: "all", label: "All" }
                                ].map(({ id, label }) => (
                                    <button
                                        key={id}
                                        onClick={() => handleRangeChange(id)}
                                        className="px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold transition-all"
                                        style={range === id
                                            ? { background: "rgba(139,92,246,0.2)", color: "#c4b5fd" }
                                            : { color: T.textFaint }}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>

                            {/* Theme Toggle */}
                            <button
                                onClick={toggleTheme}
                                className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex-shrink-0 transition-colors"
                                style={{ background: T.panelHover, border: `1px solid ${T.panelBorder}` }}
                                title="Toggle Theme"
                            >
                                {themeMode === "dark" ? <Sun size={14} style={{ color: T.textMuted }} /> : <Moon size={14} style={{ color: T.textMuted }} />}
                            </button>

                            {/* Mobile menu button */}
                            <button
                                onClick={() => setMobileMenuOpen(o => !o)}
                                className="md:hidden flex items-center justify-center w-8 h-8 rounded-xl flex-shrink-0"
                                style={{ background: T.panelHover, border: `1px solid ${T.panelBorder}` }}
                            >
                                <Menu size={15} style={{ color: T.textMuted }} />
                            </button>
                        </div>
                    </div>

                    {/* Scope context banner */}
                    <div className="px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                        style={{ background: T.panelHover, borderTop: `1px solid ${T.divider}` }}>
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="font-bold uppercase tracking-wider text-[10px]" style={{ color: "#a78bfa" }}>
                                Active Scope:
                            </span>
                            <span className="font-semibold" style={{ color: T.textMuted }}>
                                {selectedMemberName ? `Rep-scoped · ${selectedMemberName}` : "Company-wide · All Customer Interactions"}
                            </span>
                            <span style={{ color: T.textFaint }}>•</span>
                            <span style={{ color: T.textFaint }}>{rangeLabel}</span>
                        </div>
                        {isLowSampleSize && (
                            <span className="inline-flex items-center gap-1 font-bold text-[10px] text-amber-400">
                                <AlertCircle size={12} />
                                Limited sample size ({totalCalls} calls) · Trends stabilize at 10+ calls
                            </span>
                        )}
                    </div>
                </header>

                {/* ── Main Dashboard Content ── */}
                <main className="flex-1 px-4 sm:px-6 py-6 space-y-6 max-w-7xl w-full mx-auto">
                    {loading ? (
                        <div className="space-y-6">
                            <Skeleton T={T} className="h-32 w-full" />
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                                {Array.from({ length: 6 }).map((_, i) => (
                                    <Skeleton key={i} T={T} className="h-24" />
                                ))}
                            </div>
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                <Skeleton T={T} className="h-64" />
                                <Skeleton T={T} className="h-64" />
                            </div>
                        </div>
                    ) : error ? (
                        <Panel T={T} className="text-center py-16">
                            <AlertTriangle size={32} className="mx-auto mb-3 text-rose-400" />
                            <p className="text-base font-bold" style={{ color: T.text }}>Failed to load conversation intelligence</p>
                            <p className="text-xs mt-1 mb-4" style={{ color: T.textFaint }}>{error}</p>
                            <button
                                onClick={() => fetchIntelligence(range, selectedEmployeeId)}
                                className="px-4 py-2 rounded-xl text-xs font-bold transition-opacity hover:opacity-90 inline-flex items-center gap-2 text-white"
                                style={{ background: "#7c3aed" }}
                            >
                                <RefreshCw size={13} /> Retry Analysis
                            </button>
                        </Panel>
                    ) : totalCalls === 0 ? (
                        <Panel T={T} className="text-center py-20">
                            <Brain size={36} className="mx-auto mb-4" style={{ color: "#a78bfa" }} />
                            <h2 className="text-lg font-black" style={{ color: T.text }}>No Conversation Data Found</h2>
                            <p className="text-xs mt-1.5 max-w-md mx-auto" style={{ color: T.textMuted }}>
                                No calls have been analyzed in this time period ({rangeLabel}). Upload call recordings or connect meeting integrations to unlock executive conversation intelligence.
                            </p>
                            <div className="mt-6 flex justify-center gap-3">
                                <Link
                                    to={`/w/${companySlug}/upload`}
                                    state={{ from: `${location.pathname}${location.search}` }}
                                    className="px-4 py-2 rounded-xl text-xs font-bold transition-opacity hover:opacity-90 inline-flex items-center gap-2 text-white shadow-sm"
                                    style={{ background: "#7c3aed" }}
                                >
                                    Upload Call Recording
                                </Link>
                                <button
                                    onClick={() => handleRangeChange("all")}
                                    className="px-4 py-2 rounded-xl text-xs font-bold border transition-colors"
                                    style={{ borderColor: T.panelBorder, color: T.text, background: T.panelHover }}
                                >
                                    View All Time
                                </button>
                            </div>
                        </Panel>
                    ) : (
                        <>
                            {/* ── Section B: Executive Intelligence Briefing ── */}
                            <Panel
                                T={T}
                                style={{
                                    background: themeMode === "dark"
                                        ? "linear-gradient(135deg, rgba(124,58,237,0.1) 0%, rgba(37,99,235,0.06) 100%)"
                                        : "linear-gradient(135deg, #f5f3ff 0%, #eff6ff 100%)",
                                    borderColor: themeMode === "dark" ? "rgba(139,92,246,0.3)" : "#ddd6fe",
                                }}
                            >
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 mb-4"
                                    style={{ borderBottom: `1px solid ${T.divider}` }}>
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-8 h-8 rounded-xl flex items-center justify-center"
                                            style={{ background: "rgba(139,92,246,0.2)", color: "#a78bfa" }}>
                                            <Sparkles size={16} />
                                        </div>
                                        <div>
                                            <p className="text-xs font-black uppercase tracking-wider" style={{ color: "#8b5cf6" }}>
                                                Executive Intelligence Briefing
                                            </p>
                                            <p className="text-[11px]" style={{ color: T.textMuted }}>
                                                Cross-conversation executive synthesis · {rangeLabel}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span
                                            className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1.5"
                                            style={{
                                                background: brief?.status === "CRITICAL_RISK"
                                                    ? "rgba(239,68,68,0.15)"
                                                    : brief?.status === "ATTENTION_REQUIRED"
                                                    ? "rgba(245,158,11,0.15)"
                                                    : brief?.status === "INSUFFICIENT_DATA"
                                                    ? "rgba(148,163,184,0.15)"
                                                    : "rgba(16,185,129,0.15)",
                                                color: brief?.status === "CRITICAL_RISK"
                                                    ? "#f87171"
                                                    : brief?.status === "ATTENTION_REQUIRED"
                                                    ? "#fbbf24"
                                                    : brief?.status === "INSUFFICIENT_DATA"
                                                    ? "#94a3b8"
                                                    : "#34d399",
                                                border: `1px solid ${
                                                    brief?.status === "CRITICAL_RISK"
                                                        ? "rgba(239,68,68,0.3)"
                                                        : brief?.status === "ATTENTION_REQUIRED"
                                                        ? "rgba(245,158,11,0.3)"
                                                        : brief?.status === "INSUFFICIENT_DATA"
                                                        ? "rgba(148,163,184,0.3)"
                                                        : "rgba(16,185,129,0.3)"
                                                }`
                                            }}
                                        >
                                            {brief?.status === "CRITICAL_RISK" ? (
                                                <><ShieldAlert size={12} /> Action Required</>
                                            ) : brief?.status === "ATTENTION_REQUIRED" ? (
                                                <><AlertCircle size={12} /> Attention Needed</>
                                            ) : brief?.status === "INSUFFICIENT_DATA" ? (
                                                <><HelpCircle size={12} /> Baseline Needed</>
                                            ) : (
                                                <><CheckCircle2 size={12} /> No Active Dialogue Risks</>
                                            )}
                                        </span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                                    <div className="p-4 rounded-xl border-l-2 border-l-purple-500" style={{ background: T.panel, border: `1px solid ${T.panelBorder}`, borderLeftColor: "#8b5cf6", borderLeftWidth: "3px" }}>
                                        <div className="flex items-center gap-2 mb-1.5">
                                            <Search size={13} className="text-purple-400" />
                                            <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: T.textFaint }}>
                                                1. Observed Fact
                                            </span>
                                        </div>
                                        <p className="text-xs leading-relaxed font-medium" style={{ color: T.text }}>
                                            {brief?.observedFact || "No significant dialogue anomalies detected across analyzed conversations."}
                                        </p>
                                    </div>

                                    <div className="p-4 rounded-xl border-l-2 border-l-blue-500" style={{ background: T.panel, border: `1px solid ${T.panelBorder}`, borderLeftColor: "#3b82f6", borderLeftWidth: "3px" }}>
                                        <div className="flex items-center gap-2 mb-1.5">
                                            <Briefcase size={13} className="text-blue-400" />
                                            <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: T.textFaint }}>
                                                2. Commercial Impact
                                            </span>
                                        </div>
                                        <p className="text-xs leading-relaxed font-medium" style={{ color: T.text }}>
                                            {brief?.commercialImpact || "No direct pipeline exposure identified from conversational friction."}
                                        </p>
                                    </div>

                                    <div className="p-4 rounded-xl border-l-2 border-l-emerald-500" style={{ background: T.panel, border: `1px solid ${T.panelBorder}`, borderLeftColor: "#10b981", borderLeftWidth: "3px" }}>
                                        <div className="flex items-center gap-2 mb-1.5">
                                            <Target size={13} className="text-emerald-400" />
                                            <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: T.textFaint }}>
                                                3. Recommended Action
                                            </span>
                                        </div>
                                        <p className="text-xs leading-relaxed font-medium" style={{ color: T.text }}>
                                            {brief?.recommendedAction || "Continue monitoring discovery calls to reinforce winning sales responses."}
                                        </p>
                                    </div>
                                </div>
                            </Panel>

                            {/* ── Section C: Macro Signal Pulse (6 KPI Cards) ── */}
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                                {/* 1. Analyzed Calls */}
                                <Panel T={T} className="p-4 flex flex-col justify-between">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: T.textFaint }}>
                                            Analyzed Calls
                                        </span>
                                        <HelpCircle size={11} className="cursor-help" style={{ color: T.textFaint }} title="Total customer conversations processed and indexed for the selected period and scope." />
                                    </div>
                                    <div className="my-2">
                                        <p className="text-2xl font-black tracking-tight" style={{ color: T.text }}>
                                            {totalCalls}
                                        </p>
                                        <p className="text-[11px] font-medium" style={{ color: T.textMuted }}>
                                            {rangeLabel}
                                        </p>
                                    </div>
                                    {isLowSampleSize ? (
                                        <span className="text-[9px] font-bold text-amber-400">
                                            Limited sample size
                                        </span>
                                    ) : (
                                        <span className="text-[9px] font-bold text-emerald-400/80">
                                            100% indexed
                                        </span>
                                    )}
                                </Panel>

                                {/* 2. High Buying Intent Rate */}
                                <Panel T={T} className="p-4 flex flex-col justify-between">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: T.textFaint }}>
                                            High Buying Intent Rate
                                        </span>
                                        <HelpCircle size={11} className="cursor-help" style={{ color: T.textFaint }} title="Percentage of calls where AI detected verified customer purchase intent or budget authorization." />
                                    </div>
                                    <div className="my-2">
                                        <p className="text-2xl font-black tracking-tight text-emerald-400">
                                            {intelligenceData?.highBuyingIntentRate ?? 0}%
                                        </p>
                                        <p className="text-[11px] font-medium" style={{ color: T.textMuted }}>
                                            {intelligenceData?.highBuyingIntentCount ?? 0} of {totalCalls} calls
                                        </p>
                                    </div>
                                    <span className="text-[9px] font-bold" style={{ color: T.textFaint }}>
                                        Purchase signals verified
                                    </span>
                                </Panel>

                                {/* 3. Unresolved Objection Rate */}
                                <Panel T={T} className="p-4 flex flex-col justify-between">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: T.textFaint }}>
                                            Unresolved Objections
                                        </span>
                                        <HelpCircle size={11} className="cursor-help" style={{ color: T.textFaint }} title="Customer objections (pricing, timing, authority) not successfully addressed by call close." />
                                    </div>
                                    <div className="my-2">
                                        {(intelligenceData?.totalObjectionsCount ?? 0) === 0 ? (
                                            <>
                                                <p className="text-2xl font-black tracking-tight text-emerald-400">
                                                    None Detected
                                                </p>
                                                <p className="text-[11px] font-medium" style={{ color: T.textMuted }}>
                                                    0 objections in period
                                                </p>
                                            </>
                                        ) : (
                                            <>
                                                <p className="text-2xl font-black tracking-tight"
                                                    style={{ color: (intelligenceData?.unresolvedObjectionRate ?? 0) > 40 ? "#f87171" : "#fbbf24" }}>
                                                    {intelligenceData?.unresolvedObjectionRate ?? 0}%
                                                </p>
                                                <p className="text-[11px] font-medium" style={{ color: T.textMuted }}>
                                                    {intelligenceData?.unresolvedObjectionsCount ?? 0} open of {intelligenceData?.totalObjectionsCount ?? 0} total
                                                </p>
                                            </>
                                        )}
                                    </div>
                                    <span className="text-[9px] font-bold" style={{ color: T.textFaint }}>
                                        {(intelligenceData?.totalObjectionsCount ?? 0) === 0 ? "Zero customer friction" : "Dialogue friction points"}
                                    </span>
                                </Panel>

                                {/* 4. High-Severity Conversation Risk */}
                                <Panel T={T} className="p-4 flex flex-col justify-between">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: T.textFaint }}>
                                            Conversation Risk
                                        </span>
                                        <HelpCircle size={11} className="cursor-help" style={{ color: T.textFaint }} title="Calls exhibiting HIGH dialogue threats, competitor risks, negative sentiment, or low QA execution." />
                                    </div>
                                    <div className="my-2">
                                        <p className="text-2xl font-black tracking-tight"
                                            style={{ color: (intelligenceData?.highRiskCallCount ?? 0) > 0 ? "#f87171" : "#34d399" }}>
                                            {intelligenceData?.highRiskCallCount ?? 0}
                                        </p>
                                        <p className="text-[11px] font-medium" style={{ color: T.textMuted }}>
                                            {intelligenceData?.highRiskCallRate ?? 0}% of analyzed volume
                                        </p>
                                    </div>
                                    <span className="text-[9px] font-bold" style={{ color: T.textFaint }}>
                                        Dialogue threat triggers
                                    </span>
                                </Panel>

                                {/* 5. Customer Sentiment Index */}
                                <Panel T={T} className="p-4 flex flex-col justify-between">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: T.textFaint }}>
                                            Sentiment Index
                                        </span>
                                        <HelpCircle size={11} className="cursor-help" style={{ color: T.textFaint }} title="Proportional distribution of customer dialogue sentiment (Positive, Neutral, Negative)." />
                                    </div>
                                    <div className="my-2">
                                        <div className="flex items-baseline gap-1">
                                            <span className="text-2xl font-black tracking-tight text-emerald-400">
                                                {intelligenceData?.positivePercent ?? 0}%
                                            </span>
                                            <span className="text-[10px] font-bold" style={{ color: T.textFaint }}>Positive</span>
                                        </div>
                                        {/* Stacked bar */}
                                        <div className="w-full h-1.5 rounded-full overflow-hidden flex mt-2" style={{ background: T.panelHover }}>
                                            <div style={{ width: `${intelligenceData?.positivePercent ?? 0}%`, background: "#10b981" }} />
                                            <div style={{ width: `${intelligenceData?.neutralPercent ?? 0}%`, background: "#94a3b8" }} />
                                            <div style={{ width: `${intelligenceData?.negativePercent ?? 0}%`, background: "#ef4444" }} />
                                        </div>
                                    </div>
                                    <p className="text-[9px] font-bold text-rose-400">
                                        {intelligenceData?.negativePercent ?? 0}% Negative sentiment
                                    </p>
                                </Panel>

                                {/* 6. Average QA Score */}
                                <Panel T={T} className="p-4 flex flex-col justify-between">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: T.textFaint }}>
                                            Team QA Execution
                                        </span>
                                        <HelpCircle size={11} className="cursor-help" style={{ color: T.textFaint }} title="Average quality score across sales communication, problem resolution, professionalism, and customer satisfaction." />
                                    </div>
                                    <div className="my-2">
                                        <p className="text-2xl font-black tracking-tight" style={{ color: T.text }}>
                                            {intelligenceData?.avgScore ?? 0}
                                            <span className="text-xs font-normal" style={{ color: T.textFaint }}>/100</span>
                                        </p>
                                        <p className="text-[11px] font-medium" style={{ color: T.textMuted }}>
                                            Avg score across {totalCalls} calls
                                        </p>
                                    </div>
                                    <span className="text-[9px] font-bold" style={{ color: "#a78bfa" }}>
                                        Sales methodology execution
                                    </span>
                                </Panel>
                            </div>

                            {/* ── Section D: Primary Signal Matrix (Two Major Panels) ── */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                {/* Panel 1: Objection & Friction Intelligence */}
                                <Panel T={T}>
                                    <PanelHeader
                                        T={T}
                                        title="Objection & Friction Intelligence"
                                        sub={`Systemic customer resistance & resolution rate across dialogue · ${rangeLabel}`}
                                        right={
                                            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full"
                                                style={{ background: T.panelHover, color: T.textFaint }}>
                                                {intelligenceData?.objections?.length ?? 0} Themes Detected
                                            </span>
                                        }
                                    />
                                    <div className="space-y-3">
                                        {(!intelligenceData?.objections || intelligenceData.objections.length === 0) ? (
                                            <p className="text-xs py-8 text-center" style={{ color: T.textFaint }}>
                                                No customer objections detected in this period.
                                            </p>
                                        ) : (
                                            intelligenceData.objections.map((obj, i) => (
                                                <div
                                                    key={i}
                                                    className="p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                                    style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <Target size={13} className="text-purple-400 flex-shrink-0" />
                                                            <p className="text-xs font-black truncate" style={{ color: T.text }} title={obj.objection}>
                                                                {obj.objection}
                                                            </p>
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                                            <span style={{ color: T.textMuted }}>
                                                                {obj.frequency} occurrence{obj.frequency !== 1 ? "s" : ""} ({obj.percentage}% of calls)
                                                            </span>
                                                            <span style={{ color: T.textFaint }}>•</span>
                                                            <span
                                                                className="font-bold px-1.5 py-0.5 rounded text-[10px]"
                                                                style={{
                                                                    background: obj.resolutionRate >= 60 ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)",
                                                                    color: obj.resolutionRate >= 60 ? "#34d399" : "#f87171"
                                                                }}
                                                            >
                                                                {obj.resolvedCount} Resolved · {obj.unresolvedCount} Open ({obj.resolutionRate}%)
                                                            </span>
                                                            {obj.affectedDealsCount > 0 && (
                                                                <>
                                                                    <span style={{ color: T.textFaint }}>•</span>
                                                                    <span className="font-semibold text-amber-400">
                                                                        {obj.affectedDealsCount} Deal{obj.affectedDealsCount !== 1 ? "s" : ""} ({formatCurrency(obj.affectedDealValues)})
                                                                    </span>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <button
                                                        onClick={() => setEvidenceModal({
                                                            title: obj.objection,
                                                            type: "Objection Evidence",
                                                            frequency: obj.frequency,
                                                            quotes: obj.sampleQuotes,
                                                            callIds: obj.callIds,
                                                            supportingCalls: obj.supportingCalls,
                                                            dealsCount: obj.affectedDealsCount,
                                                            dealValues: obj.affectedDealValues,
                                                            linkedDeals: obj.linkedDeals,
                                                        })}
                                                        aria-label={`View evidence for objection ${obj.objection}`}
                                                        className="px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 flex-shrink-0"
                                                        style={{ background: T.panel, borderColor: T.panelBorder, color: T.text }}
                                                    >
                                                        <Eye size={12} className="text-purple-400" />
                                                        View Evidence
                                                    </button>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </Panel>

                                {/* Panel 2: Commercial & Market Risk */}
                                <Panel T={T}>
                                    <PanelHeader
                                        T={T}
                                        title="Commercial & Market Risk"
                                        sub={`High-priority dialogue threats & competitor incursions · ${rangeLabel}`}
                                        right={
                                            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full"
                                                style={{ background: T.panelHover, color: T.textFaint }}>
                                                {intelligenceData?.commercialRisks?.length ?? 0} Threats Flagged
                                            </span>
                                        }
                                    />
                                    <div className="space-y-3">
                                        {(!intelligenceData?.commercialRisks || intelligenceData.commercialRisks.length === 0) ? (
                                            <p className="text-xs py-8 text-center text-emerald-400 font-medium">
                                                No critical commercial risk flags detected in the analyzed sample for {rangeLabel}.
                                            </p>
                                        ) : (
                                            intelligenceData.commercialRisks.map((risk, i) => (
                                                <div
                                                    key={i}
                                                    className="p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                                    style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <span
                                                                className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider"
                                                                style={{
                                                                    background: risk.severity === "HIGH" ? "rgba(239,68,68,0.15)" : "rgba(245,158,11,0.15)",
                                                                    color: risk.severity === "HIGH" ? "#f87171" : "#fbbf24",
                                                                    border: `1px solid ${risk.severity === "HIGH" ? "rgba(239,68,68,0.3)" : "rgba(245,158,11,0.3)"}`
                                                                }}
                                                            >
                                                                {risk.severity} Risk
                                                            </span>
                                                            <p className="text-xs font-black truncate" style={{ color: T.text }} title={risk.message}>
                                                                {risk.message}
                                                            </p>
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                                            <span style={{ color: T.textMuted }}>
                                                                Appeared in {risk.affectedCallsCount} conversation{risk.affectedCallsCount !== 1 ? "s" : ""}
                                                            </span>
                                                            {risk.dealNames && risk.dealNames.length > 0 && (
                                                                <>
                                                                    <span style={{ color: T.textFaint }}>•</span>
                                                                    <span className="font-semibold text-rose-400">
                                                                        Touches: {risk.dealNames.slice(0, 2).join(", ")}{risk.dealNames.length > 2 ? ` +${risk.dealNames.length - 2}` : ""}
                                                                    </span>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <button
                                                        onClick={() => setEvidenceModal({
                                                            title: risk.message,
                                                            type: `${risk.severity} Commercial Risk`,
                                                            severity: risk.severity,
                                                            frequency: risk.frequency,
                                                            quotes: risk.sampleQuote ? [risk.sampleQuote] : [],
                                                            callIds: risk.callIds,
                                                            supportingCalls: risk.supportingCalls,
                                                            dealsCount: risk.affectedDealsCount ?? (risk.dealNames?.length ?? 0),
                                                            dealValues: risk.affectedDealValues,
                                                            linkedDeals: risk.linkedDeals,
                                                            dealNames: risk.dealNames,
                                                        })}
                                                        aria-label={`View evidence for ${risk.message}`}
                                                        className="px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 flex-shrink-0"
                                                        style={{ background: T.panel, borderColor: T.panelBorder, color: T.text }}
                                                    >
                                                        <ShieldAlert size={12} className="text-rose-400" />
                                                        View Evidence
                                                    </button>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </Panel>
                            </div>

                            {/* ── Section E: Buying Signal Intelligence ── */}
                            <Panel T={T}>
                                <PanelHeader
                                    T={T}
                                    title="Customer Buying Signals & Verbatim Intent"
                                    sub={`Direct customer purchase quotes and buying-intent distribution · ${rangeLabel}`}
                                />
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                    {/* Left: Buying Intent Distribution */}
                                    <div className="space-y-3 p-4 rounded-xl" style={{ background: T.panelHover }}>
                                        <span className="text-[11px] font-black uppercase tracking-wider" style={{ color: T.textFaint }}>
                                            Buying Intent Distribution
                                        </span>
                                        <div className="space-y-3 pt-2">
                                            <div>
                                                <div className="flex justify-between text-xs mb-1">
                                                    <span className="font-bold text-emerald-400">High Intent</span>
                                                    <span className="font-black" style={{ color: T.text }}>{intelligenceData?.highBuyingIntentRate ?? 0}%</span>
                                                </div>
                                                <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: T.panel }}>
                                                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${intelligenceData?.highBuyingIntentRate ?? 0}%` }} />
                                                </div>
                                            </div>

                                            <div>
                                                <div className="flex justify-between text-xs mb-1">
                                                    <span className="font-bold text-blue-400">Neutral / Moderate</span>
                                                    <span className="font-black" style={{ color: T.text }}>{intelligenceData?.neutralPercent ?? 0}%</span>
                                                </div>
                                                <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: T.panel }}>
                                                    <div className="h-full bg-blue-500 rounded-full" style={{ width: `${intelligenceData?.neutralPercent ?? 0}%` }} />
                                                </div>
                                            </div>

                                            <div>
                                                <div className="flex justify-between text-xs mb-1">
                                                    <span className="font-bold text-rose-400">Low / Disengaged</span>
                                                    <span className="font-black" style={{ color: T.text }}>{intelligenceData?.negativePercent ?? 0}%</span>
                                                </div>
                                                <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: T.panel }}>
                                                    <div className="h-full bg-rose-500 rounded-full" style={{ width: `${intelligenceData?.negativePercent ?? 0}%` }} />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Right: Verbatim Customer Buying Quotes Feed (2 cols) */}
                                    <div className="lg:col-span-2 space-y-3">
                                        <span className="text-[11px] font-black uppercase tracking-wider" style={{ color: T.textFaint }}>
                                            Recent Verified Customer Purchase Triggers
                                        </span>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                            {(!intelligenceData?.buyingSignals || intelligenceData.buyingSignals.length === 0) ? (
                                                <div className="col-span-2 py-8 text-center">
                                                    <p className="text-xs" style={{ color: T.textFaint }}>
                                                        No verbatim buying quotes identified in this period yet ({rangeLabel}).
                                                    </p>
                                                </div>
                                            ) : (
                                                intelligenceData.buyingSignals.slice(0, 4).map((sig, i) => (
                                                    <div
                                                        key={i}
                                                        className="p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 transition-all"
                                                        style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                                    >
                                                        <div>
                                                            <div className="flex items-center justify-between gap-2 mb-1.5">
                                                                <span className="px-2 py-0.5 rounded text-[9px] font-extrabold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                                                    {sig.buyingIntent} Intent
                                                                </span>
                                                                <span className="text-[9px] font-bold text-emerald-400/90 inline-flex items-center gap-1">
                                                                    <CheckCircle2 size={10} /> Verified customer quote
                                                                </span>
                                                                <span className="text-[10px]" style={{ color: T.textFaint }}>
                                                                    {sig.createdAt ? new Date(sig.createdAt).toLocaleDateString() : ""}
                                                                </span>
                                                            </div>
                                                            <p className="text-xs italic leading-relaxed font-medium" style={{ color: T.text }}>
                                                                "{sig.quote}"
                                                            </p>
                                                        </div>

                                                        <div className="pt-2 flex items-center justify-between border-t text-[10px]"
                                                            style={{ borderColor: T.panelBorder }}>
                                                            <span className="truncate max-w-[140px]" style={{ color: T.textMuted }}>
                                                                {sig.customerAccount ? sig.customerAccount : sig.callFileName}
                                                            </span>
                                                            <Link
                                                                to={`/w/${companySlug}/calls/${sig.callId}`}
                                                                state={{ from: `${location.pathname}${location.search}` }}
                                                                aria-label={`Inspect call #${sig.callId}`}
                                                                className="font-bold flex items-center gap-1 hover:underline text-purple-400"
                                                            >
                                                                Inspect <ArrowRight size={10} />
                                                            </Link>
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </Panel>

                            {/* ── Section F: Market Voice & Customer Dynamics ── */}
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                {/* Top Keywords & Market Signals */}
                                <Panel T={T}>
                                    <SectionLabel icon={MessageSquareWarning} tone="#3b82f6">
                                        Top Keywords & Market Signals
                                    </SectionLabel>
                                    <p className="text-[11px] mt-1" style={{ color: T.textFaint }}>
                                        AI-extracted commercial entities · Click keyword to inspect supporting calls
                                    </p>
                                    <div className="mt-4 flex flex-wrap gap-2">
                                        {(!intelligenceData?.topKeywords || intelligenceData.topKeywords.length === 0) ? (
                                            <p className="text-xs py-4" style={{ color: T.textFaint }}>No recurring keywords detected in this period.</p>
                                        ) : (
                                            intelligenceData.topKeywords.slice(0, 10).map((k, i) => (
                                                <button
                                                    key={i}
                                                    type="button"
                                                    onClick={() => setEvidenceModal({
                                                        title: `Keyword: "${k.keyword}"`,
                                                        type: "Market Entity & Keyword Evidence",
                                                        callCount: k.count,
                                                        quotes: [],
                                                        callIds: k.callIds || [],
                                                        supportingCalls: k.supportingCalls || [],
                                                        dealsCount: 0,
                                                        dealValues: null,
                                                        linkedDeals: [],
                                                    })}
                                                    className="px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-all hover:border-purple-400 hover:scale-[1.02] cursor-pointer"
                                                    style={{ background: T.panelHover, borderColor: T.panelBorder, color: T.text }}
                                                    title={`Click to inspect calls mentioning "${k.keyword}"`}
                                                >
                                                    <span>{k.keyword}</span>
                                                    <span className="font-bold text-[10px] px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-400">
                                                        {k.count}×
                                                    </span>
                                                </button>
                                            ))
                                        )}
                                    </div>
                                </Panel>

                                {/* Call Type Distribution */}
                                <Panel T={T}>
                                    <SectionLabel icon={Layers} tone="#10b981">
                                        Call Type Distribution
                                    </SectionLabel>
                                    <p className="text-[11px] mt-1" style={{ color: T.textFaint }}>
                                        Sales stage & interaction categorization · {rangeLabel}
                                    </p>
                                    <div className="mt-4 space-y-2">
                                        {(!intelligenceData?.callTypeDistribution || Object.keys(intelligenceData.callTypeDistribution).length === 0) ? (
                                            <p className="text-xs py-4" style={{ color: T.textFaint }}>No call type data available.</p>
                                        ) : (
                                            (() => {
                                                const maxVal = Math.max(...Object.values(intelligenceData.callTypeDistribution), 1);
                                                return Object.entries(intelligenceData.callTypeDistribution).map(([type, count]) => {
                                                    const pctOfMax = Math.min(100, Math.round((count / maxVal) * 100));
                                                    return (
                                                        <div
                                                            key={type}
                                                            className="relative overflow-hidden rounded-xl p-2.5 transition-all border"
                                                            style={{ borderColor: T.panelBorder, background: T.panelHover }}
                                                        >
                                                            <div
                                                                className="absolute inset-y-0 left-0 opacity-15 pointer-events-none rounded-xl"
                                                                style={{ width: `${pctOfMax}%`, background: "#10b981" }}
                                                            />
                                                            <div className="relative flex items-center justify-between text-xs">
                                                                <span className="font-semibold truncate mr-2" style={{ color: T.text }}>{type}</span>
                                                                <span className="font-black px-2 py-0.5 rounded text-[11px]" style={{ background: T.panel, color: T.textMuted }}>
                                                                    {count} call{count !== 1 ? "s" : ""}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    );
                                                });
                                            })()
                                        )}
                                    </div>
                                </Panel>

                                {/* Team Competency Health */}
                                <Panel T={T}>
                                    <SectionLabel icon={Award} tone="#8b5cf6">
                                        Team Competency Health
                                    </SectionLabel>
                                    <p className="text-[11px] mt-1" style={{ color: T.textFaint }}>
                                        Average QA scores across sales methodology · Team-wide ({totalCalls} calls)
                                    </p>
                                    <div className="mt-4 space-y-2.5">
                                        {(!intelligenceData?.teamCompetencies || Object.keys(intelligenceData.teamCompetencies).length === 0) ? (
                                            <p className="text-xs py-4" style={{ color: T.textFaint }}>No competency scores yet.</p>
                                        ) : (
                                            Object.entries(intelligenceData.teamCompetencies).map(([label, score]) => (
                                                <div key={label}>
                                                    <div className="flex justify-between text-xs mb-1">
                                                        <span style={{ color: T.text }}>{label}</span>
                                                        <span className="font-bold" style={{ color: score >= 80 ? "#34d399" : score >= 65 ? "#fbbf24" : "#f87171" }}>
                                                            {score}/100
                                                        </span>
                                                    </div>
                                                    <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: T.panelHover }}>
                                                        <div
                                                            className="h-full rounded-full"
                                                            style={{
                                                                width: `${score}%`,
                                                                background: score >= 80 ? "#10b981" : score >= 65 ? "#f59e0b" : "#ef4444"
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </Panel>
                            </div>

                            {/* ── Section G: Leadership Action Center ── */}
                            <Panel T={T} style={{ background: "rgba(239,68,68,0.025)", borderColor: "rgba(239,68,68,0.18)" }}>
                                <PanelHeader
                                    T={T}
                                    title="Critical Calls Requiring Leadership Review"
                                    sub={`Conversations with negative sentiment, low QA scores, or critical risk flags · ${rangeLabel}`}
                                    right={
                                        <span className="px-2.5 py-1 rounded-full text-xs font-black text-rose-400 bg-rose-500/10 border border-rose-500/20">
                                            {intelligenceData?.criticalCalls?.length ?? 0} Calls Queued
                                        </span>
                                    }
                                />

                                {(!intelligenceData?.criticalCalls || intelligenceData.criticalCalls.length === 0) ? (
                                    <p className="text-xs py-8 text-center text-emerald-400 font-medium">
                                        No conversations currently meet the leadership review criteria for this period ({rangeLabel}).
                                    </p>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-xs border-collapse">
                                            <thead>
                                                <tr style={{ borderBottom: `1px solid ${T.panelBorder}`, color: T.textFaint }}>
                                                    <th className="py-2.5 px-3 font-bold uppercase text-[10px]">Call & Date</th>
                                                    <th className="py-2.5 px-3 font-bold uppercase text-[10px]">Account</th>
                                                    <th className="py-2.5 px-3 font-bold uppercase text-[10px]">Risk Trigger</th>
                                                    <th className="py-2.5 px-3 font-bold uppercase text-[10px]">Sentiment</th>
                                                    <th className="py-2.5 px-3 font-bold uppercase text-[10px]">QA Score</th>
                                                    <th className="py-2.5 px-3 font-bold uppercase text-[10px]">Linked Deal</th>
                                                    <th className="py-2.5 px-3 font-bold uppercase text-[10px]">Rep</th>
                                                    <th className="py-2.5 px-3 font-bold uppercase text-[10px] text-right">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y" style={{ borderColor: T.panelBorder }}>
                                                {intelligenceData.criticalCalls.map((call) => (
                                                    <tr key={call.callId} className="hover:bg-slate-500/5 transition-colors">
                                                        <td className="py-3 px-3">
                                                            <Link
                                                                to={`/w/${companySlug}/calls/${call.callId}`}
                                                                state={{ from: `${location.pathname}${location.search}` }}
                                                                className="font-black hover:underline truncate max-w-[160px] block"
                                                                style={{ color: T.text }}
                                                            >
                                                                {call.fileName}
                                                            </Link>
                                                            <span className="text-[10px]" style={{ color: T.textFaint }}>
                                                                {call.createdAt ? new Date(call.createdAt).toLocaleDateString() : ""}
                                                            </span>
                                                        </td>

                                                        <td className="py-3 px-3">
                                                            <span className="font-semibold" style={{ color: call.accountName ? T.text : T.textFaint }}>
                                                                {call.accountName || "Unlinked"}
                                                            </span>
                                                        </td>

                                                        <td className="py-3 px-3">
                                                            <span
                                                                className="px-2 py-0.5 rounded text-[10px] font-bold inline-block max-w-[200px] truncate"
                                                                style={{
                                                                    background: call.riskSeverity === "HIGH" ? "rgba(239,68,68,0.12)" : "rgba(245,158,11,0.12)",
                                                                    color: call.riskSeverity === "HIGH" ? "#f87171" : "#fbbf24",
                                                                }}
                                                            >
                                                                {call.riskTrigger}
                                                            </span>
                                                        </td>

                                                        <td className="py-3 px-3">
                                                            <span className="font-bold text-[10px]" style={{
                                                                color: call.sentiment === "POSITIVE" ? "#34d399" : call.sentiment === "NEGATIVE" ? "#f87171" : "#94a3b8"
                                                            }}>
                                                                {call.sentiment}
                                                            </span>
                                                        </td>

                                                        <td className="py-3 px-3">
                                                            <span className="font-black text-xs" style={{
                                                                color: (call.overallScore ?? 100) < 50 ? "#f87171" : (call.overallScore ?? 100) < 70 ? "#fbbf24" : "#34d399"
                                                            }}>
                                                                {call.overallScore != null ? `${call.overallScore}/100` : "–"}
                                                            </span>
                                                        </td>

                                                        <td className="py-3 px-3">
                                                            {call.dealId ? (
                                                                <div>
                                                                    <p className="font-bold text-xs" style={{ color: T.text }}>
                                                                        {call.dealName}
                                                                    </p>
                                                                    <p className="text-[10px] text-emerald-400 font-semibold">
                                                                        {formatCurrency(call.dealValue)} · {call.dealStage}
                                                                    </p>
                                                                </div>
                                                            ) : (
                                                                <span className="text-[10px]" style={{ color: T.textFaint }}>
                                                                    No deal attached
                                                                </span>
                                                            )}
                                                        </td>

                                                        <td className="py-3 px-3">
                                                            <span className="text-[11px]" style={{ color: T.textMuted }}>
                                                                {call.repName || "–"}
                                                            </span>
                                                        </td>

                                                        <td className="py-3 px-3 text-right">
                                                            <div className="flex items-center justify-end gap-1.5">
                                                                <Link
                                                                    to={`/w/${companySlug}/calls/${call.callId}`}
                                                                    state={{ from: `${location.pathname}${location.search}` }}
                                                                    className="px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors inline-flex items-center gap-1"
                                                                    style={{ background: T.panel, borderColor: T.panelBorder, color: T.text }}
                                                                >
                                                                    Inspect <ArrowRight size={10} />
                                                                </Link>
                                                                {call.dealId && (
                                                                    <Link
                                                                        to={`/w/${companySlug}/revenue-intelligence?highlightDeal=${call.dealId}`}
                                                                        state={{ from: `${location.pathname}${location.search}` }}
                                                                        className="px-2 py-1 rounded-lg text-xs font-bold text-purple-400 hover:underline"
                                                                        title="View Deal in Revenue Intelligence"
                                                                    >
                                                                        Deal
                                                                    </Link>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </Panel>
                        </>
                    )}
                </main>
            </div>

            {/* ── Evidence Slide-Over Drawer / Modal ── */}
            {evidenceModal && (
                <div
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setEvidenceModal(null);
                    }}
                    role="dialog"
                    aria-modal="true"
                    aria-label={evidenceModal.title || "Evidence Inspection Modal"}
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
                >
                    <div
                        className="rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 border max-h-[88vh] overflow-y-auto"
                        style={{ background: T.panel, borderColor: T.panelBorder, color: T.text }}
                    >
                        {/* 1. Modal Header & Scale Badge */}
                        <div className="flex items-start justify-between gap-3 pb-4 border-b" style={{ borderColor: T.panelBorder }}>
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                                    <span
                                        className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider"
                                        style={{
                                            background: evidenceModal.type?.includes("HIGH")
                                                ? "rgba(239,68,68,0.15)"
                                                : evidenceModal.type?.includes("MEDIUM")
                                                ? "rgba(245,158,11,0.15)"
                                                : "rgba(168,85,247,0.15)",
                                            color: evidenceModal.type?.includes("HIGH")
                                                ? "#f87171"
                                                : evidenceModal.type?.includes("MEDIUM")
                                                ? "#fbbf24"
                                                : "#c084fc",
                                            border: `1px solid ${
                                                evidenceModal.type?.includes("HIGH")
                                                    ? "rgba(239,68,68,0.3)"
                                                    : evidenceModal.type?.includes("MEDIUM")
                                                    ? "rgba(245,158,11,0.3)"
                                                    : "rgba(168,85,247,0.3)"
                                            }`,
                                        }}
                                    >
                                        {evidenceModal.type}
                                    </span>

                                    {/* Evidence Scale: X occurrences · Y supporting calls, cleanly hiding missing/null counts */}
                                    {(() => {
                                        const callsCount = (evidenceModal.supportingCalls?.length) || (evidenceModal.callIds?.length) || 0;
                                        const freq = evidenceModal.frequency;
                                        const mentions = evidenceModal.callCount;

                                        if (freq != null && freq > 0) {
                                            return (
                                                <span
                                                    className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                                                    style={{ background: T.panelHover, color: T.textMuted, border: `1px solid ${T.panelBorder}` }}
                                                >
                                                    {freq} occurrence{freq !== 1 ? "s" : ""} · {callsCount} supporting call{callsCount !== 1 ? "s" : ""}
                                                </span>
                                            );
                                        }
                                        if (mentions != null && mentions > 0) {
                                            return (
                                                <span
                                                    className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                                                    style={{ background: T.panelHover, color: T.textMuted, border: `1px solid ${T.panelBorder}` }}
                                                >
                                                    {mentions} conversation{mentions !== 1 ? "s" : ""} · {callsCount} supporting call{callsCount !== 1 ? "s" : ""}
                                                </span>
                                            );
                                        }
                                        if (callsCount > 0) {
                                            return (
                                                <span
                                                    className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                                                    style={{ background: T.panelHover, color: T.textMuted, border: `1px solid ${T.panelBorder}` }}
                                                >
                                                    {callsCount} supporting call{callsCount !== 1 ? "s" : ""}
                                                </span>
                                            );
                                        }
                                        return null;
                                    })()}
                                </div>

                                <h3 className="text-base sm:text-lg font-black tracking-tight" style={{ color: T.text }}>
                                    {evidenceModal.title}
                                </h3>
                            </div>

                            <button
                                onClick={() => setEvidenceModal(null)}
                                aria-label="Close evidence modal"
                                className="w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
                                style={{ background: T.panelHover, color: T.textMuted }}
                            >
                                <X size={16} />
                            </button>
                        </div>

                        {/* 2. Customer Quote Section */}
                        <div className="space-y-2">
                            <div className="flex items-center gap-1.5">
                                <Quote size={13} className="text-purple-400 flex-shrink-0" />
                                <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: T.textFaint }}>
                                    {evidenceModal.quotes && evidenceModal.quotes.filter(Boolean).length > 1
                                        ? "VERIFIED CUSTOMER QUOTES"
                                        : "VERIFIED CUSTOMER QUOTE"}
                                </span>
                            </div>

                            {(!evidenceModal.quotes || evidenceModal.quotes.filter(Boolean).length === 0) ? (
                                <div
                                    className="p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-medium"
                                    style={{ background: T.panelHover, borderColor: T.panelBorder, color: T.textMuted }}
                                >
                                    <Info size={14} className="text-slate-400 flex-shrink-0" />
                                    <span>No verbatim customer quote is available for this evidence.</span>
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    {evidenceModal.quotes.filter(Boolean).map((q, i) => (
                                        <div
                                            key={i}
                                            className="p-3.5 rounded-xl border text-xs leading-relaxed italic"
                                            style={{ background: T.panelHover, borderColor: T.panelBorder, color: T.text }}
                                        >
                                            “{q}”
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* 3. Commercial Pipeline Impact Section */}
                        <div className="space-y-2">
                            <div className="flex items-center gap-1.5">
                                <DollarSign size={13} className="text-amber-400 flex-shrink-0" />
                                <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: T.textFaint }}>
                                    COMMERCIAL PIPELINE IMPACT
                                </span>
                            </div>

                            {(() => {
                                const hasDeals = (evidenceModal.dealsCount > 0) ||
                                    (evidenceModal.linkedDeals && evidenceModal.linkedDeals.length > 0) ||
                                    (evidenceModal.dealNames && evidenceModal.dealNames.length > 0) ||
                                    (evidenceModal.dealValues != null && Number(evidenceModal.dealValues) > 0);

                                if (!hasDeals) {
                                    return (
                                        <div
                                            className="p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-medium"
                                            style={{ background: T.panelHover, borderColor: T.panelBorder, color: T.textMuted }}
                                        >
                                            <Info size={14} className="text-slate-400 flex-shrink-0" />
                                            <span>No verified deal relationship found for this evidence.</span>
                                        </div>
                                    );
                                }

                                const count = evidenceModal.dealsCount || evidenceModal.linkedDeals?.length || evidenceModal.dealNames?.length || 1;
                                const totalValue = evidenceModal.dealValues;

                                return (
                                    <div
                                        className="p-3.5 rounded-xl border space-y-3"
                                        style={{
                                            background: "rgba(245, 158, 11, 0.05)",
                                            borderColor: "rgba(245, 158, 11, 0.22)"
                                        }}
                                    >
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <span className="text-[10px] font-bold uppercase tracking-wider block" style={{ color: T.textFaint }}>
                                                    Active Deals Affected
                                                </span>
                                                <span className="text-sm font-black text-amber-400">
                                                    {count} Active Deal{count !== 1 ? "s" : ""}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-[10px] font-bold uppercase tracking-wider block" style={{ color: T.textFaint }}>
                                                    Combined Pipeline Value
                                                </span>
                                                <span className="text-sm font-black text-amber-400">
                                                    {totalValue != null ? formatCurrency(totalValue) : "Value Unspecified"}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Linked Deals Pills / List */}
                                        {evidenceModal.linkedDeals && evidenceModal.linkedDeals.length > 0 && (
                                            <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: "rgba(245, 158, 11, 0.18)" }}>
                                                <span className="text-[10px] font-bold uppercase tracking-wider block" style={{ color: T.textFaint }}>
                                                    Associated Opportunities
                                                </span>
                                                <div className="flex flex-wrap gap-2">
                                                    {evidenceModal.linkedDeals.map((d, idx) => (
                                                        <div
                                                            key={idx}
                                                            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs"
                                                            style={{ background: T.panel, borderColor: T.panelBorder }}
                                                        >
                                                            <span className="font-bold" style={{ color: T.text }}>
                                                                {d.dealName || `Deal #${d.dealId}`}
                                                            </span>
                                                            {d.dealValue != null && (
                                                                <span className="font-semibold text-emerald-400">
                                                                    {formatCurrency(d.dealValue)}
                                                                </span>
                                                            )}
                                                            {d.dealId && (
                                                                <Link
                                                                    to={`/w/${companySlug}/revenue-intelligence?highlightDeal=${d.dealId}`}
                                                                    state={{ from: `${location.pathname}${location.search}` }}
                                                                    className="text-purple-400 hover:underline font-bold text-[11px] inline-flex items-center gap-0.5"
                                                                    title="View Deal in Revenue Intelligence"
                                                                >
                                                                    View Deal <ExternalLink size={10} />
                                                                </Link>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {/* Fallback to dealNames if linkedDeals not provided */}
                                        {(!evidenceModal.linkedDeals || evidenceModal.linkedDeals.length === 0) && evidenceModal.dealNames && evidenceModal.dealNames.length > 0 && (
                                            <div className="pt-2 border-t text-xs" style={{ borderColor: "rgba(245, 158, 11, 0.18)", color: T.textMuted }}>
                                                <span className="font-bold block mb-1">Associated Opportunities:</span>
                                                <span>{evidenceModal.dealNames.join(", ")}</span>
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}
                        </div>

                        {/* 4. Supporting Calls Section */}
                        {(() => {
                            const richCalls = evidenceModal.supportingCalls || [];
                            const fallbackIds = evidenceModal.callIds || [];
                            const totalCount = richCalls.length > 0 ? richCalls.length : fallbackIds.length;

                            return (
                                <div className="space-y-2 pt-1">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: T.textFaint }}>
                                            SUPPORTING CALLS ({totalCount})
                                        </span>
                                        {totalCount > 6 && (
                                            <span className="text-[10px] font-medium" style={{ color: T.textFaint }}>
                                                Displaying first 6 conversations
                                            </span>
                                        )}
                                    </div>

                                    {totalCount === 0 ? (
                                        <div
                                            className="p-3.5 rounded-xl border text-xs font-medium"
                                            style={{ background: T.panelHover, borderColor: T.panelBorder, color: T.textMuted }}
                                        >
                                            No supporting call records found for this evidence.
                                        </div>
                                    ) : richCalls.length > 0 ? (
                                        <div className="space-y-2">
                                            {richCalls.slice(0, 6).map((call, idx) => {
                                                const formattedDate = call.createdAt
                                                    ? new Date(call.createdAt).toLocaleDateString("en-US", {
                                                        month: "short",
                                                        day: "numeric",
                                                        year: "numeric",
                                                    })
                                                    : null;

                                                return (
                                                    <div
                                                        key={call.callId || idx}
                                                        className="p-3 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                                                        style={{ background: T.panelHover, borderColor: T.panelBorder }}
                                                    >
                                                        <div className="min-w-0 flex-1 space-y-1">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <span className="text-xs font-black" style={{ color: T.text }}>
                                                                    Call #{call.callId}
                                                                </span>
                                                                {call.fileName && (
                                                                    <>
                                                                        <span style={{ color: T.textFaint }}>•</span>
                                                                        <span
                                                                            className="text-xs truncate max-w-[200px] font-medium"
                                                                            style={{ color: T.textMuted }}
                                                                            title={call.fileName}
                                                                        >
                                                                            {call.fileName}
                                                                        </span>
                                                                    </>
                                                                )}
                                                                {formattedDate && (
                                                                    <>
                                                                        <span style={{ color: T.textFaint }}>•</span>
                                                                        <span className="text-[11px] whitespace-nowrap" style={{ color: T.textFaint }}>
                                                                            {formattedDate}
                                                                        </span>
                                                                    </>
                                                                )}
                                                            </div>

                                                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                                                <span className="font-semibold" style={{ color: T.textMuted }}>
                                                                    Account: <span style={{ color: T.text }}>{call.accountName || "Direct / Unassigned"}</span>
                                                                </span>
                                                                {call.repName && (
                                                                    <>
                                                                        <span style={{ color: T.textFaint }}>•</span>
                                                                        <span style={{ color: T.textMuted }}>
                                                                            Rep: <span style={{ color: T.text }}>{call.repName}</span>
                                                                        </span>
                                                                    </>
                                                                )}
                                                                {call.dealName && (
                                                                    <>
                                                                        <span style={{ color: T.textFaint }}>•</span>
                                                                        <span className="text-amber-400 font-semibold">
                                                                            Deal: {call.dealName}
                                                                        </span>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center gap-1.5 flex-shrink-0 self-end sm:self-center">
                                                            <Link
                                                                to={`/w/${companySlug}/calls/${call.callId}`}
                                                                state={{ from: `${location.pathname}${location.search}` }}
                                                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors inline-flex items-center gap-1 hover:border-purple-400"
                                                                style={{ background: T.panel, borderColor: T.panelBorder, color: T.text }}
                                                            >
                                                                Inspect Call <ArrowRight size={10} className="text-purple-400" />
                                                            </Link>
                                                            {call.dealId && (
                                                                <Link
                                                                    to={`/w/${companySlug}/revenue-intelligence?highlightDeal=${call.dealId}`}
                                                                    state={{ from: `${location.pathname}${location.search}` }}
                                                                    className="px-2 py-1.5 rounded-lg text-xs font-bold text-purple-400 hover:underline"
                                                                    title="View Deal in Revenue Intelligence"
                                                                >
                                                                    Deal ↗
                                                                </Link>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        /* Fallback for raw callIds */
                                        <div className="space-y-1.5">
                                            {fallbackIds.slice(0, 6).map((cid) => (
                                                <div
                                                    key={cid}
                                                    className="flex items-center justify-between p-2.5 rounded-lg border text-xs font-semibold"
                                                    style={{ background: T.panelHover, borderColor: T.panelBorder, color: T.text }}
                                                >
                                                    <span>Call #{cid}</span>
                                                    <Link
                                                        to={`/w/${companySlug}/calls/${cid}`}
                                                        state={{ from: `${location.pathname}${location.search}` }}
                                                        className="text-purple-400 hover:underline font-bold inline-flex items-center gap-1"
                                                    >
                                                        Inspect Call <ArrowRight size={10} />
                                                    </Link>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })()}

                        {/* 5. Modal Footer Actions */}
                        <div className="pt-3 border-t flex justify-end" style={{ borderColor: T.panelBorder }}>
                            <button
                                onClick={() => setEvidenceModal(null)}
                                className="px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer"
                                style={{ background: T.panelHover, borderColor: T.panelBorder, color: T.text }}
                            >
                                Close Evidence
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <style>{`@keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }`}</style>
        </div>
    );
}
