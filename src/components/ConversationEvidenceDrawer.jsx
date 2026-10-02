import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import api from "../services/api.js";
import {
    X, Play, Pause, Volume2, VolumeX, Search, Copy, Check,
    Clock, AlertTriangle, CheckCircle2, MessageSquare, ShieldAlert,
    ExternalLink, Plus, Sparkles, Brain, Target, User, FileText,
    TrendingDown, TrendingUp, AlertOctagon, RotateCcw
} from "lucide-react";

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
 * Text highlight component for transcript search
 */
function HighlightedTranscript({ text, query }) {
    if (!query || !query.trim()) {
        return <span className="whitespace-pre-wrap">{text}</span>;
    }
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const parts = text.split(new RegExp(`(${escaped})`, "gi"));
    return (
        <span className="whitespace-pre-wrap">
            {parts.map((part, i) =>
                part.toLowerCase() === query.toLowerCase() ? (
                    <mark
                        key={i}
                        className="rounded px-1 py-0.5 font-bold"
                        style={{ background: "rgba(245, 158, 11, 0.4)", color: "#fef3c7" }}
                    >
                        {part}
                    </mark>
                ) : (
                    part
                )
            )}
        </span>
    );
}

/**
 * Formats transcript text with conversational speaker turns if detected
 */
function FormattedTranscript({ transcript, searchQuery }) {
    if (!transcript || !transcript.trim()) {
        return (
            <div className="py-12 text-center text-slate-500 text-xs italic">
                No transcript text available for this conversation.
            </div>
        );
    }

    // Check if lines follow Speaker: or Agent: or Customer: pattern
    const lines = transcript.split(/\r?\n/).filter(line => line.trim().length > 0);
    const isDialogue = lines.some(l => /^(agent|rep|customer|caller|speaker\s*\d+|user|client)\s*:/i.test(l.trim()));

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
                                    {speaker}:
                                </span>
                                <HighlightedTranscript text={content} query={searchQuery} />
                            </div>
                        );
                    }
                    return (
                        <div key={idx} className="text-slate-300">
                            <HighlightedTranscript text={line} query={searchQuery} />
                        </div>
                    );
                })}
            </div>
        );
    }

    // Default continuous text format
    return (
        <div className="text-xs text-slate-300 leading-relaxed font-mono whitespace-pre-wrap">
            <HighlightedTranscript text={transcript} query={searchQuery} />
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
    onClose,
    onCreateCoachingAction,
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

    // Transcript UI state
    const [searchQuery, setSearchQuery] = useState("");
    const [copied, setCopied] = useState(false);
    const [activeTab, setActiveTab] = useState("transcript"); // "transcript" | "summary" | "timeline"

    // Fetch evidence data
    useEffect(() => {
        if (!callId) return;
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
    }, [callId, dimensionKey, repId]);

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
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                        evidence.evidenceState === "PRECISE"
                                            ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                                            : evidence.evidenceState === "TRANSCRIPT"
                                            ? "bg-slate-800 border-slate-700 text-slate-300"
                                            : "bg-amber-500/15 border-amber-500/30 text-amber-400"
                                    }`}
                                >
                                    {evidence.evidenceState === "PRECISE" && "🎯 Precise Evidence"}
                                    {evidence.evidenceState === "TRANSCRIPT" && "📝 Transcript Evidence"}
                                    {evidence.evidenceState === "METADATA" && "📊 Metadata Only"}
                                </span>
                            )}
                        </div>
                        <h2 className="text-base font-black truncate text-white">
                            {evidence?.fileName || `Call #${callId}`}
                        </h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                            {evidence?.representativeName} · {evidence?.department || "Sales"} · {evidence?.callDate ? new Date(evidence.callDate).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "Recent"}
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
                            {/* Diagnostic KPI Strip */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                <div className="p-3 rounded-xl border bg-slate-900/40 border-slate-800">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                        Overall Score
                                    </span>
                                    <div className="flex items-baseline gap-1.5 mt-1">
                                        <span className="text-lg font-black text-white">
                                            {evidence.overallScore ?? "–"}
                                        </span>
                                        <span className="text-[10px] text-slate-500">/100 QA</span>
                                    </div>
                                </div>

                                <div className="p-3 rounded-xl border bg-slate-900/40 border-slate-800">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block truncate">
                                        {evidence.competencyName || "Competency"}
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
                                        <span className="text-[10px] text-slate-500">
                                            (vs {targetBenchmark} target)
                                        </span>
                                    </div>
                                </div>

                                <div className="p-3 rounded-xl border bg-slate-900/40 border-slate-800">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                        Team Avg
                                    </span>
                                    <div className="flex items-baseline gap-1.5 mt-1">
                                        <span className="text-lg font-black text-slate-300">
                                            {evidence.teamCompetencyAvg ?? "–"}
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
                                </div>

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
                                </div>
                            </div>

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
                                        {(evidence.riskFlags?.length > 0 || evidence.objections?.length > 0) && (
                                            <button
                                                onClick={() => setActiveTab("signals")}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                    activeTab === "signals"
                                                        ? "bg-violet-600 text-white"
                                                        : "text-slate-400 hover:text-white"
                                                }`}
                                            >
                                                Signals & Risks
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
                                                {/* Search in transcript */}
                                                <div className="relative">
                                                    <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                                                    <input
                                                        type="text"
                                                        placeholder="Search transcript conversation…"
                                                        value={searchQuery}
                                                        onChange={(e) => setSearchQuery(e.target.value)}
                                                        className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-8 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-violet-500"
                                                    />
                                                    {searchQuery && (
                                                        <button
                                                            onClick={() => setSearchQuery("")}
                                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white text-xs"
                                                        >
                                                            <X size={12} />
                                                        </button>
                                                    )}
                                                </div>

                                                <div
                                                    className="p-4 rounded-xl border bg-slate-950/80 border-slate-800/80 max-h-96 overflow-y-auto"
                                                    style={{ scrollbarWidth: "thin" }}
                                                >
                                                    <FormattedTranscript
                                                        transcript={evidence.transcript}
                                                        searchQuery={searchQuery}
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
                                                                    <span className="text-emerald-400 text-xs">✓</span>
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
                                                                    <span className="text-amber-400 text-xs">!</span>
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
