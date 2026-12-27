import React, { useState, useEffect } from "react";
import api from "../services/api.js";
import { X, Target, User, Calendar, FileText, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

/**
 * CreateCoachingActionModal
 *
 * Operational modal bridging the Conversations workspace and Evidence Drawer
 * directly into the Performance Center CoachingAction backend API.
 */
export default function CreateCoachingActionModal({
    initialData,
    onClose,
    onSuccess,
    T
}) {
    const [employees, setEmployees] = useState([]);
    const [loadingEmployees, setLoadingEmployees] = useState(false);

    const [repId, setRepId] = useState(initialData?.repId ? String(initialData.repId) : "");
    const [title, setTitle] = useState(initialData?.title || "");
    const [sourceCompetency, setSourceCompetency] = useState(initialData?.dimensionName || initialData?.sourceCompetency || "");
    const [assignedToId, setAssignedToId] = useState("");
    const [dueDate, setDueDate] = useState(initialData?.dueDate || "");
    const [notes, setNotes] = useState(initialData?.notes || "");
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");

    // Load company employees for rep and assignee selectors
    useEffect(() => {
        let mounted = true;
        async function loadEmployees() {
            setLoadingEmployees(true);
            try {
                const res = await api.get("/api/company/employees");
                if (mounted && Array.isArray(res.data)) {
                    setEmployees(res.data);
                    if (!repId && res.data.length > 0 && !initialData?.repId) {
                        setRepId(String(res.data[0].id));
                    }
                }
            } catch (err) {
                console.error("Failed to load company employees for coaching modal:", err);
            } finally {
                if (mounted) setLoadingEmployees(false);
            }
        }
        loadEmployees();
        return () => { mounted = false; };
    }, [initialData?.repId, repId]);

    // Handle Escape key
    useEffect(() => {
        function handleKeyDown(e) {
            if (e.key === "Escape") onClose();
        }
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [onClose]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!repId) {
            setErrorMsg("Please select a representative to coach.");
            return;
        }
        if (!title.trim()) {
            setErrorMsg("Please enter a coaching action title.");
            return;
        }

        setSubmitting(true);
        setErrorMsg("");

        try {
            const payload = {
                repId: Number(repId),
                title: title.trim(),
                sourceCompetency: sourceCompetency ? sourceCompetency.trim() : null,
                assignedToId: assignedToId ? Number(assignedToId) : null,
                dueDate: dueDate || null,
                notes: notes.trim() || null,
                sourceCallId: initialData?.sourceCallId ? Number(initialData.sourceCallId) : null,
                source: "CONVERSATION_WORKSPACE",
            };

            const res = await api.post("/api/coaching-actions", payload);
            if (onSuccess) {
                onSuccess(res.data);
            }
            onClose();
        } catch (err) {
            console.error("Error creating coaching action:", err);
            const msg = err.response?.data?.message || err.response?.data?.error || err.message || "Failed to create coaching action.";
            setErrorMsg(msg);
            setSubmitting(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
            onClick={onClose}
        >
            <div
                className="rounded-2xl border max-w-lg w-full p-5 space-y-4 shadow-2xl relative max-h-[90vh] overflow-y-auto"
                style={{
                    background: T?.panel || "#0b0f19",
                    borderColor: T?.panelBorder || "#1e293b",
                    color: T?.text || "#f8fafc"
                }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-3 border-b pb-3" style={{ borderColor: T?.panelBorder || "#1e293b" }}>
                    <div>
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                            <Target size={12} />
                            <span>Operational Coaching Action</span>
                        </div>
                        <h3 className="text-base font-black mt-0.5" style={{ color: T?.text || "#fff" }}>
                            Create Coaching Action
                        </h3>
                        {initialData?.sourceCallId && (
                            <p className="text-[11px] text-slate-400 mt-0.5">
                                Linked Evidence: Call #{initialData.sourceCallId} {initialData.fileName ? `· ${initialData.fileName}` : ""}
                            </p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-7 h-7 rounded-lg flex items-center justify-center border transition-colors cursor-pointer text-slate-400 hover:text-white hover:bg-white/[0.05]"
                        style={{ borderColor: T?.panelBorder || "#1e293b" }}
                        title="Close (Esc)"
                    >
                        <X size={14} />
                    </button>
                </div>

                {errorMsg && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-start gap-2">
                        <AlertCircle size={14} className="text-rose-400 flex-shrink-0 mt-0.5" />
                        <span className="leading-tight">{errorMsg}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
                    {/* Representative Selection */}
                    <div>
                        <label className="text-[11px] font-bold text-slate-300 block mb-1">
                            Representative to Coach *
                        </label>
                        <select
                            value={repId}
                            onChange={(e) => setRepId(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg text-xs font-medium border bg-slate-900/90 text-white outline-none focus:border-emerald-500 transition-colors cursor-pointer"
                            style={{ borderColor: T?.panelBorder || "#1e293b" }}
                            required
                        >
                            <option value="">-- Select Representative --</option>
                            {employees.map((emp) => (
                                <option key={emp.id} value={emp.id}>
                                    {emp.name || emp.email} {emp.department ? `(${emp.department})` : ""}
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
                            placeholder="e.g. Review objection handling on pricing"
                            className="w-full px-3 py-2 rounded-lg text-xs font-medium border bg-slate-900/90 text-white outline-none focus:border-emerald-500 placeholder:text-slate-500"
                            style={{ borderColor: T?.panelBorder || "#1e293b" }}
                            required
                        />
                    </div>

                    {/* Target Competency & Due Date */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="text-[11px] font-bold text-slate-300 block mb-1">
                                Target Competency
                            </label>
                            <select
                                value={sourceCompetency}
                                onChange={(e) => setSourceCompetency(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg text-xs font-medium border bg-slate-900/90 text-white outline-none focus:border-emerald-500 cursor-pointer"
                                style={{ borderColor: T?.panelBorder || "#1e293b" }}
                            >
                                <option value="">General Coaching</option>
                                <option value="Problem Resolution">Problem Resolution</option>
                                <option value="Communication">Communication</option>
                                <option value="Professionalism">Professionalism</option>
                                <option value="Customer Satisfaction">Customer Satisfaction</option>
                            </select>
                        </div>

                        <div>
                            <label className="text-[11px] font-bold text-slate-300 block mb-1">
                                Due Date
                            </label>
                            <input
                                type="date"
                                value={dueDate}
                                onChange={(e) => setDueDate(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg text-xs font-medium border bg-slate-900/90 text-white outline-none focus:border-emerald-500 cursor-pointer"
                                style={{ borderColor: T?.panelBorder || "#1e293b" }}
                            />
                        </div>
                    </div>

                    {/* Assignee Selection */}
                    <div>
                        <label className="text-[11px] font-bold text-slate-300 block mb-1">
                            Assigned Coach / Manager
                        </label>
                        <select
                            value={assignedToId}
                            onChange={(e) => setAssignedToId(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg text-xs font-medium border bg-slate-900/90 text-white outline-none focus:border-emerald-500 cursor-pointer"
                            style={{ borderColor: T?.panelBorder || "#1e293b" }}
                        >
                            <option value="">Default (Self / You)</option>
                            {employees.map((emp) => (
                                <option key={emp.id} value={emp.id}>
                                    {emp.name || emp.email}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Evidence & Action Notes */}
                    <div>
                        <label className="text-[11px] font-bold text-slate-300 block mb-1">
                            Coaching Notes & Evidence Context
                        </label>
                        <textarea
                            rows={3}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Add specific moments or discussion topics for this coaching session…"
                            className="w-full px-3 py-2 rounded-lg text-xs font-medium border bg-slate-900/90 text-white outline-none focus:border-emerald-500 placeholder:text-slate-500 resize-none leading-relaxed"
                            style={{ borderColor: T?.panelBorder || "#1e293b" }}
                        />
                    </div>

                    {/* Actions */}
                    <div className="pt-2 border-t flex items-center justify-end gap-2.5" style={{ borderColor: T?.panelBorder || "#1e293b" }}>
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={submitting}
                            className="px-3.5 py-1.5 rounded-lg border text-xs font-semibold text-slate-300 hover:bg-white/[0.05] transition-colors cursor-pointer disabled:opacity-50"
                            style={{ borderColor: T?.panelBorder || "#1e293b" }}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                            {submitting ? (
                                <>
                                    <Loader2 size={13} className="animate-spin" />
                                    <span>Creating…</span>
                                </>
                            ) : (
                                <>
                                    <CheckCircle2 size={13} />
                                    <span>Create Coaching Action</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
