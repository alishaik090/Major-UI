import { ArrowRight, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { DragDropZone, ErrorAlert, ImagePreview, Loader, OrganDropdown, UploadCard } from "../components/analysis";
import { Button } from "../components/ui/button";
import { routes } from "../config/routes";
import { useAnalysis } from "../hooks/use-analysis";
import type { Organ } from "../types/analysis";
import type { OrganRegistryEntry } from "../types/analysis";
import { apiClient } from "../config/api";

interface AnalysisForm { organ: Organ }

export function DashboardPage() {
  const navigate = useNavigate();
  const { analyze, isSubmitting, error, clearError } = useAnalysis();
  const { watch, setValue, handleSubmit, reset } = useForm<AnalysisForm>({ defaultValues: { organ: "retina" } });
  const organ = watch("organ");
  const [file, setFile] = useState<File>();
  const [imageUrl, setImageUrl] = useState<string>();
  const [validationError, setValidationError] = useState<string>();
  const [organs, setOrgans] = useState<OrganRegistryEntry[]>([]);
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  useEffect(() => {
    let active = true;
    Promise.all([apiClient.get<OrganRegistryEntry[]>("/organs"), apiClient.get<Array<{ organ: string; status: string }>>("/health")])
      .then(([registry, health]) => {
        if (!active) return;
        setOrgans(registry.data);
        setStatuses(Object.fromEntries(health.data.map((item) => [item.organ, item.status])));
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => () => { if (imageUrl) URL.revokeObjectURL(imageUrl); }, [imageUrl]);

  const selectFile = (selected: File) => {
    if (!selected.type.startsWith("image/") && selected.type !== "image/tiff") { setValidationError("Choose a supported image file."); return; }
    if (selected.size > 15 * 1024 * 1024) { setValidationError("Choose an image smaller than 15 MB."); return; }
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setFile(selected);
    setImageUrl(URL.createObjectURL(selected));
    setValidationError(undefined);
    clearError();
  };
  const clearFile = () => { if (imageUrl) URL.revokeObjectURL(imageUrl); setFile(undefined); setImageUrl(undefined); };
  const resetAll = () => { clearFile(); reset({ organ: "retina" }); setValidationError(undefined); clearError(); };
  const submit = handleSubmit(async ({ organ: selectedOrgan }) => {
    if (!file || !imageUrl) { setValidationError("Upload an image before starting analysis."); return; }
    try { const analysis = await analyze(file, selectedOrgan); navigate(routes.result, { state: { fileName: file.name, imageUrl, imageFile: file, analysis } }); } catch { /* The hook exposes the service message. */ }
  });

  const selected = organs.find((entry) => entry.id === organ);
  return <main className="mx-auto max-w-6xl px-5 py-12">
    <div className="max-w-2xl"><p className="text-sm font-bold text-teal-700">Analysis workspace</p><h1 className="mt-2 text-4xl font-black tracking-tight">Prepare an image for review.</h1><p className="mt-3 leading-7 text-slate-600 dark:text-slate-300">Research prototype. Nothing in this product is a diagnosis.</p></div>
    <section className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Available organs">
      {organs.map((entry) => <button key={entry.id} type="button" disabled={!entry.enabled} onClick={() => setValue("organ", entry.id)} className={`rounded-xl border p-4 text-left ${organ === entry.id ? "border-teal-600 ring-2 ring-teal-100" : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"} ${!entry.enabled ? "cursor-not-allowed opacity-60" : ""}`}><span className="flex items-center justify-between"><strong>{entry.label}</strong>{entry.status === "coming_soon" ? <span className="text-xs font-bold text-amber-700">Coming soon</span> : <span className={`h-2.5 w-2.5 rounded-full ${statuses[entry.id] === "up" ? "bg-emerald-500" : statuses[entry.id] === "down" ? "bg-red-600" : "bg-slate-400"}`} title={statuses[entry.id] ?? "Checking"} />}</span><span className="mt-2 block text-xs text-slate-500">{entry.task}</span></button>)}
    </section>
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]"><UploadCard><form onSubmit={submit} className="space-y-5">{!file ? <DragDropZone onFile={selectFile} disabled={isSubmitting} /> : imageUrl ? <ImagePreview file={file} imageUrl={imageUrl} onClear={clearFile} /> : null}<OrganDropdown value={organ} onChange={(next) => setValue("organ", next)} disabled={isSubmitting} entries={organs} />
      {selected && <p className="rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-600 dark:bg-slate-800 dark:text-slate-300"><strong>Input hint:</strong> {selected.inputHint}</p>}
      {(validationError || error) && <ErrorAlert message={validationError ?? error ?? ""} onDismiss={() => { setValidationError(undefined); clearError(); }} />}{isSubmitting && <Loader label={`Sending your ${organ} image. Hosted services may take up to 100 seconds while waking up…`} />}<div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button type="button" variant="secondary" onClick={resetAll} disabled={isSubmitting}><RotateCcw size={16} />Reset</Button><Button type="submit" disabled={isSubmitting || selected?.enabled === false}><ArrowRight size={16} />{isSubmitting ? "Analyzing" : "Analyze image"}</Button></div></form></UploadCard><aside className="space-y-4"><div className="rounded-xl border border-slate-200 bg-white p-5 text-sm leading-6 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"><strong className="block">Before you upload</strong><p className="mt-2">Only use data you are authorized to process. This prototype makes no diagnosis.</p></div><div className="rounded-xl border border-slate-200 bg-white p-5 text-sm dark:border-slate-800 dark:bg-slate-900"><p className="font-bold">Accepted types</p><p className="mt-2 text-slate-500">PNG, JPEG, WebP, TIFF</p><p className="mt-1 text-slate-500">Maximum file size: 15 MB</p></div></aside></div>
  </main>;
}
