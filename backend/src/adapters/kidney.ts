import { randomUUID } from "node:crypto";
import { z } from "zod";
import { HttpError } from "../utils/http-error.js";
import type { Adapter, AnalysisResult } from "./types.js";

const rawSchema = z.object({
  overlay_png: z.string().optional(),
  mask_png: z.string(),
  classes: z.object({ kidney: z.union([z.number(), z.string()]), tumor: z.union([z.number(), z.string()]), cyst: z.union([z.number(), z.string()]) }),
  processing_time: z.string(),
  model_name: z.string(),
  flip_agreement: z.number().min(0).max(1).optional(),
  disclaimer: z.string().optional(),
});

export const kidneyAdapter: Adapter = {
  healthPath: "/health",
  normalize(raw: unknown, ctx): AnalysisResult {
    const parsed = rawSchema.safeParse(raw);
    if (!parsed.success) throw new HttpError(502, `Kidney service response is missing or invalid: ${parsed.error.issues[0]?.path.join(".") || "unknown field"}.`, "INVALID_SERVICE_OUTPUT");
    const r = parsed.data;
    const pixels = { kidney: Number(r.classes.kidney), tumor: Number(r.classes.tumor), cyst: Number(r.classes.cyst) };
    const kidney = pixels.kidney > 50, tumor = pixels.tumor > 50, cyst = pixels.cyst > 50;
    let label = "No kidney region found on this slice", severity: "info" | "none" | "attention" = "info";
    if (kidney && tumor && cyst) label = "Possible tumor and cyst regions detected", severity = "attention";
    else if (tumor && cyst) label = "Possible tumor and cyst regions detected", severity = "attention";
    else if (tumor) label = "Possible tumor region detected", severity = "attention";
    else if (cyst) label = "Possible cyst region detected", severity = "attention";
    else if (kidney) label = "Kidney segmented; no tumor or cyst region found", severity = "none";
    const warnings: string[] = [];
    if (!kidney) warnings.push("Slice may not contain a kidney or may not be windowed correctly");
    if (cyst) warnings.push("Cyst predictions are the least reliable part of this model");
    let confidence: AnalysisResult["confidence"] = { level: "unavailable", basis: "this service does not report a certainty measure yet" };
    if (typeof r.flip_agreement === "number") {
      confidence = { level: r.flip_agreement >= 0.90 ? "high" : r.flip_agreement >= 0.75 ? "medium" : "low", basis: "agreement between two passes of the model" };
    }
    const total = ctx.width * ctx.height || 65536;
    const legend = [{ id: 1, name: "Kidney", color: "#1FB5E8" }, { id: 2, name: "Tumor", color: "#FFD400" }, { id: 3, name: "Cyst", color: "#E8212A" }];
    const timeMatch = r.processing_time.match(/([\d.]+)/);
    const ms = timeMatch ? Number(timeMatch[1]) * 1000 : 0;
    return {
      reportId: randomUUID(), organ: "kidney", organLabel: "Kidney", receivedAt: new Date().toISOString(),
      input: { fileName: ctx.fileName, width: ctx.width, height: ctx.height },
      model: { name: r.model_name, task: "segmentation" }, finding: { label, severity, summary: label },
      confidence, segmentation: { maskPng: r.mask_png, overlayPng: r.overlay_png, width: 256, height: 256, legend,
        classes: [{ name: "Kidney", pixels: pixels.kidney, percent: pixels.kidney / total * 100, found: kidney }, { name: "Tumor", pixels: pixels.tumor, percent: pixels.tumor / total * 100, found: tumor }, { name: "Cyst", pixels: pixels.cyst, percent: pixels.cyst / total * 100, found: cyst }] },
      metrics: { ...pixels }, timing: { totalMs: ms }, warnings,
      disclaimer: r.disclaimer ?? "Research use only. This result is not a diagnosis.",
    };
  },
};
