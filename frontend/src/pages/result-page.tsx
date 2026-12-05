import { Download, FileJson, LoaderCircle, RefreshCw } from "lucide-react";
import { jsPDF } from "jspdf";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { apiClient } from "../config/api";
import { routes } from "../config/routes";
import { reportNarrativeSchema, type AnalysisResult, type ReportNarrative, type AnalysisSnapshot } from "../types/analysis";

function sourceFromBase64(value: string) {
  return /^data:image\//.test(value) ? value : `data:image/png;base64,${value}`;
}

function Viewer({ snapshot, analysis }: { snapshot: AnalysisSnapshot; analysis: AnalysisResult }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [opacity, setOpacity] = useState(55);
  const [showMask, setShowMask] = useState(true);
  const [outline, setOutline] = useState(false);
  const [compare, setCompare] = useState(100);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const original = new Image();
    original.onload = () => {
      canvas.width = original.naturalWidth;
      canvas.height = original.naturalHeight;
      context.imageSmoothingEnabled = false;
      context.drawImage(original, 0, 0, canvas.width, canvas.height);
      if (showMask && analysis.segmentation?.maskPng) {
        const mask = new Image();
        mask.onload = () => {
          const maskCanvas = document.createElement("canvas");
          maskCanvas.width = analysis.segmentation?.width ?? canvas.width;
          maskCanvas.height = analysis.segmentation?.height ?? canvas.height;
          const maskContext = maskCanvas.getContext("2d");
          if (!maskContext) return;
          maskContext.imageSmoothingEnabled = false;
          maskContext.drawImage(mask, 0, 0, maskCanvas.width, maskCanvas.height);
          context.save();
          context.globalAlpha = opacity / 100;
          if (outline) context.globalCompositeOperation = "source-over";
          context.drawImage(maskCanvas, 0, 0, canvas.width, canvas.height);
          context.restore();
        };
        mask.src = sourceFromBase64(analysis.segmentation.maskPng);
      }
    };
    original.src = snapshot.imageUrl;
  }, [snapshot.imageUrl, analysis, opacity, showMask, outline, compare]);

  return <article className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
    <div className="bg-slate-950 p-3"><canvas ref={canvasRef} className="mx-auto max-h-[70vh] max-w-full object-contain" style={{ clipPath: `inset(0 ${100 - compare}% 0 0)` }} aria-label={`Overlay of ${analysis.organLabel} segmentation aligned to the original image`} /></div>
    <div className="grid gap-3 p-4 text-sm sm:grid-cols-2">
      <label>Overlay opacity <input type="range" min="0" max="100" value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} className="block w-full" /></label>
      <label>Before / after <input type="range" min="0" max="100" value={compare} onChange={(event) => setCompare(Number(event.target.value))} className="block w-full" /></label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={showMask} onChange={(event) => setShowMask(event.target.checked)} /> Show segmentation</label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={outline} onChange={(event) => setOutline(event.target.checked)} /> Outline mode</label>
    </div>
  </article>;
}

export function ResultPage() {
  const location = useLocation();
  const snapshot = location.state as AnalysisSnapshot | null;
  if (!snapshot?.analysis) return <main className="mx-auto min-h-[60vh] max-w-xl px-5 py-20 text-center"><h1 className="text-2xl font-bold">No analysis result is open.</h1><Link className="mt-5 inline-block rounded-xl bg-teal-700 px-4 py-2.5 font-bold text-white" to={routes.dashboard}>Open analysis</Link></main>;
  return <ResultReport snapshot={snapshot} />;
}

