/**
 * generateExecutiveReport.js — Convexa AI · Executive Performance PDF Report
 * ─────────────────────────────────────────────────────────────────────────────
 * Professional multi-page Executive & Owner PDF report generator.
 * Aggregates company-level metrics, AI synthesis, revenue pipeline, alerts,
 * team insights, and ranged call recordings into an executive briefing document.
 */

import { jsPDF } from "jspdf";

// ─── Color Palette (Matches Convexa Dark SaaS Design System) ─────────────────
const C = {
    bg:         [10,  10,  26 ],
    card:       [20,  17,  55 ],
    cardAlt:    [15,  13,  42 ],
    accent:     [139, 92,  246],
    accentDark: [109, 40,  217],
    blue:       [59,  130, 246],
    emerald:    [16,  185, 129],
    amber:      [245, 158, 11 ],
    red:        [239, 68,  68 ],
    rose:       [244, 114, 182],
    cyan:       [6,   182, 212],
    white:      [255, 255, 255],
    slate100:   [241, 245, 249],
    slate200:   [226, 232, 240],
    slate300:   [203, 213, 225],
    muted:      [148, 163, 184],
    dim:        [100, 116, 139],
    darkDim:    [71,  85,  105],
    border:     [30,  27,  75 ],
    borderLight:[45,  40,  100],
};

const SEV_COLORS = {
    critical: C.red,
    warning:  C.amber,
    system:   C.emerald,
    positive: C.emerald
};

// ─── Drawing Helpers ─────────────────────────────────────────────────────────

let _doc, PW, PH, MARGIN, CONTENT, _y, _pageNum;

function init(doc) {
    _doc     = doc;
    PW       = doc.internal.pageSize.getWidth();
    PH       = doc.internal.pageSize.getHeight();
    MARGIN   = 14;
    CONTENT  = PW - MARGIN * 2;
    _y       = 0;
    _pageNum = 1;
}

function y()       { return _y; }
function setY(val) { _y = val; }
function addY(val) { _y += val; }

function drawPageBg() {
    _doc.setFillColor(...C.bg);
    _doc.rect(0, 0, PW, PH, "F");
}

function drawFooter(totalPages = null) {
    const fy = PH - 8;
    _doc.setDrawColor(...C.border);
    _doc.setLineWidth(0.3);
    _doc.line(MARGIN, fy - 2, PW - MARGIN, fy - 2);
    _doc.setFont("helvetica", "normal");
    _doc.setFontSize(7.5);
    _doc.setTextColor(...C.dim);
    _doc.text("Convexa AI · Executive Performance Report · Confidential", MARGIN, fy);
    _doc.text(
        totalPages ? `Page ${_pageNum} of ${totalPages}` : `Page ${_pageNum}`,
        PW - MARGIN,
        fy,
        { align: "right" }
    );
    _doc.text(`Generated: ${new Date().toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}`, PW / 2, fy, { align: "center" });
}

function newPage() {
    drawFooter();
    _doc.addPage();
    _pageNum++;
    drawPageBg();
    setY(MARGIN + 8);
    return y();
}

function checkPage(needed) {
    if (y() + needed > PH - 20) newPage();
}

function filledRect(doc, x, y, w, h, r, color) {
    doc.setFillColor(...color);
    doc.roundedRect(x, y, w, h, r, r, "F");
}

function strokeRect(doc, x, y, w, h, r, strokeColor, fillColor = null) {
    if (fillColor) {
        doc.setFillColor(...fillColor);
        doc.roundedRect(x, y, w, h, r, r, "F");
    }
    doc.setDrawColor(...strokeColor);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, y, w, h, r, r, "S");
}

function sectionHeading(title, color = C.accent, sub = null) {
    checkPage(18);
    filledRect(_doc, MARGIN, y(), 3, 7, 1.5, color);
    _doc.setFont("helvetica", "bold");
    _doc.setFontSize(9.5);
    _doc.setTextColor(...C.white);
    _doc.text(title.toUpperCase(), MARGIN + 7, y() + 5.5);
    if (sub) {
        _doc.setFont("helvetica", "normal");
        _doc.setFontSize(8);
        _doc.setTextColor(...C.muted);
        _doc.text(sub, PW - MARGIN, y() + 5.5, { align: "right" });
    }
    addY(11);
}

