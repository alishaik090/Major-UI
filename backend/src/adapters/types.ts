import { z } from "zod";

export const analysisResultSchema = z.object({
  reportId: z.string(),
  organ: z.enum(["retina", "kidney", "brain", "heart"]),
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
  metrics: z.record(z.string(), z.union([z.number(), z.string()])),
  timing: z.object({ totalMs: z.number() }),
  warnings: z.array(z.string()),
  disclaimer: z.string(),
});

export type AnalysisResult = z.infer<typeof analysisResultSchema>;
export interface AdapterContext { fileName: string; width: number; height: number }
export interface Adapter { normalize(raw: unknown, ctx: AdapterContext): AnalysisResult; healthPath: string }
