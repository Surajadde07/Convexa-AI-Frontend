import React, { useState, useEffect, useRef, useMemo } from "react";
import { Link } from "react-router-dom";
import api from "../services/api.js";
import {
    X, Play, Pause, Volume2, VolumeX, Search, Copy, Check,
    Clock, AlertTriangle, CheckCircle2, MessageSquare, ShieldAlert,
    ExternalLink, Plus, Sparkles, Brain, Target, User, FileText,
    TrendingDown, TrendingUp, AlertOctagon, RotateCcw, BarChart2,
    AlertCircle, Briefcase, Flame, ListChecks, Link2,
    ChevronUp, ChevronDown, CheckSquare
} from "lucide-react";

function formatCurrency(val) {
    if (val == null || isNaN(val)) return null;
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(val);
}

function getScoreColor(score) {
    if (score == null) return "text-slate-400";
    if (score >= 80) return "text-emerald-400";
    if (score >= 70) return "text-blue-400";
    if (score >= 50) return "text-amber-400";
    return "text-rose-400";
}

/**
 * Formats seconds into mm:ss
 */
function formatTime(seconds) {
    if (!seconds || isNaN(seconds) || seconds < 0) return "00:00";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Parses time string (mm:ss or hh:mm:ss) into seconds
 */
function parseTimeSeconds(ts) {
    if (!ts) return 0;
    const parts = String(ts).split(":").map(Number);
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return 0;
}

/**
 * Formats transcript text with conversational speaker turns and indexed search highlights
 */
function FormattedTranscript({ transcript, searchQuery, activeMatchIndex }) {
    if (!transcript || !transcript.trim()) {
        return (
            <div className="py-12 text-center text-slate-500 text-xs italic">
                No transcript text available for this conversation.
            </div>
        );
    }

    const lines = transcript.split(/\r?\n/).filter(line => line.trim().length > 0);
    const isDialogue = lines.some(l => /^(agent|rep|customer|caller|speaker\s*\d+|user|client)\s*:/i.test(l.trim()));

    // Shared counter to index each highlight sequentially across the transcript
    let matchCounter = 0;

    const renderTextWithHighlights = (text) => {
        if (!searchQuery || !searchQuery.trim()) {
            return <span className="whitespace-pre-wrap">{text}</span>;
        }
        const escaped = searchQuery.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const parts = text.split(new RegExp(`(${escaped})`, "gi"));
        return (
            <span className="whitespace-pre-wrap">
                {parts.map((part, i) => {
                    if (part.toLowerCase() === searchQuery.toLowerCase().trim()) {
                        const currentIdx = matchCounter++;
                        const isActive = currentIdx === activeMatchIndex;
                        return (
                            <mark
                                key={i}
                                data-match-idx={currentIdx}
                                className={`rounded px-1 py-0.5 transition-all ${
                                    isActive
                                        ? "bg-amber-400 text-slate-950 font-black ring-2 ring-amber-300 ring-offset-1 ring-offset-slate-900 shadow-md scale-105 inline-block"
                                        : "bg-amber-500/30 text-amber-200 font-semibold"
                                }`}
                            >
                                {part}
                            </mark>
                        );
                    }
                    return part;
                })}
            </span>
        );
    };

    if (isDialogue && lines.length > 1) {
        return (
            <div className="space-y-3 font-mono text-xs leading-relaxed">
                {lines.map((line, idx) => {
                    const match = line.match(/^((?:agent|rep|customer|caller|speaker\s*\d+|user|client)\s*[:\-])\s*(.*)$/i);
                    if (match) {
                        const speaker = match[1].replace(/[:\-]/, "").trim();
                        const content = match[2];
                        const isAgent = /agent|rep/i.test(speaker);
                        return (
                            <div
                                key={idx}
                                className={`p-2.5 rounded-lg border text-xs ${
                                    isAgent
                                        ? "bg-violet-950/20 border-violet-800/30 text-slate-200"
                                        : "bg-slate-900/60 border-slate-800 text-slate-300"
                                }`}
                            >
                                <span
                                    className={`font-black uppercase tracking-wider text-[10px] mr-2 inline-block ${
                                        isAgent ? "text-violet-400" : "text-amber-400"
                                    }`}
                                >
                                    {renderTextWithHighlights(speaker + ":")}
                                </span>
                                {renderTextWithHighlights(content)}
                            </div>
                        );
                    }
                    return (
                        <div key={idx} className="text-slate-300">
                            {renderTextWithHighlights(line)}
                        </div>
                    );
                })}
            </div>
        );
    }

    // Default continuous text format
    return (
        <div className="text-xs text-slate-300 leading-relaxed font-mono whitespace-pre-wrap">
            {renderTextWithHighlights(transcript)}
        </div>
    );
}

/**
 * ConversationEvidenceDrawer
 *
 * In-Context Right-Side Drawer for deep conversation evidence review.
 * Allows managers to inspect audio, transcript, AI signals, and create
 * targeted coaching actions without navigating away from Performance Center.
 */
export default function ConversationEvidenceDrawer({
    callId,
    dimensionKey,
    repId,
    repName,
    companySlug,
    targetBenchmark = 80.0,
    coachingThreshold = 70.0,
    isOpen = true,
    onClose,
    onCreateCoachingAction,
    onLinkDeal,
    T,
}) {
    const [evidence, setEvidence] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Audio playback state
    const audioRef = useRef(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [playbackRate, setPlaybackRate] = useState(1);
    const [isMuted, setIsMuted] = useState(false);

    // Transcript UI & Search Navigation state
    const [searchQuery, setSearchQuery] = useState("");
    const [activeMatchIndex, setActiveMatchIndex] = useState(0);
    const transcriptContainerRef = useRef(null);
    const [copied, setCopied] = useState(false);
    const [activeTab, setActiveTab] = useState("transcript"); // "transcript" | "summary" | "timeline"

    // Calculate total matches for current search query
    const searchMatchCount = useMemo(() => {
        if (!searchQuery || !searchQuery.trim() || !evidence?.transcript) return 0;
        const escaped = searchQuery.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const matches = evidence.transcript.match(new RegExp(escaped, "gi"));
        return matches ? matches.length : 0;
    }, [searchQuery, evidence?.transcript]);

    const handlePrevMatch = () => {
        if (searchMatchCount === 0) return;
        setActiveMatchIndex(prev => (prev - 1 + searchMatchCount) % searchMatchCount);
    };

    const handleNextMatch = () => {
        if (searchMatchCount === 0) return;
        setActiveMatchIndex(prev => (prev + 1) % searchMatchCount);
    };

    const handleSearchKeyDown = (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            if (e.shiftKey) {
                handlePrevMatch();
            } else {
                handleNextMatch();
            }
        }
    };

    // Auto-scroll to active match when activeMatchIndex changes
    useEffect(() => {
        if (searchMatchCount > 0 && transcriptContainerRef.current) {
            const el = transcriptContainerRef.current.querySelector(`[data-match-idx="${activeMatchIndex}"]`);
            if (el) {
                el.scrollIntoView({ behavior: "smooth", block: "center" });
            }
        }
    }, [activeMatchIndex, searchMatchCount]);

    // Fetch evidence data
    const fetchEvidence = () => {
        if (!callId || isOpen === false) {
            setLoading(false);
            return;
        }
        setLoading(true);
        setError(null);

        const params = new URLSearchParams();
        if (dimensionKey) params.append("dimensionKey", dimensionKey);
        if (repId) params.append("repId", repId);

        api.get(`/api/performance-center/evidence/call/${callId}?${params.toString()}`)
            .then(res => {
                setEvidence(res.data);
            })
            .catch(err => {
                const msg = err.response?.data?.message || err.response?.data || "Could not load conversation evidence.";
                setError(typeof msg === "string" ? msg : "Could not load conversation evidence.");
            })
            .finally(() => {
                setLoading(false);
            });
    };

    useEffect(() => {
        fetchEvidence();
    }, [callId, dimensionKey, repId, isOpen]);

    // Handle audio events
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const onTimeUpdate = () => setCurrentTime(audio.currentTime);
        const onLoadedMetadata = () => {
            if (isFinite(audio.duration)) setDuration(audio.duration);
        };
        const onEnded = () => {
            setIsPlaying(false);
            setCurrentTime(0);
        };
        const onPause = () => setIsPlaying(false);
        const onPlay = () => setIsPlaying(true);

        audio.addEventListener("timeupdate", onTimeUpdate);
        audio.addEventListener("loadedmetadata", onLoadedMetadata);
        audio.addEventListener("ended", onEnded);
        audio.addEventListener("pause", onPause);
        audio.addEventListener("play", onPlay);

        return () => {
            audio.removeEventListener("timeupdate", onTimeUpdate);
            audio.removeEventListener("loadedmetadata", onLoadedMetadata);
            audio.removeEventListener("ended", onEnded);
            audio.removeEventListener("pause", onPause);
            audio.removeEventListener("play", onPlay);
        };
    }, [evidence?.cloudinaryUrl]);

    // Close on Escape key
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [onClose]);

    // Lock background page scroll when evidence drawer is mounted/open
    useEffect(() => {
        if (isOpen) {
            const originalOverflow = document.body.style.overflow;
            document.body.style.overflow = "hidden";
            return () => {
                document.body.style.overflow = originalOverflow;
            };
        }
    }, [isOpen]);

    const togglePlay = () => {
        const audio = audioRef.current;
        if (!audio) return;
        if (isPlaying) {
            audio.pause();
        } else {
            audio.play().catch(() => {});
        }
    };

    const handleSeek = (seconds) => {
        const audio = audioRef.current;
        if (!audio) return;
        audio.currentTime = seconds;
        setCurrentTime(seconds);
        if (!isPlaying) {
            audio.play().catch(() => {});
        }
    };

    const handleSpeedCycle = () => {
        const audio = audioRef.current;
        if (!audio) return;
        const rates = [1, 1.25, 1.5, 2];
        const nextRate = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
        audio.playbackRate = nextRate;
        setPlaybackRate(nextRate);
    };

    const handleToggleMute = () => {
        const audio = audioRef.current;
        if (!audio) return;
        audio.muted = !isMuted;
        setIsMuted(!isMuted);
    };

    const handleCopyTranscript = () => {
        if (!evidence?.transcript) return;
        navigator.clipboard.writeText(evidence.transcript);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleInitiateCoaching = () => {
        if (!onCreateCoachingAction || !evidence) return;
        const compName = evidence.competencyName || "Competency";
        onCreateCoachingAction({
            repId: evidence.representativeId || repId,
            repName: evidence.representativeName || repName,
            sourceCallId: evidence.callId,
            dimensionName: compName,
            title: `Coach on ${compName} (${evidence.fileName || `Call #${evidence.callId}`})`,
            notes: `Conversation Evidence: Call #${evidence.callId} scored ${evidence.competencyScore ?? evidence.overallScore ?? 'N/A'} in ${compName} (Overall QA: ${evidence.overallScore ?? 'N/A'}/100).\nEvidence Context: ${evidence.evidenceReason || 'Evaluated below target'}.`,
        });
    };

    if (!callId || isOpen === false) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm transition-opacity"
            onClick={onClose}
        >
            <div
                className="w-full max-w-2xl h-full flex flex-col shadow-2xl relative border-l overflow-hidden animate-in slide-in-from-right duration-200"
                style={{
                    background: T?.panel || "#0b0f19",
                    borderColor: T?.panelBorder || "#1e293b",
                    color: T?.text || "#f8fafc",
                }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* ── HEADER ── */}
                <div
                    className="p-5 border-b flex-shrink-0 flex items-start justify-between gap-3"
                    style={{ borderColor: T?.panelBorder || "#1e293b" }}
                >
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-violet-500/15 border border-violet-500/30 text-violet-300">
                                In-Context Conversation Evidence
                            </span>
                            {evidence?.competencyName && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/15 border border-blue-500/30 text-blue-300">
                                    {evidence.competencyName}
                                </span>
                            )}
                            {evidence?.evidenceState && (
                                <span
                                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold border ${
                                        evidence.evidenceState === "PRECISE"
                                            ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                                            : evidence.evidenceState === "TRANSCRIPT"
                                            ? "bg-slate-800 border-slate-700 text-slate-300"
                                            : "bg-amber-500/15 border-amber-500/30 text-amber-400"
                                    }`}
                                >
                                    {evidence.evidenceState === "PRECISE" && (
                                        <>
                                            <Target size={11} className="text-emerald-400 flex-shrink-0" />
                                            <span>Precise Evidence</span>
                                        </>
                                    )}
                                    {evidence.evidenceState === "TRANSCRIPT" && (
                                        <>
                                            <FileText size={11} className="text-slate-300 flex-shrink-0" />
                                            <span>Transcript Evidence</span>
                                        </>
                                    )}
                                    {evidence.evidenceState === "METADATA" && (
                                        <>
                                            <BarChart2 size={11} className="text-amber-400 flex-shrink-0" />
                                            <span>Metadata Only</span>
                                        </>
                                    )}
                                </span>
                            )}
                        </div>
                        <h2 className="text-base font-black truncate text-white">
                            {evidence?.fileName || `Call #${callId}`}
                        </h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                            {evidence?.representativeName} · {evidence?.department || "Sales"} · Recorded: {evidence?.callDate ? new Date(evidence.callDate).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "Recent"}
                        </p>
                    </div>

                    <button
                        onClick={onClose}
                        className="w-8 h-8 rounded-lg flex items-center justify-center border transition-colors hover:bg-slate-800 cursor-pointer"
                        style={{ borderColor: T?.panelBorder || "#1e293b", color: T?.textMuted || "#94a3b8" }}
                        title="Close evidence drawer (Esc)"
                    >
                        <X size={16} />
                    </button>
                </div>

                {/* ── BODY ── */}
                <div className="flex-1 overflow-y-auto p-5 space-y-5" style={{ scrollbarWidth: "thin" }}>
                    {loading && (
                        <div className="flex flex-col items-center justify-center py-20 gap-3">
                            <div className="w-8 h-8 border-2 border-violet-500/30 border-t-violet-400 rounded-full animate-spin" />
                            <p className="text-xs text-slate-400">Retrieving conversation evidence & audio…</p>
                        </div>
                    )}

                    {error && (
                        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300 flex items-start gap-2.5">
                            <AlertTriangle size={16} className="text-rose-400 flex-shrink-0 mt-0.5" />
                            <div>
                                <p className="font-bold">Evidence Unavailable</p>
                                <p className="mt-0.5 text-slate-300">{error}</p>
                            </div>
                        </div>
                    )}

                    {!loading && !error && evidence && (
                        <>
                            {/* ── 1. EXECUTIVE SUMMARY ── */}
                            {evidence.summary && (
                                <div className="p-4 rounded-xl border bg-slate-900/50 border-slate-800 space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10.5px] font-black uppercase tracking-wider text-violet-400 flex items-center gap-1.5">
                                            <Brain size={13} /> Executive Summary
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-200 leading-relaxed font-sans">
                                        {evidence.summary}
                                    </p>
                                </div>
                            )}

                            {/* ── 2. COMMERCIAL CONTEXT ── */}
                            <div className="p-4 rounded-xl border bg-slate-900/50 border-slate-800 space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10.5px] font-black uppercase tracking-wider text-blue-400 flex items-center gap-1.5">
                                        <Briefcase size={13} /> Commercial Context
                                    </span>
                                    {evidence.dealId ? (
                                        <div className="flex items-center gap-1.5">
                                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-500/10 text-blue-300 border border-blue-500/20 font-mono">
                                                Linked Deal #{evidence.dealId}
                                            </span>
                                            {onLinkDeal && (
                                                <button
                                                    type="button"
                                                    onClick={() => onLinkDeal({
                                                        id: evidence.callId,
                                                        fileName: evidence.fileName,
                                                        dealId: evidence.dealId,
                                                        dealName: evidence.dealName,
                                                        dealValue: evidence.dealValue,
                                                        dealStage: evidence.dealStage,
                                                        accountName: evidence.accountName
                                                    })}
                                                    className="text-[10px] font-semibold text-violet-400 hover:text-violet-300 ml-1 cursor-pointer"
                                                >
                                                    Change
                                                </button>
                                            )}
                                        </div>
                                    ) : onLinkDeal ? (
                                        <button
                                            type="button"
                                            onClick={() => onLinkDeal({
                                                id: evidence.callId,
                                                fileName: evidence.fileName
                                            })}
                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold text-violet-300 bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 transition-all cursor-pointer"
                                        >
                                            <Plus size={10} /> Link Deal
                                        </button>
                                    ) : (
                                        <span className="text-[10px] text-slate-500 italic">No deal linked</span>
                                    )}
                                </div>

                                {evidence.dealId ? (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                                        <div>
                                            <span className="text-[10px] text-slate-400 block font-medium">Account</span>
                                            <span className="font-bold text-slate-100 truncate block mt-0.5" title={evidence.accountName}>
                                                {evidence.accountName?.trim() || "Unassigned account"}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] text-slate-400 block font-medium">Deal</span>
                                            <span className="font-bold text-slate-100 truncate block mt-0.5" title={evidence.dealName}>
                                                {evidence.dealName?.trim() || "Untitled deal"}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] text-slate-400 block font-medium">Stage & Value</span>
                                            <div className="flex items-baseline gap-1 mt-0.5">
                                                <span className="font-bold text-emerald-400">
                                                    {formatCurrency(evidence.dealValue) || "—"}
                                                </span>
                                                {evidence.dealStage && (
                                                    <span className="text-[10.5px] text-slate-400 capitalize">
                                                        · {evidence.dealStage.toLowerCase()}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="py-2.5 px-3 rounded-lg bg-slate-900/60 border border-slate-800/80 flex items-center justify-between text-xs">
                                        <span className="text-slate-400 text-[11px]">No commercial pipeline deal linked to this conversation</span>
                                        <span className="text-[10px] font-mono text-slate-500">Unlinked</span>
                                    </div>
                                )}

                                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800">
                                    {evidence.buyingIntent && evidence.buyingIntent !== "N/A" && (
                                        <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                            evidence.buyingIntent === "High"
                                                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                                : evidence.buyingIntent === "Medium"
                                                ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                                : "bg-slate-800 text-slate-400 border-slate-700"
                                        }`}>
                                            <Flame size={10} /> {evidence.buyingIntent} Intent
                                        </span>
                                    )}
                                    {evidence.callType && (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-800/80 text-slate-300 border border-slate-700">
                                            {evidence.callType}
                                        </span>
                                    )}
                                    {evidence.outcomeStatus && (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-800/80 text-slate-300 border border-slate-700">
                                            Outcome: {evidence.outcomeStatus}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* ── 3. DIAGNOSTIC KPI STRIP (No duplicate synonymous cards) ── */}
                            {(() => {
                                const isSpecificCompetency = evidence.competencyKey &&
                                    evidence.competencyKey !== "overallScore" &&
                                    evidence.competencyName !== "Overall QA";
                                const effectiveBenchmark = (evidence.targetBenchmark != null && !isNaN(evidence.targetBenchmark))
                                    ? Number(evidence.targetBenchmark)
                                    : (targetBenchmark ?? 80.0);

                                return (
                                    <div className="space-y-2.5">
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                            {/* Card 1: Overall QA Score */}
                                            <div className="p-3 rounded-xl border bg-slate-900/40 border-slate-800">
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block truncate">
                                                    Overall QA Score
                                                </span>
                                                <div className="flex items-baseline gap-1.5 mt-1">
                                                    <span
                                                        className={`text-lg font-black ${
                                                            (evidence.overallScore ?? 100) < coachingThreshold
                                                                ? "text-rose-400"
                                                                : (evidence.overallScore ?? 100) < effectiveBenchmark
                                                                ? "text-amber-400"
                                                                : "text-emerald-400"
                                                        }`}
                                                    >
                                                        {evidence.overallScore ?? "–"}
                                                    </span>
                                                    <span className="text-[10px] text-slate-500">/100 QA</span>
                                                </div>
                                                <span className="text-[9.5px] text-slate-500 mt-0.5 block">
                                                    Target: {effectiveBenchmark}
                                                </span>
                                            </div>

                                            {/* Card 2: Scoped Competency (if specific) OR Workspace Benchmark (if general) */}
                                            {isSpecificCompetency ? (
                                                <div className="p-3 rounded-xl border bg-slate-900/40 border-slate-800">
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block truncate">
                                                        {evidence.competencyName}
                                                    </span>
                                                    <div className="flex items-baseline gap-1.5 mt-1">
                                                        <span
                                                            className={`text-lg font-black ${
                                                                (evidence.competencyScore ?? 100) < coachingThreshold
                                                                    ? "text-rose-400"
                                                                    : (evidence.competencyScore ?? 100) < targetBenchmark
                                                                    ? "text-amber-400"
                                                                    : "text-emerald-400"
                                                            }`}
                                                        >
                                                            {evidence.competencyScore ?? "–"}
                                                        </span>
                                                        <span className="text-[10px] text-slate-500">/100</span>
                                                    </div>
                                                    <span className="text-[9.5px] text-slate-500 mt-0.5 block">
                                                        Focus Diagnostic
                                                    </span>
                                                </div>
                                            ) : (
                                                <div className="p-3 rounded-xl border bg-slate-900/40 border-slate-800">
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block truncate">
                                                        Workspace Avg
                                                    </span>
                                                    <div className="flex items-baseline gap-1.5 mt-1">
                                                        <span className="text-lg font-black text-slate-300">
                                                            {evidence.teamCompetencyAvg != null ? evidence.teamCompetencyAvg : "–"}
                                                        </span>
                                                        {evidence.deltaVsTeamAvg != null && (
                                                            <span
                                                                className={`text-[10px] font-bold ${
                                                                    evidence.deltaVsTeamAvg >= 0 ? "text-emerald-400" : "text-rose-400"
                                                                }`}
                                                            >
                                                                {evidence.deltaVsTeamAvg >= 0 ? `+${evidence.deltaVsTeamAvg}` : evidence.deltaVsTeamAvg}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span className="text-[9.5px] text-slate-500 mt-0.5 block truncate">
                                                        {evidence.teamCompetencyAvg != null ? "Observed baseline" : "Uncalibrated"}
                                                    </span>
                                                </div>
                                            )}

                                            {/* Card 3: Workspace Avg (if specific competency) OR Sentiment */}
                                            {isSpecificCompetency ? (
                                                <div className="p-3 rounded-xl border bg-slate-900/40 border-slate-800">
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block truncate">
                                                        Workspace Avg
                                                    </span>
                                                    <div className="flex items-baseline gap-1.5 mt-1">
                                                        <span className="text-lg font-black text-slate-300">
                                                            {evidence.teamCompetencyAvg != null ? evidence.teamCompetencyAvg : "–"}
                                                        </span>
                                                        {evidence.deltaVsTeamAvg != null && (
                                                            <span
                                                                className={`text-[10px] font-bold ${
                                                                    evidence.deltaVsTeamAvg >= 0 ? "text-emerald-400" : "text-rose-400"
                                                                }`}
                                                            >
                                                                {evidence.deltaVsTeamAvg >= 0 ? `+${evidence.deltaVsTeamAvg}` : evidence.deltaVsTeamAvg}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span className="text-[9.5px] text-slate-500 mt-0.5 block truncate">
                                                        {evidence.teamCompetencyAvg != null ? "Observed baseline" : "Uncalibrated"}
                                                    </span>
                                                </div>
                                            ) : (
                                                <div className="p-3 rounded-xl border bg-slate-900/40 border-slate-800">
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                                        Sentiment
                                                    </span>
                                                    <div className="mt-1">
                                                        <span
                                                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                                                                evidence.sentiment === "POSITIVE"
                                                                    ? "bg-emerald-500/15 text-emerald-400"
                                                                    : evidence.sentiment === "NEGATIVE"
                                                                    ? "bg-rose-500/15 text-rose-400"
                                                                    : "bg-amber-500/15 text-amber-400"
                                                            }`}
                                                        >
                                                            {evidence.sentiment || "NEUTRAL"}
                                                        </span>
                                                    </div>
                                                    <span className="text-[9.5px] text-slate-500 mt-1 block">
                                                        Tone Analysis
                                                    </span>
                                                </div>
                                            )}

                                            {/* Card 4: Sentiment (if specific competency) OR Commercial Intent / Signal */}
                                            {isSpecificCompetency ? (
                                                <div className="p-3 rounded-xl border bg-slate-900/40 border-slate-800">
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                                        Sentiment
                                                    </span>
                                                    <div className="mt-1">
                                                        <span
                                                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                                                                evidence.sentiment === "POSITIVE"
                                                                    ? "bg-emerald-500/15 text-emerald-400"
                                                                    : evidence.sentiment === "NEGATIVE"
                                                                    ? "bg-rose-500/15 text-rose-400"
                                                                    : "bg-amber-500/15 text-amber-400"
                                                            }`}
                                                        >
                                                            {evidence.sentiment || "NEUTRAL"}
                                                        </span>
                                                    </div>
                                                    <span className="text-[9.5px] text-slate-500 mt-1 block">
                                                        Tone Analysis
                                                    </span>
                                                </div>
                                            ) : (
                                                <div className="p-3 rounded-xl border bg-slate-900/40 border-slate-800">
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                                        Intent & Type
                                                    </span>
                                                    <div className="flex items-baseline gap-1.5 mt-1">
                                                        <span className="text-sm font-bold text-slate-200 truncate">
                                                            {evidence.buyingIntent && evidence.buyingIntent !== "N/A"
                                                                ? `${evidence.buyingIntent} Intent`
                                                                : (evidence.callType || "General Call")}
                                                        </span>
                                                    </div>
                                                    <span className="text-[9.5px] text-slate-500 mt-0.5 block truncate">
                                                        {evidence.outcomeStatus ? `Outcome: ${evidence.outcomeStatus}` : "Commercial Signal"}
                                                    </span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Sourced Competency Breakdown Strip (when genuine scores exist) */}
                                        {(evidence.communication != null || evidence.problemResolution != null || evidence.professionalism != null || evidence.customerSatisfaction != null) && (
                                            <div className="space-y-2">
                                                <div className="p-2.5 rounded-xl border bg-slate-900/30 border-slate-800/80">
                                                    <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-800/60">
                                                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                                            Competency Diagnostic Breakdown
                                                        </span>
                                                        <span className="text-[9.5px] text-slate-500">
                                                            QA Target: {effectiveBenchmark}
                                                        </span>
                                                    </div>
                                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                                        <div className="flex items-center justify-between px-2 py-1 rounded bg-slate-900/50 border border-slate-800/60">
                                                            <span className="text-[10px] text-slate-400">Communication</span>
                                                            <span className={`font-mono font-bold text-xs ${getScoreColor(evidence.communication)}`}>
                                                                {evidence.communication ?? "—"}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center justify-between px-2 py-1 rounded bg-slate-900/50 border border-slate-800/60">
                                                            <span className="text-[10px] text-slate-400">Problem Res.</span>
                                                            <span className={`font-mono font-bold text-xs ${getScoreColor(evidence.problemResolution)}`}>
                                                                {evidence.problemResolution ?? "—"}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center justify-between px-2 py-1 rounded bg-slate-900/50 border border-slate-800/60">
                                                            <span className="text-[10px] text-slate-400">Professionalism</span>
                                                            <span className={`font-mono font-bold text-xs ${getScoreColor(evidence.professionalism)}`}>
                                                                {evidence.professionalism ?? "—"}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center justify-between px-2 py-1 rounded bg-slate-900/50 border border-slate-800/60">
                                                            <span className="text-[10px] text-slate-400">Satisfaction</span>
                                                            <span className={`font-mono font-bold text-xs ${getScoreColor(evidence.customerSatisfaction)}`}>
                                                                {evidence.customerSatisfaction ?? "—"}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Lowest Competency Diagnostic Alert */}
                                                {(() => {
                                                    const scored = [
                                                        { key: "problemResolution", label: "Problem Resolution", score: evidence.problemResolution },
                                                        { key: "communication", label: "Communication", score: evidence.communication },
                                                        { key: "professionalism", label: "Professionalism", score: evidence.professionalism },
                                                        { key: "customerSatisfaction", label: "Customer Satisfaction", score: evidence.customerSatisfaction }
                                                    ].filter(c => c.score != null);

                                                    if (scored.length === 0) return null;
                                                    const lowest = [...scored].sort((a, b) => a.score - b.score)[0];
                                                    const isBelowBenchmark = lowest.score < effectiveBenchmark;
                                                    const ptsBelow = (effectiveBenchmark - lowest.score).toFixed(0);

                                                    return (
                                                        <div className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                                                            isBelowBenchmark
                                                                ? "bg-rose-500/10 border-rose-500/25 text-rose-200"
                                                                : "bg-emerald-500/10 border-emerald-500/25 text-emerald-200"
                                                        }`}>
                                                            <div className="flex items-center gap-2 min-w-0 flex-1">
                                                                {isBelowBenchmark ? (
                                                                    <TrendingDown size={14} className="text-rose-400 flex-shrink-0" />
                                                                ) : (
                                                                    <TrendingUp size={14} className="text-emerald-400 flex-shrink-0" />
                                                                )}
                                                                <span className="truncate text-[11.5px]">
                                                                    {isBelowBenchmark ? (
                                                                        <>
                                                                            <strong className="text-rose-300">Coaching Priority: </strong>
                                                                            {lowest.label} scored {lowest.score}/100 ({ptsBelow} pts below overall QA target of {effectiveBenchmark})
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <strong className="text-emerald-300">Target Achieved: </strong>
                                                                            All competencies meet or exceed the {effectiveBenchmark} overall QA target
                                                                        </>
                                                                    )}
                                                                </span>
                                                            </div>

                                                            {isBelowBenchmark && onCreateCoachingAction && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        onCreateCoachingAction({
                                                                            repId: evidence.representativeId || repId,
                                                                            repName: evidence.representativeName || repName,
                                                                            sourceCallId: evidence.callId,
                                                                            dimensionName: lowest.label,
                                                                            title: `Coach on ${lowest.label} (${evidence.fileName || `Call #${evidence.callId}`})`,
                                                                            notes: `Diagnostic trigger: ${lowest.label} scored ${lowest.score}/100, which is ${ptsBelow} points below the workspace overall QA target (${effectiveBenchmark}/100).\nSource Call: #${evidence.callId}.`,
                                                                        });
                                                                    }}
                                                                    className="px-2 py-0.5 rounded text-[10.5px] font-bold bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 flex-shrink-0 transition-colors cursor-pointer"
                                                                >
                                                                    Coach {lowest.label}
                                                                </button>
                                                            )}
                                                        </div>
                                                    );
                                                })()}
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}

                            {/* Evidence Reason Note */}
                            {evidence.evidenceReason && (
                                <div className="px-3.5 py-2 rounded-lg bg-slate-900/60 border border-slate-800/80 flex items-center justify-between text-xs">
                                    <span className="text-slate-400 text-[11px]">
                                        Evidence Trigger: <span className="text-slate-200 font-semibold">{evidence.evidenceReason}</span>
                                    </span>
                                    {evidence.evidenceTimestamp && (
                                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                            Moment: {evidence.evidenceTimestamp}
                                        </span>
                                    )}
                                </div>
                            )}

                            {/* ── ATTACHED MANAGER COACHING ACTIONS ── */}
                            <div className="p-4 rounded-xl border bg-slate-900/50 border-slate-800 space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10.5px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                                        <CheckSquare size={13} /> Manager Coaching Actions
                                        {evidence.coachingActions && evidence.coachingActions.length > 0 && (
                                            <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-emerald-500/20 text-emerald-300 font-mono">
                                                {evidence.coachingActions.length}
                                            </span>
                                        )}
                                    </span>
                                    {onCreateCoachingAction && (
                                        <button
                                            type="button"
                                            onClick={handleInitiateCoaching}
                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 transition-all cursor-pointer"
                                        >
                                            <Plus size={10} /> Add Action
                                        </button>
                                    )}
                                </div>

                                {evidence.coachingActions && evidence.coachingActions.length > 0 ? (
                                    <div className="space-y-2">
                                        {evidence.coachingActions.map((act) => (
                                            <div
                                                key={act.id}
                                                className="p-2.5 rounded-lg border border-slate-800 bg-slate-950/60 flex items-start justify-between gap-2.5 text-xs"
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="font-bold text-white truncate max-w-sm">
                                                            {act.title}
                                                        </span>
                                                        <span className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                                                            act.status === "COMPLETED"
                                                                ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                                                                : act.status === "IN_PROGRESS"
                                                                ? "bg-blue-500/15 border-blue-500/30 text-blue-300"
                                                                : "bg-amber-500/15 border-amber-500/30 text-amber-300"
                                                        }`}>
                                                            {act.status === "IN_PROGRESS" ? "In Progress" : act.status}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-3 text-[10.5px] text-slate-400 mt-1 flex-wrap">
                                                        {act.sourceCompetency && (
                                                            <span className="text-violet-400 font-medium">
                                                                Focus: {act.sourceCompetency}
                                                            </span>
                                                        )}
                                                        {act.assignedToName && (
                                                            <span>Assignee: {act.assignedToName}</span>
                                                        )}
                                                        {act.dueDate && (
                                                            <span>Due: {act.dueDate}</span>
                                                        )}
                                                    </div>
                                                    {act.notes && (
                                                        <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                                                            {act.notes}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="py-2.5 px-3 rounded-lg bg-slate-900/60 border border-slate-800/80 flex items-center justify-between text-xs">
                                        <span className="text-slate-400 text-[11px]">No manager coaching actions attached to this conversation</span>
                                        <span className="text-[10px] font-mono text-slate-500">None</span>
                                    </div>
                                )}
                            </div>

                            {/* ── AUDIO PLAYER SECTION ── */}
                            <div className="p-4 rounded-xl border bg-slate-950/60 border-slate-800/80 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                        <Clock size={11} className="text-blue-400" />
                                        Conversation Audio Playback
                                    </span>
                                    {evidence.audioAvailable && (
                                        <span className="text-[10px] font-mono text-slate-500">
                                            {formatTime(currentTime)} / {formatTime(duration)}
                                        </span>
                                    )}
                                </div>

                                {evidence.audioAvailable && evidence.cloudinaryUrl ? (
                                    <>
                                        <audio ref={audioRef} src={evidence.cloudinaryUrl} preload="metadata" />

                                        {/* Progress scrub bar */}
                                        <div className="relative flex items-center group">
                                            <input
                                                type="range"
                                                min="0"
                                                max={duration || 100}
                                                value={currentTime}
                                                onChange={(e) => handleSeek(Number(e.target.value))}
                                                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-violet-500 focus:outline-none"
                                            />
                                        </div>

                                        {/* Player Controls */}
                                        <div className="flex items-center justify-between pt-1">
                                            <div className="flex items-center gap-2">
                                                <button
                                                    onClick={togglePlay}
                                                    className="w-8 h-8 rounded-full flex items-center justify-center bg-violet-600 hover:bg-violet-500 text-white transition-all shadow-md cursor-pointer"
                                                    title={isPlaying ? "Pause" : "Play"}
                                                >
                                                    {isPlaying ? <Pause size={14} /> : <Play size={14} className="ml-0.5" />}
                                                </button>

                                                <button
                                                    onClick={() => handleSeek(Math.max(0, currentTime - 10))}
                                                    className="p-1.5 rounded text-slate-400 hover:text-white text-xs cursor-pointer"
                                                    title="Rewind 10s"
                                                >
                                                    -10s
                                                </button>

                                                <button
                                                    onClick={() => handleSeek(Math.min(duration, currentTime + 10))}
                                                    className="p-1.5 rounded text-slate-400 hover:text-white text-xs cursor-pointer"
                                                    title="Forward 10s"
                                                >
                                                    +10s
                                                </button>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <button
                                                    onClick={handleSpeedCycle}
                                                    className="px-2 py-1 rounded text-[11px] font-mono font-bold bg-slate-900 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                                                    title="Playback speed"
                                                >
                                                    {playbackRate}x
                                                </button>

                                                <button
                                                    onClick={handleToggleMute}
                                                    className="p-1.5 rounded text-slate-400 hover:text-white cursor-pointer"
                                                    title={isMuted ? "Unmute" : "Mute"}
                                                >
                                                    {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                                                </button>
                                            </div>
                                        </div>

                                        {/* Clickable Timeline Phases */}
                                        {evidence.timeline && evidence.timeline.length > 0 && (
                                            <div className="pt-2 border-t border-slate-800/80">
                                                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                                                    Phases (Click to seek audio):
                                                </span>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {evidence.timeline.map((phase, pIdx) => {
                                                        const pSec = parseTimeSeconds(phase.time);
                                                        const isCurrent = currentTime >= pSec && (pIdx === evidence.timeline.length - 1 || currentTime < parseTimeSeconds(evidence.timeline[pIdx + 1]?.time));
                                                        return (
                                                            <button
                                                                key={pIdx}
                                                                onClick={() => handleSeek(pSec)}
                                                                className={`px-2 py-1 rounded text-[10px] font-medium border flex items-center gap-1 transition-all cursor-pointer ${
                                                                    isCurrent
                                                                        ? "bg-violet-500/20 border-violet-500/40 text-violet-300 font-bold"
                                                                        : "bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                                                                }`}
                                                            >
                                                                <span className="font-mono text-[9px] opacity-70">{phase.time}</span>
                                                                <span>{phase.title}</span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <div className="py-4 text-center text-xs text-slate-500 italic bg-slate-900/40 rounded-lg border border-slate-800/60">
                                        Audio playback unavailable for this recording.
                                    </div>
                                )}
                            </div>

                            {/* ── TABS: TRANSCRIPT / SUMMARY / AI SIGNALS ── */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: T?.panelBorder || "#1e293b" }}>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => setActiveTab("transcript")}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                activeTab === "transcript"
                                                    ? "bg-violet-600 text-white"
                                                    : "text-slate-400 hover:text-white"
                                            }`}
                                        >
                                            Conversation Transcript
                                        </button>
                                        <button
                                            onClick={() => setActiveTab("summary")}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                activeTab === "summary"
                                                    ? "bg-violet-600 text-white"
                                                    : "text-slate-400 hover:text-white"
                                            }`}
                                        >
                                            AI Executive Summary
                                        </button>
                                        {(evidence.riskFlags?.length > 0 || evidence.objections?.length > 0 || evidence.actionItems?.length > 0) && (
                                            <button
                                                onClick={() => setActiveTab("signals")}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                    activeTab === "signals"
                                                        ? "bg-violet-600 text-white"
                                                        : "text-slate-400 hover:text-white"
                                                }`}
                                            >
                                                Signals & Actions
                                            </button>
                                        )}
                                    </div>

                                    {activeTab === "transcript" && evidence.transcript && (
                                        <button
                                            onClick={handleCopyTranscript}
                                            className="px-2.5 py-1 rounded text-xs text-slate-400 hover:text-white border border-slate-800 hover:bg-slate-800 flex items-center gap-1 cursor-pointer transition-colors"
                                            title="Copy full transcript"
                                        >
                                            {copied ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                                            <span className="text-[10px]">{copied ? "Copied" : "Copy"}</span>
                                        </button>
                                    )}
                                </div>

                                {/* Transcript Content */}
                                {activeTab === "transcript" && (
                                    <div className="space-y-3">
                                        {evidence.transcriptAvailable ? (
                                            <>
                                                {/* Search in transcript with counter & navigation */}
                                                <div className="flex items-center gap-1.5">
                                                    <div className="relative flex-1">
                                                        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                                                        <input
                                                            type="text"
                                                            placeholder="Search transcript conversation…"
                                                            value={searchQuery}
                                                            onChange={(e) => {
                                                                setSearchQuery(e.target.value);
                                                                setActiveMatchIndex(0);
                                                            }}
                                                            onKeyDown={handleSearchKeyDown}
                                                            className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-8 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-violet-500 transition-colors"
                                                        />
                                                        {searchQuery && (
                                                            <button
                                                                type="button"
                                                                onClick={() => { setSearchQuery(""); setActiveMatchIndex(0); }}
                                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white text-xs cursor-pointer"
                                                                title="Clear search"
                                                                aria-label="Clear search"
                                                            >
                                                                <X size={12} />
                                                            </button>
                                                        )}
                                                    </div>

                                                    {searchQuery.trim() && (
                                                        <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs flex-shrink-0">
                                                            <span className="text-[11px] font-mono text-slate-400">
                                                                {searchMatchCount === 0
                                                                    ? "No matches"
                                                                    : `${activeMatchIndex + 1}/${searchMatchCount}`}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                disabled={searchMatchCount <= 1}
                                                                onClick={handlePrevMatch}
                                                                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                                                title="Previous match (Shift+Enter)"
                                                                aria-label="Previous search match"
                                                            >
                                                                <ChevronUp size={12} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={searchMatchCount <= 1}
                                                                onClick={handleNextMatch}
                                                                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                                                title="Next match (Enter)"
                                                                aria-label="Next search match"
                                                            >
                                                                <ChevronDown size={12} />
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>

                                                <div
                                                    ref={transcriptContainerRef}
                                                    className="p-4 rounded-xl border bg-slate-950/80 border-slate-800/80 max-h-96 overflow-y-auto scroll-smooth"
                                                    style={{ scrollbarWidth: "thin" }}
                                                >
                                                    <FormattedTranscript
                                                        transcript={evidence.transcript}
                                                        searchQuery={searchQuery}
                                                        activeMatchIndex={activeMatchIndex}
                                                    />
                                                </div>
                                            </>
                                        ) : (
                                            <div className="py-12 text-center text-xs text-slate-500 italic bg-slate-900/30 rounded-xl border border-slate-800/60 p-6 space-y-2">
                                                <FileText size={24} className="mx-auto text-slate-600 mb-2" />
                                                <p className="font-semibold text-slate-400">Transcript Unavailable</p>
                                                <p className="text-[11px] text-slate-500">
                                                    This conversation was ingested without an automated transcript.
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Summary Content */}
                                {activeTab === "summary" && (
                                    <div className="p-4 rounded-xl border bg-slate-950/60 border-slate-800/80 space-y-4">
                                        <div>
                                            <span className="text-[10px] font-black uppercase tracking-wider text-violet-400 flex items-center gap-1.5 mb-2">
                                                <Brain size={12} /> Call Summary
                                            </span>
                                            <p className="text-xs text-slate-200 leading-relaxed">
                                                {evidence.summary || "No executive summary available for this call."}
                                            </p>
                                        </div>

                                        {(evidence.strengths?.length > 0 || evidence.improvements?.length > 0) && (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-800">
                                                {evidence.strengths?.length > 0 && (
                                                    <div className="space-y-1.5">
                                                        <span className="text-[10px] font-bold uppercase text-emerald-400 block">
                                                            Observed Strengths
                                                        </span>
                                                        <ul className="space-y-1 text-xs text-slate-300">
                                                            {evidence.strengths.map((str, sIdx) => (
                                                                <li key={sIdx} className="flex items-start gap-1.5">
                                                                    <Check size={12} className="text-emerald-400 flex-shrink-0 mt-0.5" />
                                                                    <span>{str}</span>
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    </div>
                                                )}
                                                {evidence.improvements?.length > 0 && (
                                                    <div className="space-y-1.5">
                                                        <span className="text-[10px] font-bold uppercase text-amber-400 block">
                                                            Growth Opportunities
                                                        </span>
                                                        <ul className="space-y-1 text-xs text-slate-300">
                                                            {evidence.improvements.map((imp, iIdx) => (
                                                                <li key={iIdx} className="flex items-start gap-1.5">
                                                                    <AlertCircle size={12} className="text-amber-400 flex-shrink-0 mt-0.5" />
                                                                    <span>{imp}</span>
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Signals Content */}
                                {activeTab === "signals" && (
                                    <div className="p-4 rounded-xl border bg-slate-950/60 border-slate-800/80 space-y-4 text-xs">
                                        {evidence.riskFlags && evidence.riskFlags.length > 0 && (
                                            <div>
                                                <span className="text-[10px] font-black uppercase tracking-wider text-rose-400 flex items-center gap-1.5 mb-2">
                                                    <ShieldAlert size={12} /> Detected Risk Flags
                                                </span>
                                                <div className="space-y-1.5">
                                                    {evidence.riskFlags.map((risk, rIdx) => (
                                                        <div key={rIdx} className="p-2.5 rounded-lg border border-rose-500/20 bg-rose-500/5 text-rose-300 text-xs">
                                                            <span className="font-bold uppercase text-[9px] block text-rose-400">
                                                                {risk.severity || "Risk"} Flag:
                                                            </span>
                                                            {risk.message}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {evidence.objections && evidence.objections.length > 0 && (
                                            <div>
                                                <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5 mb-2">
                                                    <MessageSquare size={12} /> Customer Objections
                                                </span>
                                                <div className="space-y-1.5">
                                                    {evidence.objections.map((obj, oIdx) => (
                                                        <div key={oIdx} className="p-2 rounded-lg border border-slate-800 bg-slate-900/60 flex items-center justify-between text-xs">
                                                            <span className="text-slate-200">{typeof obj === "string" ? obj : obj.objection}</span>
                                                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${obj.resolved ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400"}`}>
                                                                {obj.resolved ? "Resolved" : "Unresolved"}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {evidence.actionItems && evidence.actionItems.length > 0 && (
                                            <div>
                                                <span className="text-[10px] font-black uppercase tracking-wider text-blue-400 flex items-center gap-1.5 mb-2">
                                                    <ListChecks size={12} /> Committed Action Items
                                                </span>
                                                <div className="space-y-1.5">
                                                    {evidence.actionItems.map((item, aIdx) => (
                                                        <div key={aIdx} className="p-2 rounded-lg border border-slate-800 bg-slate-900/60 flex items-center justify-between text-xs">
                                                            <span className="text-slate-200">{typeof item === "string" ? item : item.title || item.task}</span>
                                                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${item.completed ? "bg-emerald-500/20 text-emerald-400" : "bg-amber-500/20 text-amber-400"}`}>
                                                                {item.completed ? "Completed" : "Pending"}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Deep link fallback */}
                            <div className="pt-2 flex justify-between items-center text-xs text-slate-500">
                                <span>Source: Call #{callId}</span>
                                <Link
                                    to={`/w/${companySlug}/calls/${callId}`}
                                    className="text-violet-400 hover:text-violet-300 font-semibold inline-flex items-center gap-1 text-xs"
                                >
                                    Open Full Call Command Center <ExternalLink size={11} />
                                </Link>
                            </div>
                        </>
                    )}
                </div>

                {/* ── FOOTER ACTIONS ── */}
                <div
                    className="p-4 border-t flex-shrink-0 flex items-center justify-between gap-3 bg-slate-950/80"
                    style={{ borderColor: T?.panelBorder || "#1e293b" }}
                >
                    <button
                        onClick={onClose}
                        className="px-4 py-2 rounded-lg text-xs font-bold border transition-colors hover:bg-slate-800 text-slate-300 cursor-pointer"
                        style={{ borderColor: T?.panelBorder || "#1e293b" }}
                    >
                        Close Evidence
                    </button>

                    <button
                        onClick={handleInitiateCoaching}
                        disabled={!evidence}
                        className="px-4 py-2 rounded-lg text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 shadow-lg shadow-emerald-900/20 transition-all cursor-pointer disabled:opacity-50"
                    >
                        <Plus size={13} strokeWidth={3} /> Create Coaching Action
                    </button>
                </div>
            </div>
        </div>
    );
}
