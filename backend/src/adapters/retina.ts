import { randomUUID } from "node:crypto";
import { z } from "zod";
import { HttpError } from "../utils/http-error.js";
import type { Adapter, AnalysisResult } from "./types.js";

const rawSchema = z.object({
  segmentation_mask: z.string(),
  image_width: z.number(),
  image_height: z.number(),
  processing_time_ms: z.number(),
  model_name: z.string(),
  vessel_pixel_fraction: z.number().optional(),
  mean_vessel_probability: z.number().optional(),
  threshold: z.union([z.number(), z.string()]).optional(),
  flip_agreement: z.number().min(0).max(1).optional(),
});

export const retinaAdapter: Adapter = {
  healthPath: "/health",
  normalize(raw: unknown, ctx): AnalysisResult {
    const parsed = rawSchema.safeParse(raw);
    if (!parsed.success) throw new HttpError(502, `Retina service response is missing or invalid: ${parsed.error.issues[0]?.path.join(".") || "unknown field"}.`, "INVALID_SERVICE_OUTPUT");
    const r = parsed.data;
    let confidence: AnalysisResult["confidence"] = { level: "unavailable", basis: "this service does not report a certainty measure yet" };
    if (typeof r.flip_agreement === "number") {
      confidence = { level: r.flip_agreement >= 0.90 ? "high" : r.flip_agreement >= 0.75 ? "medium" : "low", basis: "agreement between two passes of the model" };
    } else if (typeof r.mean_vessel_probability === "number") {
      const value = r.mean_vessel_probability;
      confidence = { level: value >= 0.85 ? "high" : value >= 0.60 ? "medium" : "low", value, basis: "model output probability, not calibrated" };
    }
    const legend = [{ id: 1, name: "Vessels", color: "#00EB78" }];
    const pixels = Math.round((r.vessel_pixel_fraction ?? 0) * r.image_width * r.image_height);
    return {
      reportId: randomUUID(), organ: "retina", organLabel: "Retina", receivedAt: new Date().toISOString(),
      input: { fileName: ctx.fileName, width: r.image_width, height: r.image_height },
      model: { name: r.model_name, task: "segmentation" },
      finding: { label: "Vessel segmentation completed", severity: "info", summary: "The retinal vessel network was marked on the supplied image." },
      confidence,
      segmentation: { maskPng: r.segmentation_mask, width: r.image_width, height: r.image_height, legend, classes: [{ name: "Vessels", pixels, percent: r.vessel_pixel_fraction ? r.vessel_pixel_fraction * 100 : 0, found: pixels > 50 }] },
      metrics: { "Vessel pixel fraction": r.vessel_pixel_fraction ?? "Not supplied", "Mean vessel probability": r.mean_vessel_probability ?? "Not supplied", "Threshold": r.threshold ?? "Not supplied" },
      timing: { totalMs: r.processing_time_ms }, warnings: [], disclaimer: "Research use only. This result is not a diagnosis.",
    };
  },
};