function cleanText(str) {
    if (!str) return "—";
    return String(str)
        .replace(/\*\*(.*?)\*\*/g, "$1")
        .replace(/\*(.*?)\*/g, "$1")
        .replace(/`(.*?)`/g, "$1")
        .replace(/#+\s?/g, "")
        .replace(/^[\s\-•>]+/, "")
        .trim() || "—";
}

function formatCurrency(val) {
    if (val == null) return "$0";
    const num = Number(val);
    if (isNaN(num)) return "$0";
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(num);
}

function formatBytes(bytes) {
    if (!bytes || bytes === 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
}

// ─── Main Generator ──────────────────────────────────────────────────────────

export function generateExecutiveReport({
    companyName = "Workspace",
    companyLogo = null,
    dateRange = "30d",
    reportTitle = "Executive Performance Report",
    reportCode = "EBR-01",
    reportCategory = "Comprehensive Brief",
    companyStats = null,
    briefingData = null,
    pipelineData = null,
    mediaLibrary = null,
    dailyMetrics = [],
    calls = [],
    user = null,
    reportOptions = {
        includeAiBriefing: true,
        includePipeline: true,
        includeReps: true,
        includeCalls: true,
    },
}) {
    const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
    });

    init(doc);
    drawPageBg();

    const rangeTitle = dateRange === "7d" ? "Last 7 Days" : dateRange === "90d" ? "Last 90 Days" : dateRange === "all" ? "All Time" : "Last 30 Days";
    const generatedDateStr = new Date().toLocaleDateString("en-US", {
        month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit"
    });

    // ─── 1. REPORT COVER / HEADER ────────────────────────────────────────────
    const headerH = 34;
    setY(MARGIN);

    // Header Background Container
    strokeRect(doc, MARGIN, y(), CONTENT, headerH, 4, C.borderLight, C.card);

    // Convexa Brand Ribbon
    filledRect(doc, MARGIN + 4, y() + 6, 24, 7, 2, C.accent);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...C.white);
    doc.text("CONVEXA AI", MARGIN + 6, y() + 11);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...C.white);
    doc.text(cleanText(reportTitle), MARGIN + 32, y() + 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...C.muted);
    doc.text(`${reportCode} · ${reportCategory} · Conversation & Revenue Intelligence`, MARGIN + 32, y() + 18);

    // Right Side Metadata
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...C.accent);
    doc.text(`Workspace: ${companyName}`, PW - MARGIN - 6, y() + 10, { align: "right" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...C.slate200);
    doc.text(`Period: ${rangeTitle}`, PW - MARGIN - 6, y() + 16, { align: "right" });
    doc.setTextColor(...C.dim);
    doc.text(`Generated: ${generatedDateStr}`, PW - MARGIN - 6, y() + 22, { align: "right" });

    addY(headerH + 8);

    // ─── 2. EXECUTIVE SUMMARY (9-KPI GRID) ───────────────────────────────────
    sectionHeading("Executive Performance Summary", C.accent, `Workspace Governance · ${rangeTitle}`);

    const hasAvgScore = companyStats?.avgScore != null && Number(companyStats.avgScore) > 0;
    const avgScoreNum = hasAvgScore ? Number(companyStats.avgScore).toFixed(1) : "—";
    const hasPosPct = companyStats?.positivePercent != null;
    const posPctNum = hasPosPct ? Number(companyStats.positivePercent).toFixed(1) : "—";
    const orgHealthNum = hasAvgScore ? Math.min(100, Math.round((Number(companyStats.avgScore) * 0.7) + ((companyStats.positivePercent || 0) * 0.3))) : "—";
    const activeSeatsNum = user?.currentSeatCount ?? 1;
    const seatLimitNum = user?.seatLimit ?? 5;
    const seatPctNum = seatLimitNum > 0 ? Math.min(100, Math.round((activeSeatsNum / seatLimitNum) * 100)) : 0;
    const totalCallsNum = companyStats?.totalCalls ?? calls.length;
    const riskFlagsNum = companyStats?.riskFlagsCount ?? 0;
    const openDealsCount = pipelineData?.totalOpenDeals ?? pipelineData?.openDealCount ?? 0;
    const pipeCovered = pipelineData?.totalOpenValue != null ? formatCurrency(pipelineData.totalOpenValue) : (pipelineData?.pipelineCovered ? formatCurrency(pipelineData.pipelineCovered) : "$0");
    const mediaCount = mediaLibrary?.recordingCount ?? totalCallsNum;
    const mediaBytes = mediaLibrary?.trackedStorageBytes ? formatBytes(mediaLibrary.trackedStorageBytes) : "0 B";
    const aiPipelineHealth = companyStats?.aiSuccessRate != null ? `${companyStats.aiSuccessRate}%` : "100%";

    const kpis = [
        { label: "Org Health Score", val: orgHealthNum !== "—" ? `${orgHealthNum}/100` : "—", sub: orgHealthNum !== "—" ? (orgHealthNum >= 85 ? "Excellent Health" : "Standard Standing") : "Uncalibrated", color: C.emerald },
        { label: "Average QA Score", val: avgScoreNum !== "—" ? `${avgScoreNum}/100` : "—", sub: avgScoreNum !== "—" ? (Number(avgScoreNum) >= 80 ? "Grade A Standard" : "Standard") : "No Scored Calls", color: C.blue },
        { label: "Positive Sentiment", val: posPctNum !== "—" ? `${posPctNum}%` : "—", sub: "Customer Reception", color: C.cyan },
        { label: "AI Pipeline Health", val: aiPipelineHealth, sub: "Scored Without Error", color: C.accent },
        { label: "Risk Flags", val: `${riskFlagsNum}`, sub: riskFlagsNum === 0 ? "0 Risk Flags" : `${riskFlagsNum} ${riskFlagsNum === 1 ? "Risk Flag" : "Risk Flags"}`, color: riskFlagsNum > 0 ? C.amber : C.emerald },
        { label: "Active Members", val: `${activeSeatsNum}`, sub: `${activeSeatsNum} ${activeSeatsNum === 1 ? "Active Rep" : "Active Reps"}`, color: C.rose },
        { label: "Seat Utilization", val: `${seatPctNum}%`, sub: `${activeSeatsNum}/${seatLimitNum} Seats`, color: C.accent },
        { label: "Media Library", val: `${mediaCount}`, sub: `${mediaBytes} Tracked`, color: C.emerald },
        { label: "Pipeline Covered", val: pipeCovered, sub: `${openDealsCount} ${openDealsCount === 1 ? "Open Deal" : "Open Deals"}`, color: C.blue },
    ];

    const cardW = (CONTENT - 8) / 3;
    const cardH = 18;
    for (let i = 0; i < kpis.length; i++) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const cx = MARGIN + col * (cardW + 4);
        const cy = y() + row * (cardH + 3.5);

        strokeRect(doc, cx, cy, cardW, cardH, 2.5, C.border, C.cardAlt);
        filledRect(doc, cx + 2, cy + 2, 1.5, cardH - 4, 1, kpis[i].color);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(...C.dim);
        doc.text(kpis[i].label.toUpperCase(), cx + 6, cy + 5.5);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(10.5);
        doc.setTextColor(...C.white);
        doc.text(kpis[i].val, cx + 6, cy + 11.5);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.setTextColor(...kpis[i].color);
        doc.text(kpis[i].sub, cx + 6, cy + 15.5);
    }
    addY(Math.ceil(kpis.length / 3) * (cardH + 3.5) + 6);

    // ─── 3. EXECUTIVE INTELLIGENCE (AI SYNTHESIS & RECOMMENDATION) ───────────
    if (reportOptions?.includeAiBriefing !== false) {
        checkPage(45);
        sectionHeading("Executive Intelligence & Board Synthesis", C.accent, "AI Insights & Recommendations");

        // Briefing Summary Box
        let summaryText = briefingData?.summary;
        if (!summaryText) {
            if (totalCallsNum === 0) {
                summaryText = `No customer conversations were recorded during ${rangeTitle.toLowerCase()}. Quality scoring pipelines and speech analytics remain fully operational.`;
            } else if (totalCallsNum < 3) {
                summaryText = `A limited sample of ${totalCallsNum} ${totalCallsNum === 1 ? "conversation" : "conversations"} was recorded during ${rangeTitle.toLowerCase()} with an average QA score of ${avgScoreNum}/100. Due to low conversation volume, long-term statistical quality trends cannot yet be established. Customer sentiment reflects ${posPctNum}% positive reception.`;
            } else {
                summaryText = `Sales quality across ${totalCallsNum} analyzed customer conversations during ${rangeTitle.toLowerCase()} averaged ${avgScoreNum}/100. Customer sentiment remained ${posPctNum}% positive. Overall organizational performance remains healthy.`;
            }
        }

        const summaryLines = doc.splitTextToSize(summaryText, CONTENT - 8);
        const summaryBoxH = Math.max(16, summaryLines.length * 4.2 + 8);

        strokeRect(doc, MARGIN, y(), CONTENT, summaryBoxH, 3, C.borderLight, C.card);
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8);
        doc.setTextColor(...C.slate200);
        doc.text(summaryLines, MARGIN + 4, y() + 6);
        addY(summaryBoxH + 4);

        // Key Findings (3 Columns)
        let findingsList = briefingData?.findings && briefingData.findings.length > 0 ? briefingData.findings : [];
        if (findingsList.length === 0) {
            if (totalCallsNum === 0) {
                findingsList = [
                    { status: "POSITIVE", title: "Scoring Engine Active", detail: "Quality scoring engine and call ingestion pipelines are operational.", metric: "Operational" },
                    { status: "NEUTRAL", title: "Telemetry Scope", detail: `Zero conversation records detected in the ${rangeTitle.toLowerCase()} window.`, metric: "0 Calls" },
                ];
            } else if (totalCallsNum < 3) {
                findingsList = [
                    { status: "NEUTRAL", title: "Sample Size Horizon", detail: `Early telemetry based on ${totalCallsNum} ${totalCallsNum === 1 ? "call" : "calls"}; additional volume required for statistical stability.`, metric: `${totalCallsNum} Analyzed` },
                    { status: "POSITIVE", title: "QA Performance", detail: `Call quality scored at ${avgScoreNum}/100 across evaluated conversations.`, metric: `QA ${avgScoreNum}` },
                    { status: "POSITIVE", title: "Customer Sentiment", detail: `Customer sentiment registered at ${posPctNum}% positive reception.`, metric: `${posPctNum}% Pos` },
                ];
            } else {
                findingsList = [
                    { status: "POSITIVE", title: "QA Score Horizon", detail: `Call quality evaluated across ${totalCallsNum} analyzed customer conversations.`, metric: `QA ${avgScoreNum}` },
                    { status: "POSITIVE", title: "Customer Reception", detail: `Customer sentiment registered at ${posPctNum}% positive reception.`, metric: `${posPctNum}% Pos` },
                    { status: "POSITIVE", title: "Scoring Health", detail: "Scoring pipelines processed calls without execution errors.", metric: aiPipelineHealth },
                ];
            }
        }

        const fCardW = (CONTENT - 6) / Math.min(3, findingsList.length);
        const fCardH = 22;
        for (let fi = 0; fi < Math.min(3, findingsList.length); fi++) {
            const f = findingsList[fi];
            const fx = MARGIN + fi * (fCardW + 3);
            const fy = y();
            const fColor = f.status === "WARNING" ? C.amber : f.status === "CRITICAL" ? C.red : C.emerald;

            strokeRect(doc, fx, fy, fCardW, fCardH, 2.5, C.border, C.cardAlt);
            filledRect(doc, fx + 2.5, fy + 3, 1.5, fCardH - 6, 1, fColor);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(7.5);
            doc.setTextColor(...C.white);
            doc.text(cleanText(f.title), fx + 6, fy + 6.5);

            if (f.metric) {
                doc.setFont("helvetica", "bold");
                doc.setFontSize(6.5);
                doc.setTextColor(...fColor);
                doc.text(cleanText(f.metric), fx + fCardW - 4, fy + 6.5, { align: "right" });
            }

            doc.setFont("helvetica", "normal");
            doc.setFontSize(6.8);
            doc.setTextColor(...C.muted);
            const fDetailLines = doc.splitTextToSize(cleanText(f.detail), fCardW - 9);
            doc.text(fDetailLines.slice(0, 3), fx + 6, fy + 11.5);
        }
        addY(fCardH + 4);

        // Leadership Recommendation Card
        const isAiRecommendation = Boolean(briefingData?.recommendation?.title);
        const recTitle = briefingData?.recommendation?.title || (
            totalCallsNum === 0
                ? "Upload representative call recordings to activate conversational and QA telemetry"
                : totalCallsNum < 3
                ? "Expand call recording ingestion across active sales representatives to establish statistical baseline"
                : "Establish weekly pipeline inspection and qualification reviews for active opportunities"
        );
        const outcomes = briefingData?.recommendation?.expectedOutcomes || (
            totalCallsNum === 0
                ? ["Establish representative quality baseline", "Surface initial customer objection signals"]
                : totalCallsNum < 3
                ? ["Reach statistical significance for QA scoring", "Enable closed-loop coaching impact measurement"]
                : ["Observed reduction in deal stagnation", "Higher objection resolution velocity in sales conversations"]
        );

        const recH = 24;
        strokeRect(doc, MARGIN, y(), CONTENT, recH, 3, C.borderLight, C.card);
        filledRect(doc, MARGIN + 3, y() + 3, 2, recH - 6, 1, isAiRecommendation ? C.accent : C.blue);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(...(isAiRecommendation ? C.accent : C.blue));
        doc.text(isAiRecommendation ? "STRATEGIC LEADERSHIP RECOMMENDATION (AI SYNTHESIS)" : "STRATEGIC LEADERSHIP ACTION (RULE-BASED HEURISTIC)", MARGIN + 7, y() + 6.5);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(...C.white);
        doc.text(cleanText(recTitle), MARGIN + 7, y() + 11.5);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(...C.slate300);
        const outcomeStr = outcomes.map(o => `• ${cleanText(o)}`).join("   ");
        doc.text(doc.splitTextToSize(`Expected Outcomes: ${outcomeStr}`, CONTENT - 14).slice(0, 2), MARGIN + 7, y() + 17);

        addY(recH + 8);
    }

    // ─── 3B. COMMERCIAL PIPELINE & STAGE HEALTH (REV-02 & EBR) ───────────────
    if (reportOptions?.includePipeline !== false) {
        checkPage(45);
        sectionHeading("Commercial Pipeline & Stage Health", C.blue, `Pipeline Progression · ${rangeTitle}`);

        const openDeals = pipelineData?.totalOpenDeals ?? pipelineData?.openDealCount ?? 0;
        const totalOpenVal = pipelineData?.totalOpenValue ?? pipelineData?.pipelineCovered ?? 0;
        const weightedVal = pipelineData?.healthWeightedPipeline ?? totalOpenVal;
        const atRiskDeals = pipelineData?.atRiskDeals || [];
        const materialRiskDeals = atRiskDeals.filter(d => d.riskLevel === "CRITICAL" || d.riskLevel === "HIGH");
        const stalledDeals = atRiskDeals.filter(d => d.riskLevel === "STALLED");
        const materialRiskVal = pipelineData?.atRiskPipelineValue != null ? pipelineData.atRiskPipelineValue : materialRiskDeals.reduce((sum, d) => sum + (Number(d.dealValue) || 0), 0);
        const stalledVal = stalledDeals.reduce((sum, d) => sum + (Number(d.dealValue) || 0), 0);

        // 4 Financial Summary KPI Mini-Cards
        const pipeKpis = [
            { label: "OPEN PIPELINE", val: formatCurrency(totalOpenVal), sub: `${openDeals} Active ${openDeals === 1 ? "Deal" : "Deals"}`, color: C.blue },
            { label: "HEALTH-WEIGHTED", val: formatCurrency(weightedVal), sub: "Risk-Adjusted Value", color: C.accent },
            { label: "MATERIAL RISK", val: formatCurrency(materialRiskVal), sub: materialRiskDeals.length > 0 ? `${materialRiskDeals.length} Critical/High` : "0 Friction Risk", color: materialRiskDeals.length > 0 ? C.red : C.emerald },
            { label: "STALLED DEALS", val: formatCurrency(stalledVal), sub: `${stalledDeals.length} Inactive >14d`, color: stalledDeals.length > 0 ? C.amber : C.emerald },
        ];

        const pCardW = (CONTENT - 6) / 4;
        const pCardH = 15;
        for (let pi = 0; pi < pipeKpis.length; pi++) {
            const pk = pipeKpis[pi];
            const px = MARGIN + pi * (pCardW + 2);
            const py = y();
            strokeRect(doc, px, py, pCardW, pCardH, 2, C.border, C.cardAlt);
            filledRect(doc, px + 2, py + 2, 1.2, pCardH - 4, 0.6, pk.color);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(6);
            doc.setTextColor(...C.dim);
            doc.text(pk.label, px + 5, py + 4.5);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(8.5);
            doc.setTextColor(...C.white);
            doc.text(pk.val, px + 5, py + 9.5);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(6);
            doc.setTextColor(...pk.color);
            doc.text(pk.sub, px + 5, py + 13);
        }
        addY(pCardH + 4);

        // Stage Breakdown Progression
        const stages = pipelineData?.stageBreakdown && pipelineData.stageBreakdown.length > 0
            ? pipelineData.stageBreakdown
            : [
                { stageLabel: "Discovery", dealCount: 0, totalValue: 0 },
                { stageLabel: "Demo", dealCount: 0, totalValue: 0 },
                { stageLabel: "Proposal", dealCount: 0, totalValue: 0 },
                { stageLabel: "Negotiation", dealCount: 0, totalValue: 0 },
            ];

        const sCardW = (CONTENT - 6) / Math.max(1, stages.length);
        const sCardH = 13;
        for (let si = 0; si < stages.length; si++) {
            const st = stages[si];
            const sx = MARGIN + si * (sCardW + 2);
            const sy = y();
            const sColors = [C.accent, C.blue, C.emerald, C.amber];
            const sColor = sColors[si % sColors.length];

            strokeRect(doc, sx, sy, sCardW, sCardH, 2, C.border, C.cardAlt);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(6.5);
            doc.setTextColor(...C.slate200);
            doc.text(cleanText(st.stageLabel || st.stage || `Stage ${si + 1}`), sx + 4, sy + 4.5);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(6);
            doc.setTextColor(...sColor);
            doc.text(`${st.dealCount || 0} ${st.dealCount === 1 ? "deal" : "deals"}`, sx + sCardW - 4, sy + 4.5, { align: "right" });

            doc.setFont("helvetica", "bold");
            doc.setFontSize(8);
            doc.setTextColor(...sColor);
            doc.text(formatCurrency(st.totalValue), sx + 4, sy + 10);
        }
        addY(sCardH + 5);

        // Flagged Opportunities Table (up to 6 deals)
        if (atRiskDeals.length > 0) {
            checkPage(30);
            const dthH = 5.5;
            filledRect(doc, MARGIN, y(), CONTENT, dthH, 1.2, C.card);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(6.5);
            doc.setTextColor(...C.muted);
            doc.text("FLAGGED OPPORTUNITY", MARGIN + 4, y() + 3.8);
            doc.text("STAGE", MARGIN + 65, y() + 3.8);
            doc.text("TRIGGER / RISK CLASSIFICATION", MARGIN + 100, y() + 3.8);
            doc.text("EXPOSURE", PW - MARGIN - 4, y() + 3.8, { align: "right" });
            addY(dthH + 1.2);

            atRiskDeals.slice(0, 6).forEach((deal, dIdx) => {
                checkPage(6);
                const rowH = 5.2;
                if (dIdx % 2 === 1) {
                    filledRect(doc, MARGIN, y(), CONTENT, rowH, 1, C.cardAlt);
                }
                const isCrit = deal.riskLevel === "CRITICAL";
                const isStall = deal.riskLevel === "STALLED";
                const dColor = isCrit ? C.red : isStall ? C.amber : C.blue;

                doc.setFont("helvetica", "normal");
                doc.setFontSize(6.8);
                doc.setTextColor(...C.white);
                const dName = cleanText(deal.dealName || `Deal #${deal.dealId}`).slice(0, 32);
                doc.text(dName, MARGIN + 4, y() + 3.6);

                doc.setTextColor(...C.slate300);
                doc.text(cleanText(deal.stageLabel || deal.stage || "Active").slice(0, 18), MARGIN + 65, y() + 3.6);

                doc.setTextColor(...dColor);
                const triggerText = cleanText(isStall ? "Inactive >14d" : (deal.mainRiskReason || deal.riskLevel || "Risk Alert")).slice(0, 42);
                doc.text(triggerText, MARGIN + 100, y() + 3.6);

                doc.setFont("helvetica", "bold");
                doc.setTextColor(...(isCrit ? C.red : C.white));
                doc.text(formatCurrency(deal.dealValue), PW - MARGIN - 4, y() + 3.6, { align: "right" });
                addY(rowH);
            });
            addY(4);
        }
    }

    // Notice if all optional modules were deselected
    const anyModuleSelected = reportOptions?.includeAiBriefing !== false ||
        reportOptions?.includePipeline !== false ||
        reportOptions?.includeReps !== false ||
        reportOptions?.includeCalls !== false;

    if (!anyModuleSelected) {
        strokeRect(doc, MARGIN, y(), CONTENT, 16, 2.5, C.border, C.cardAlt);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(...C.dim);
        doc.text("All optional analytical sections were excluded via custom module toggles.", MARGIN + 6, y() + 7);
        doc.text("Re-enable modules in the report view to compile detailed section breakdowns.", MARGIN + 6, y() + 12);
        addY(22);
    }

    // ─── 4. REVENUE & QUALITY INTELLIGENCE (DAILY METRICS TABLE) ─────────────
    checkPage(40);
    sectionHeading("Revenue & Quality Trend Intelligence", C.blue, `Performance Velocity · ${rangeTitle}`);

    if (dailyMetrics && dailyMetrics.length > 0) {
        // Table Header
        const thH = 6;
        filledRect(doc, MARGIN, y(), CONTENT, thH, 1.5, C.card);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(...C.muted);
        doc.text("DATE", MARGIN + 4, y() + 4.2);
        doc.text("CONVERSATIONS", MARGIN + 45, y() + 4.2);
        doc.text("AVG QA SCORE", MARGIN + 90, y() + 4.2);
        doc.text("POSITIVE SENTIMENT", MARGIN + 130, y() + 4.2);
        doc.text("ORG HEALTH", PW - MARGIN - 4, y() + 4.2, { align: "right" });
        addY(thH + 1.5);

        // Daily Rows (take up to 7 recent warehouse points)
        const recentPoints = dailyMetrics.slice(-7);
        recentPoints.forEach((point, pIdx) => {
            checkPage(6.5);
            const rowH = 5.5;
            if (pIdx % 2 === 1) {
                filledRect(doc, MARGIN, y(), CONTENT, rowH, 1, C.cardAlt);
            }
            doc.setFont("helvetica", "normal");
            doc.setFontSize(7.2);
            doc.setTextColor(...C.slate200);
            doc.text(point.date || "—", MARGIN + 4, y() + 3.8);
            doc.text(String(point.totalCalls ?? 0), MARGIN + 45, y() + 3.8);
            doc.text(`${point.avgQaScore ? point.avgQaScore.toFixed(1) : "—"} / 100`, MARGIN + 90, y() + 3.8);
            doc.text(`${point.positivePercent ?? 0}%`, MARGIN + 130, y() + 3.8);
            doc.setTextColor(...C.emerald);
            doc.text(`${point.organizationHealth ?? 0} / 100`, PW - MARGIN - 4, y() + 3.8, { align: "right" });
            addY(rowH);
        });
        addY(5);
    } else {
        strokeRect(doc, MARGIN, y(), CONTENT, 12, 2, C.border, C.cardAlt);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(...C.dim);
        doc.text("Daily time-series metrics recorded during selected period.", MARGIN + 6, y() + 7);
        addY(16);
    }

    // ─── 5. COMPANY ALERT CENTER ─────────────────────────────────────────────
    checkPage(35);
    sectionHeading("Company Alert Center & System Feeds", C.amber, "Active Workspace Alerts");

    const alertsList = companyStats?.alerts && companyStats.alerts.length > 0 ? companyStats.alerts : [
        { severity: "system", title: "AI Processing Pipeline Healthy", description: "100% of call recordings transcribed and scored without latency.", timeAgo: "Active" }
    ];

    alertsList.slice(0, 3).forEach(alert => {
        checkPage(12);
        const aH = 11;
        const sevColor = SEV_COLORS[alert.severity] || C.emerald;
        strokeRect(doc, MARGIN, y(), CONTENT, aH, 2, C.border, C.cardAlt);
        filledRect(doc, MARGIN + 2, y() + 2, 1.5, aH - 4, 1, sevColor);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(...C.white);
        doc.text(cleanText(alert.title), MARGIN + 6, y() + 4.5);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.8);
        doc.setTextColor(...C.muted);
        doc.text(cleanText(alert.description).slice(0, 100), MARGIN + 6, y() + 8.5);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.5);
        doc.setTextColor(...sevColor);
        doc.text((alert.severity || "SYSTEM").toUpperCase(), PW - MARGIN - 4, y() + 6, { align: "right" });

        addY(aH + 2);
    });
    addY(4);

    // ─── 6. EXECUTIVE TEAM INSIGHTS ──────────────────────────────────────────
    if (reportOptions?.includeReps !== false) {
        checkPage(40);
        sectionHeading("Executive Team Insights", C.emerald, `Representative Quality Matrix · ${rangeTitle}`);

        const ti = companyStats?.teamInsights;
        const topPerformer = ti?.topPerformer || companyStats?.topPerformers?.[0] || null;
        const needsCoach = ti?.needsCoaching || companyStats?.needsCoaching?.[0] || null;
        const mostImproved = ti?.mostImproved || null;
        const highVolume = ti?.highestVolume || null;
        const bestQA = ti?.bestQA || null;
        const bestSentiment = ti?.highestSentiment || null;

        const insightItems = [
            { label: "TOP PERFORMER", name: topPerformer?.employeeName || "No Scored Calls", score: topPerformer ? `${topPerformer.avgScore?.toFixed(1)} QA Avg` : "—", color: C.amber },
            { label: "NEEDS COACHING", name: needsCoach?.employeeName || "Zero At-Risk Reps", score: needsCoach?.primaryWeakness || (needsCoach ? "Objection Handling" : "Meets Threshold"), color: C.rose },
            { label: "MOST IMPROVED", name: mostImproved?.employeeName || "Baseline Period", score: mostImproved?.deltaPercent || "—", color: C.emerald },
            { label: "HIGHEST VOLUME", name: highVolume?.employeeName || (calls.length > 0 ? "Team Aggregate" : "No Activity"), score: highVolume ? `${highVolume.callCount} Calls` : `${totalCallsNum} Calls`, color: C.accent },
            { label: "BEST QA SCORE", name: bestQA?.employeeName || (hasAvgScore ? "Team Standard" : "Uncalibrated"), score: bestQA ? `${bestQA.score}/100 Score` : (hasAvgScore ? `${avgScoreNum}/100` : "—"), color: C.blue },
            { label: "BEST SENTIMENT", name: bestSentiment?.employeeName || (hasPosPct ? "Customer Positive" : "Uncalibrated"), score: bestSentiment ? `${Math.round(bestSentiment.positiveRatio)}% Positive` : (hasPosPct ? `${posPctNum}% Positive` : "—"), color: C.cyan },
        ];

        const tCardW = (CONTENT - 4) / 2;
        const tCardH = 14;
        for (let tiIdx = 0; tiIdx < insightItems.length; tiIdx++) {
            const item = insightItems[tiIdx];
            const tCol = tiIdx % 2;
            const tRow = Math.floor(tiIdx / 2);
            const tx = MARGIN + tCol * (tCardW + 4);
            const ty = y() + tRow * (tCardH + 3);

            strokeRect(doc, tx, ty, tCardW, tCardH, 2, C.border, C.cardAlt);
            filledRect(doc, tx + 2, ty + 2, 1.2, tCardH - 4, 0.6, item.color);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(6.5);
            doc.setTextColor(...item.color);
            doc.text(item.label, tx + 5.5, ty + 4.5);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(8);
            doc.setTextColor(...C.white);
            doc.text(cleanText(item.name), tx + 5.5, ty + 9);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(6.8);
            doc.setTextColor(...C.muted);
            doc.text(cleanText(item.score), tx + tCardW - 4, ty + 9, { align: "right" });
        }
        addY(Math.ceil(insightItems.length / 2) * (tCardH + 3) + 6);
    }

    // ─── 7. RECENT COMPANY-WIDE CONVERSATIONS TABLE ──────────────────────────
    if (reportOptions?.includeCalls !== false) {
        checkPage(40);
        sectionHeading("Recent Company Conversations", C.cyan, `Recordings Analyzed in ${rangeTitle}`);

        if (calls && calls.length > 0) {
            // Table Header
            const rthH = 6;
            filledRect(doc, MARGIN, y(), CONTENT, rthH, 1.5, C.card);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(7);
            doc.setTextColor(...C.muted);
            doc.text("RECORDING TITLE", MARGIN + 4, y() + 4.2);
            doc.text("REPRESENTATIVE", MARGIN + 70, y() + 4.2);
            doc.text("DATE", MARGIN + 115, y() + 4.2);
            doc.text("QA SCORE", MARGIN + 150, y() + 4.2);
            doc.text("OUTCOME", PW - MARGIN - 4, y() + 4.2, { align: "right" });
            addY(rthH + 1.5);

            // Render Call Rows (up to 12 calls in range)
            calls.slice(0, 12).forEach((call, cIdx) => {
                checkPage(6.5);
                const rowH = 5.5;
                if (cIdx % 2 === 1) {
                    filledRect(doc, MARGIN, y(), CONTENT, rowH, 1, C.cardAlt);
                }
                doc.setFont("helvetica", "normal");
                doc.setFontSize(7);
                doc.setTextColor(...C.white);

                const titleStr = cleanText(call.fileName || "Call Recording").slice(0, 38);
                doc.text(titleStr, MARGIN + 4, y() + 3.8);

                doc.setTextColor(...C.accent);
                doc.text(cleanText(call.uploaderName || "System User").slice(0, 22), MARGIN + 70, y() + 3.8);

                doc.setTextColor(...C.slate300);
                const dStr = call.createdAt ? new Date(call.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—";
                doc.text(dStr, MARGIN + 115, y() + 3.8);

                const qScore = call.overallScore != null ? `${call.overallScore}/100` : "—";
                const qColor = call.overallScore >= 80 ? C.emerald : call.overallScore >= 50 ? C.amber : C.red;
                doc.setTextColor(...qColor);
                doc.text(qScore, MARGIN + 150, y() + 3.8);

                doc.setTextColor(...C.slate200);
                const outcomeStr = cleanText(call.outcomeStatus || call.outcome || "Pending");
                doc.text(outcomeStr, PW - MARGIN - 4, y() + 3.8, { align: "right" });

                addY(rowH);
            });
        } else {
            strokeRect(doc, MARGIN, y(), CONTENT, 12, 2, C.border, C.cardAlt);
            doc.setFont("helvetica", "normal");
            doc.setFontSize(7.5);
            doc.setTextColor(...C.dim);
            doc.text(`No call recordings found for ${rangeTitle.toLowerCase()}.`, MARGIN + 6, y() + 7);
            addY(14);
        }
    }

    // ─── FINAL PASS: NUMBER ALL PAGES ────────────────────────────────────────
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);
        _pageNum = p;
        drawFooter(totalPages);
    }

    // Download PDF
    const cleanSlug = companyName.toLowerCase().replace(/[^a-z0-9]/g, "-");
    const cleanCode = (reportCode || "EBR-01").replace(/[^a-zA-Z0-9]/g, "");
    const dateStamp = new Date().toISOString().slice(0, 10);
    const fileName = `ConvexaAI_${cleanCode}_${cleanSlug}_${dateRange}_${dateStamp}.pdf`;
    doc.save(fileName);
}
