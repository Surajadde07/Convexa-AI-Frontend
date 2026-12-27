import React, { useState, useEffect, useMemo } from "react";
import api from "../services/api.js";
import { X, Search, Link2, DollarSign, Building2, Check, AlertCircle, Loader2, Plus } from "lucide-react";

/**
 * LinkDealModal
 *
 * Operational modal allowing users to:
 * 1. Search and associate an existing workspace commercial deal with a conversation record.
 * 2. Create and attach a new named commercial deal directly from the library or drawer.
 */
export default function LinkDealModal({
    call,
    onClose,
    onSuccess,
    T
}) {
    const [mode, setMode] = useState("existing"); // "existing" | "create"
    const [deals, setDeals] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedDealId, setSelectedDealId] = useState(call?.deal?.id || null);
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");

    // Create deal form fields
    const [dealName, setDealName] = useState("");
    const [accountName, setAccountName] = useState("");
    const [dealValue, setDealValue] = useState("");
    const [dealStage, setDealStage] = useState("DISCOVERY");

    // Fetch existing company deals on mount
    useEffect(() => {
        let mounted = true;
        async function fetchDeals() {
            setLoading(true);
            try {
                const res = await api.get("/api/company/deals");
                if (mounted && Array.isArray(res.data)) {
                    setDeals(res.data);
                }
            } catch (err) {
                console.error("Failed to fetch company deals:", err);
                if (mounted) {
                    setErrorMsg("Unable to retrieve deals for this workspace.");
                }
            } finally {
                if (mounted) setLoading(false);
            }
        }
        fetchDeals();
        return () => { mounted = false; };
    }, []);

    // Close on Escape key
    useEffect(() => {
        function handleKeyDown(e) {
            if (e.key === "Escape") onClose();
        }
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [onClose]);

    // Filtered deals based on search
    const filteredDeals = useMemo(() => {
        if (!searchQuery.trim()) return deals;
        const q = searchQuery.toLowerCase().trim();
        return deals.filter(d => 
            (d.dealName && d.dealName.toLowerCase().includes(q)) ||
            (d.accountName && d.accountName.toLowerCase().includes(q)) ||
            (d.dealStage && d.dealStage.toLowerCase().includes(q))
        );
    }, [deals, searchQuery]);

    const handleLinkExisting = async (e) => {
        e.preventDefault();
        if (!selectedDealId) {
            setErrorMsg("Please select a deal to link.");
            return;
        }
        if (!call?.id) {
            setErrorMsg("Missing call identifier.");
            return;
        }

        setSubmitting(true);
        setErrorMsg("");

        try {
            const res = await api.patch(`/api/calls/${call.id}/link-deal/${selectedDealId}`);
            if (onSuccess) {
                onSuccess(res.data);
            }
            onClose();
        } catch (err) {
            console.error("Failed to link deal:", err);
            const msg = err.response?.data?.message || err.response?.data || err.message || "Failed to link deal to conversation.";
            setErrorMsg(typeof msg === "string" ? msg : "Failed to link deal to conversation.");
            setSubmitting(false);
        }
    };

    const handleCreateAndLink = async (e) => {
        e.preventDefault();
        const trimmedName = dealName.trim();
        if (!trimmedName) {
            setErrorMsg("Deal name is required and cannot be blank.");
            return;
        }
        if (!call?.id) {
            setErrorMsg("Missing call identifier.");
            return;
        }

        const numVal = dealValue ? Number(dealValue) : 0;
        if (isNaN(numVal) || numVal < 0) {
            setErrorMsg("Deal value must be a valid non-negative number.");
            return;
        }

        setSubmitting(true);
        setErrorMsg("");

        try {
            const res = await api.post(`/api/calls/${call.id}/deal`, {
                dealName: trimmedName,
                accountName: accountName.trim() || null,
                dealValue: numVal,
                dealStage: dealStage,
                dealStatus: "OPEN"
            });
            if (onSuccess) {
                onSuccess(res.data);
            }
            onClose();
        } catch (err) {
            console.error("Failed to create deal:", err);
            const msg = err.response?.data?.message || err.response?.data || err.message || "Failed to create deal.";
            setErrorMsg(typeof msg === "string" ? msg : "Failed to create deal.");
            setSubmitting(false);
        }
    };

    const formatCurrency = (val) => {
        if (val === null || val === undefined) return "$0";
        return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(val);
    };

    const getStageBadgeColor = (stage) => {
        switch (stage) {
            case "DISCOVERY": return "bg-blue-500/15 border-blue-500/30 text-blue-300";
            case "DEMO": return "bg-cyan-500/15 border-cyan-500/30 text-cyan-300";
            case "PROPOSAL": return "bg-purple-500/15 border-purple-500/30 text-purple-300";
            case "NEGOTIATION": return "bg-amber-500/15 border-amber-500/30 text-amber-300";
            case "CLOSED": return "bg-emerald-500/15 border-emerald-500/30 text-emerald-300";
            default: return "bg-slate-700/30 border-slate-600 text-slate-300";
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
            onClick={onClose}
        >
            <div
                className="rounded-2xl border max-w-lg w-full p-5 space-y-4 shadow-2xl relative max-h-[85vh] flex flex-col"
                style={{
                    background: T?.panel || "#0b0f19",
                    borderColor: T?.panelBorder || "#1e293b",
                    color: T?.text || "#f8fafc"
                }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-3 border-b pb-3 flex-shrink-0" style={{ borderColor: T?.panelBorder || "#1e293b" }}>
                    <div>
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-violet-400">
                            <Link2 size={12} />
                            <span>Commercial Deal Linkage</span>
                        </div>
                        <h3 className="text-base font-black mt-0.5" style={{ color: T?.text || "#fff" }}>
                            {mode === "existing" ? "Link Deal to Conversation" : "Create & Attach Commercial Deal"}
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-0.5 truncate max-w-sm">
                            Associating Call #{call?.id} {call?.fileName ? `· ${call.fileName}` : ""}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-7 h-7 rounded-lg flex items-center justify-center border transition-colors cursor-pointer text-slate-400 hover:text-white hover:bg-white/[0.05]"
                        style={{ borderColor: T?.panelBorder || "#1e293b" }}
                        title="Close (Esc)"
                        aria-label="Close modal"
                    >
                        <X size={14} />
                    </button>
                </div>

                {/* Mode Selector Tabs */}
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/60 border flex-shrink-0" style={{ borderColor: T?.panelBorder || "#1e293b" }}>
                    <button
                        type="button"
                        onClick={() => { setMode("existing"); setErrorMsg(""); }}
                        className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            mode === "existing"
                                ? "bg-violet-600 text-white shadow-sm"
                                : "text-slate-400 hover:text-slate-200"
                        }`}
                    >
                        <Link2 size={12} />
                        <span>Existing Deals</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => { setMode("create"); setErrorMsg(""); }}
                        className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            mode === "create"
                                ? "bg-violet-600 text-white shadow-sm"
                                : "text-slate-400 hover:text-slate-200"
                        }`}
                    >
                        <Plus size={12} />
                        <span>Create & Link Deal</span>
                    </button>
                </div>

                {errorMsg && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-start gap-2 flex-shrink-0">
                        <AlertCircle size={14} className="text-rose-400 flex-shrink-0 mt-0.5" />
                        <span className="leading-tight">{errorMsg}</span>
                    </div>
                )}

                {/* Tab Content: Existing Deals */}
                {mode === "existing" && (
                    <>
                        {/* Search Bar */}
                        <div className="relative flex-shrink-0">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                            <input
                                type="text"
                                placeholder="Search deals by deal name, account, or stage…"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-9 pr-3 py-2 rounded-lg border text-xs bg-slate-900/60 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-violet-500 transition-all"
                                style={{
                                    borderColor: T?.panelBorder || "#1e293b",
                                    color: T?.text || "#f8fafc"
                                }}
                            />
                        </div>

                        {/* Deal List */}
                        <div className="flex-1 overflow-y-auto space-y-2 min-h-[160px] max-h-[300px] pr-1" style={{ scrollbarWidth: "thin" }}>
                            {loading ? (
                                <div className="flex flex-col items-center justify-center py-12 gap-2 text-slate-400">
                                    <Loader2 size={20} className="animate-spin text-violet-400" />
                                    <span className="text-xs">Loading workspace deals…</span>
                                </div>
                            ) : filteredDeals.length === 0 ? (
                                <div className="py-10 text-center space-y-2">
                                    <p className="text-slate-500 text-xs">
                                        {deals.length === 0
                                            ? "No commercial deals exist yet in this workspace."
                                            : "No deals match your search query."}
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => { setMode("create"); setErrorMsg(""); }}
                                        className="text-xs text-violet-400 hover:text-violet-300 font-bold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                        <Plus size={12} />
                                        <span>Create a new deal for this call</span>
                                    </button>
                                </div>
                            ) : (
                                filteredDeals.map((deal) => {
                                    const isSelected = selectedDealId === deal.id;
                                    return (
                                        <div
                                            key={deal.id}
                                            onClick={() => setSelectedDealId(deal.id)}
                                            className={`p-3 rounded-xl border text-xs cursor-pointer transition-all flex items-center justify-between gap-3 ${
                                                isSelected
                                                    ? "bg-violet-600/15 border-violet-500/50 shadow-sm"
                                                    : "bg-slate-900/30 border-slate-800/80 hover:bg-slate-900/60 hover:border-slate-700"
                                            }`}
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-bold text-white truncate max-w-[220px]">
                                                        {deal.dealName || "Untitled Deal"}
                                                    </span>
                                                    {deal.dealStage && (
                                                        <span className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded border ${getStageBadgeColor(deal.dealStage)}`}>
                                                            {deal.dealStage}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-1">
                                                    {deal.accountName && (
                                                        <span className="flex items-center gap-1 truncate">
                                                            <Building2 size={11} className="text-slate-500" />
                                                            {deal.accountName}
                                                        </span>
                                                    )}
                                                    <span className="flex items-center gap-1 font-semibold text-slate-300">
                                                        <DollarSign size={11} className="text-emerald-400" />
                                                        {formatCurrency(deal.dealValue)}
                                                    </span>
                                                    {deal.ownerRep && (
                                                        <span className="text-slate-500 truncate">
                                                            Owner: {deal.ownerRep.name || deal.ownerRep.email}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className={`w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0 transition-colors ${
                                                isSelected
                                                    ? "bg-violet-600 border-violet-500 text-white"
                                                    : "border-slate-700 bg-slate-950 text-transparent"
                                            }`}>
                                                <Check size={12} strokeWidth={3} />
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        {/* Footer Actions */}
                        <div className="flex items-center justify-between pt-3 border-t flex-shrink-0" style={{ borderColor: T?.panelBorder || "#1e293b" }}>
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-3.5 py-1.5 rounded-lg border text-xs font-semibold text-slate-400 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
                                style={{ borderColor: T?.panelBorder || "#1e293b" }}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleLinkExisting}
                                disabled={submitting || !selectedDealId}
                                className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-violet-600 hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-violet-900/20 flex items-center gap-1.5 cursor-pointer"
                            >
                                {submitting ? (
                                    <>
                                        <Loader2 size={12} className="animate-spin" />
                                        <span>Linking…</span>
                                    </>
                                ) : (
                                    <>
                                        <Link2 size={12} />
                                        <span>Link Selected Deal</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </>
                )}

                {/* Tab Content: Create New Deal */}
                {mode === "create" && (
                    <form onSubmit={handleCreateAndLink} className="space-y-3.5 flex-1 flex flex-col justify-between">
                        <div className="space-y-3">
                            <div>
                                <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                                    Deal Name <span className="text-violet-400">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Acme Corp Enterprise Platform Expansion"
                                    value={dealName}
                                    onChange={(e) => setDealName(e.target.value)}
                                    className="w-full px-3 py-2 rounded-lg border text-xs bg-slate-900/60 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-violet-500 transition-all text-white"
                                    style={{ borderColor: T?.panelBorder || "#1e293b" }}
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                                    Account / Company Name
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Acme Corporation"
                                    value={accountName}
                                    onChange={(e) => setAccountName(e.target.value)}
                                    className="w-full px-3 py-2 rounded-lg border text-xs bg-slate-900/60 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-violet-500 transition-all text-white"
                                    style={{ borderColor: T?.panelBorder || "#1e293b" }}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                                        Deal Value ($)
                                    </label>
                                    <div className="relative">
                                        <DollarSign className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            placeholder="0.00"
                                            value={dealValue}
                                            onChange={(e) => setDealValue(e.target.value)}
                                            className="w-full pl-8 pr-3 py-2 rounded-lg border text-xs bg-slate-900/60 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-violet-500 transition-all text-white"
                                            style={{ borderColor: T?.panelBorder || "#1e293b" }}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                                        Deal Stage
                                    </label>
                                    <select
                                        value={dealStage}
                                        onChange={(e) => setDealStage(e.target.value)}
                                        className="w-full px-2.5 py-2 rounded-lg border text-xs bg-slate-900/60 text-white focus:outline-none focus:ring-1 focus:ring-violet-500 transition-all cursor-pointer"
                                        style={{ borderColor: T?.panelBorder || "#1e293b" }}
                                    >
                                        <option value="DISCOVERY">Discovery</option>
                                        <option value="DEMO">Demo</option>
                                        <option value="PROPOSAL">Proposal</option>
                                        <option value="NEGOTIATION">Negotiation</option>
                                        <option value="CLOSED">Closed</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* Footer Actions */}
                        <div className="flex items-center justify-between pt-3 border-t flex-shrink-0" style={{ borderColor: T?.panelBorder || "#1e293b" }}>
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-3.5 py-1.5 rounded-lg border text-xs font-semibold text-slate-400 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
                                style={{ borderColor: T?.panelBorder || "#1e293b" }}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={submitting || !dealName.trim()}
                                className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-violet-600 hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-violet-900/20 flex items-center gap-1.5 cursor-pointer"
                            >
                                {submitting ? (
                                    <>
                                        <Loader2 size={12} className="animate-spin" />
                                        <span>Creating…</span>
                                    </>
                                ) : (
                                    <>
                                        <Plus size={12} />
                                        <span>Create & Link Deal</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
