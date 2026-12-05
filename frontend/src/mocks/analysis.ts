import { randomUUID } from "../lib/random";
import type { AnalysisResult, Organ } from "../types/analysis";

export function createMockAnalysis(organ: Organ, fileName: string): AnalysisResult {
  const now = new Date().toISOString();
  const base = {
    reportId: randomUUID(), organ, organLabel: organ.charAt(0).toUpperCase() + organ.slice(1), receivedAt: now,
    input: { fileName, width: 512, height: 512 },
    model: { name: "Sample segmentation model", task: "segmentation" as const },
    confidence: { level: "medium" as const, basis: "agreement between two passes of the model" },
    metrics: { "Sample pixels": 1200 }, timing: { totalMs: 420 }, warnings: [],
    disclaimer: "Research use only. This result is not a diagnosis.",
  };
  if (organ === "retina") return {
    ...base,
    finding: { label: "Vessel segmentation completed", severity: "info", summary: "The retinal vessel network was marked on the supplied image." },
    segmentation: { maskPng: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", width: 512, height: 512, legend: [{ id: 1, name: "Vessels", color: "#00EB78" }], classes: [{ name: "Vessels", pixels: 1200, percent: 0.46, found: true }] },
  };
  if (organ === "kidney") return {
    ...base, finding: { label: "Possible tumor region detected", severity: "attention", summary: "A possible tumor region was marked on this axial slice." },
    confidence: { level: "medium", basis: "agreement between two passes of the model" },
    segmentation: { maskPng: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", width: 256, height: 256, legend: [{ id: 1, name: "Kidney", color: "#1FB5E8" }, { id: 2, name: "Tumor", color: "#FFD400" }, { id: 3, name: "Cyst", color: "#E8212A" }], classes: [{ name: "Kidney", pixels: 2200, percent: 3.35, found: true }, { name: "Tumor", pixels: 180, percent: 0.27, found: true }, { name: "Cyst", pixels: 20, percent: 0.03, found: false }] },
    warnings: ["Cyst predictions are the least reliable part of this model"],
  };
  return { ...base, finding: { label: organ === "brain" ? "Sample brain segmentation" : "Service not configured", severity: "info", summary: "This is sample data. No diagnosis is provided." } };
}
