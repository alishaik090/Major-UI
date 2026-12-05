import { z } from "zod";

export const organSchema = z.enum(["retina", "kidney", "brain", "heart"]);
export type Organ = z.infer<typeof organSchema>;

export const organRegistrySchema = z.object({
  id: organSchema,
  label: z.string(),
  enabled: z.boolean(),
  status: z.enum(["ready", "coming_soon"]),
  envVar: z.string(),
  task: z.string(),
  inputHint: z.string(),
});
export type OrganRegistryEntry = z.infer<typeof organRegistrySchema>;

export const analysisResultSchema = z.object({
  reportId: z.string(),
  organ: organSchema,
  organLabel: z.string(),
  receivedAt: z.string(),
  input: z.object({ fileName: z.string(), width: z.number(), height: z.number() }),
  model: z.object({ name: z.string(), version: z.string().optional(), task: z.enum(["segmentation", "classification", "both"]) }),
  finding: z.object({ label: z.string(), severity: z.enum(["none", "info", "attention"]), summary: z.string() }),
  confidence: z.object({ level: z.enum(["low", "medium", "high", "unavailable"]), value: z.number().min(0).max(1).optional(), basis: z.string() }),
  segmentation: z.object({
    maskPng: z.string(),
    overlayPng: z.string().optional(),
    width: z.number(),
    height: z.number(),
    legend: z.array(z.object({ id: z.number(), name: z.string(), color: z.string() })),
    classes: z.array(z.object({ name: z.string(), pixels: z.number(), percent: z.number(), found: z.boolean() })),
  }).optional(),
  xai: z.object({
    method: z.string(),
    heatmapPng: z.string(),
    overlayPng: z.string().optional(),
    regions: z.array(z.object({ name: z.string(), share: z.number() })),
    summary: z.string(),
    caveats: z.array(z.string()),
  }).optional(),
  metrics: z.record(z.string(), z.union([z.number(), z.string()])),
  timing: z.object({ totalMs: z.number() }),
  warnings: z.array(z.string()),
  disclaimer: z.string(),
});
export type AnalysisResult = z.infer<typeof analysisResultSchema>;

export const reportNarrativeSchema = z.object({
  plainSummary: z.string(),
  whatTheModelNoticed: z.string(),
  howSure: z.string(),
  generalPrecautions: z.array(z.object({ text: z.string(), sourceId: z.string() })),
  whenToSeeADoctor: z.array(z.string()),
  limitations: z.array(z.string()),
  disclaimer: z.string(),
  source: z.enum(["groq", "ollama", "fallback"]),
});
export type ReportNarrative = z.infer<typeof reportNarrativeSchema>;

export interface AnalysisSnapshot {
  fileName: string;
  imageUrl: string;
  imageFile?: File;
  analysis: AnalysisResult;
  sampleData?: boolean;
}