function ResultReport({ snapshot }: { snapshot: AnalysisSnapshot }) {
  const analysis = snapshot.analysis;
  const [xai, setXai] = useState<AnalysisResult["xai"] | null | undefined>(undefined);
  const [xaiError, setXaiError] = useState<string>();
  const [narrative, setNarrative] = useState<ReportNarrative>();
  const [narrativeLoading, setNarrativeLoading] = useState(true);

  const explain = async () => {
    setXai(undefined); setXaiError(undefined);
    if (!snapshot.imageFile) { setXai(null); return; }
    const body = new FormData(); body.append("image", snapshot.imageFile); body.append("organ", analysis.organ);
    try {
      const response = await apiClient.post<{ xai: AnalysisResult["xai"] | null }>("explain", body);
      setXai(response.data.xai);
    } catch (error) { setXaiError(error instanceof Error ? error.message : "The explanation could not be loaded."); }
  };

  useEffect(() => {
    void explain();
    const body = { ...analysis }; delete (body as Partial<AnalysisResult>).segmentation; delete (body as Partial<AnalysisResult>).xai;
    apiClient.post<unknown>("report", body).then(({ data }) => setNarrative(reportNarrativeSchema.parse(data))).catch(() => setNarrative({
      plainSummary: analysis.finding.summary, whatTheModelNoticed: analysis.finding.label, howSure: `${analysis.confidence.level}. ${analysis.confidence.basis}`,
      generalPrecautions: [], whenToSeeADoctor: ["Discuss unexpected or concerning findings with a qualified healthcare professional."],
      limitations: ["This is a research prototype and not a diagnosis.", "The model result should not be used alone for medical decisions."],
      disclaimer: "Research use only. This result is not a diagnosis.", source: "fallback",
    })).finally(() => setNarrativeLoading(false));
  }, []);

  const downloadJson = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(analysis, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `medscope-${analysis.organ}-${analysis.reportId.slice(0, 8)}.json`; anchor.click(); URL.revokeObjectURL(url);
  };
  const downloadPdf = () => {
    const pdf = new jsPDF(); pdf.setFontSize(18); pdf.text("MedScope AI analysis report", 12, 18);
    pdf.setFontSize(10); pdf.text(`Report ID: ${analysis.reportId}`, 12, 28); pdf.text(`Organ: ${analysis.organLabel} | Research use only, not a diagnosis`, 12, 35);
    pdf.text(`Finding: ${analysis.finding.label}`, 12, 45); pdf.text(`Confidence: ${analysis.confidence.level} - ${analysis.confidence.basis}`, 12, 52);
    let y = 62;
    for (const warning of analysis.warnings) { pdf.text(`Warning: ${warning}`, 12, y); y += 7; }
    if (narrative) { pdf.text("Plain-English summary", 12, y); y += 7; pdf.text(narrative.plainSummary, 12, y, { maxWidth: 180 }); y += 15; }
    pdf.text(analysis.disclaimer, 12, 280, { maxWidth: 180 }); pdf.save(`medscope-${analysis.organ}-${analysis.reportId.slice(0, 8)}.pdf`);
  };

  const shortId = analysis.reportId.slice(0, 8);
  return <main className="mx-auto max-w-7xl px-5 py-8">
    {snapshot.sampleData && <div className="mb-4 rounded-lg bg-amber-100 px-3 py-2 text-sm font-bold text-amber-900">Sample data</div>}
    <header className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center"><div><p className="text-sm font-bold text-teal-700">{analysis.organLabel} report · {shortId}</p><h1 className="mt-1 text-2xl font-black">Analysis review</h1></div><div className="flex flex-wrap gap-2"><button onClick={downloadPdf} className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3 py-2 text-sm font-bold text-white"><Download size={16} />Download report (PDF)</button><button onClick={downloadJson} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold"><FileJson size={16} />Download data (JSON)</button><Link to={routes.dashboard} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold">New analysis</Link></div></div>
      <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">Research use only, not a diagnosis. <span className="ml-2">{new Date(analysis.receivedAt).toLocaleString()} · {analysis.model.name}</span></p>
      <p className="mt-2 border-t border-slate-100 pt-2 text-sm text-slate-500 dark:border-slate-800">{analysis.disclaimer}</p>
    </header>
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        <section><h2 className="mb-3 text-lg font-bold">Overlay</h2><Viewer snapshot={snapshot} analysis={analysis} /></section>
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><h2 className="text-lg font-bold">Segmentation</h2><p className="mt-1 text-sm text-slate-500">These coloured regions are where the model marked each structure.</p>{analysis.segmentation && <><div className="mt-4 flex flex-wrap gap-3">{analysis.segmentation.legend.map((item) => <span key={item.id} className="text-sm"><span className="mr-2 inline-block h-3 w-3 rounded-sm" style={{ background: item.color }} />{item.name}</span>)}</div><table className="mt-4 w-full text-left text-sm"><thead><tr className="border-b"><th className="py-2">Class</th><th>Found</th><th>Pixels</th><th>Percent</th></tr></thead><tbody>{analysis.segmentation.classes.map((item) => <tr key={item.name} className="border-b dark:border-slate-800"><td className="py-2">{item.name}</td><td>{item.found ? "Yes" : "No"}</td><td>{item.pixels}</td><td>{item.percent.toFixed(2)}%</td></tr>)}</tbody></table></>}</section>
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><h2 className="text-lg font-bold">Explainability</h2>{xai === undefined && <div className="mt-3 flex items-center gap-2 text-sm text-slate-500"><LoaderCircle className="animate-spin" size={18} />Loading explanation…</div>}{xai === null && <p className="mt-3 text-sm text-slate-500">Explanations are not enabled for this model yet.</p>}{xaiError && <div className="mt-3 text-sm text-red-700">{xaiError}<button onClick={explain} className="ml-3 inline-flex items-center gap-1 font-bold"><RefreshCw size={14} />Retry</button></div>}{xai && <><p className="mt-2 text-sm font-bold">{xai.method}</p><p className="mt-1 text-sm text-slate-500">Brighter areas influenced the model&apos;s output more.</p><p className="mt-3 text-sm">{xai.summary}</p><p className="mt-3 text-xs text-slate-500">A heatmap shows what influenced the model, not the cause of any condition</p></>}</section>
      </div>
      <aside className="space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><p className="text-sm font-bold text-slate-500">Finding</p><h2 className="mt-2 text-xl font-black">{analysis.finding.label}</h2><p className="mt-2 text-sm leading-6">{analysis.finding.summary}</p><span className={`mt-4 inline-block rounded-full px-2 py-1 text-xs font-bold ${analysis.finding.severity === "attention" ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-700"}`}>{analysis.finding.severity}</span>{analysis.organ === "retina" && <p className="mt-4 border-t pt-4 text-sm">Disease prediction not available for retina yet</p>}<div className="mt-5"><p className="text-sm font-bold">Confidence: {analysis.confidence.level}</p>{analysis.confidence.value !== undefined && <p className="text-sm">Model output: {Math.round(analysis.confidence.value * 100)}%</p>}<p className="mt-2 text-xs leading-5 text-slate-500">{analysis.confidence.basis}</p></div>{analysis.warnings.length > 0 && <ul className="mt-4 list-disc pl-5 text-sm text-amber-800">{analysis.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>}</section>
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center justify-between"><h2 className="text-lg font-bold">Plain English</h2>{narrative && <span className="text-xs font-bold text-slate-500">{narrative.source === "fallback" ? "Template text" : narrative.source}</span>}</div>{narrativeLoading ? <p className="mt-3 text-sm text-slate-500">Preparing report text…</p> : narrative && <div className="mt-3 space-y-4 text-sm leading-6"><p><strong>Summary:</strong> {narrative.plainSummary}</p><p><strong>What the model noticed:</strong> {narrative.whatTheModelNoticed}</p><p><strong>How sure:</strong> {narrative.howSure}</p><p><strong>Limitations:</strong> {narrative.limitations.join(" ")}</p><p className="border-t pt-3 text-xs text-slate-500">{narrative.disclaimer}</p></div>}</section>
      </aside>
    </div>
  </main>;
}
