import { z } from "zod";
import { HttpError } from "../utils/http-error.js";
import type { Adapter, AnalysisResult } from "./types.js";

export const brainAdapter: Adapter = {
  healthPath: "/health",
  normalize(raw: unknown, _ctx): AnalysisResult {
    const parsed = z.object({ reportId: z.string(), organ: z.literal("brain"), organLabel: z.string(), receivedAt: z.string(), input: z.object({ fileName: z.string(), width: z.number(), height: z.number() }), model: z.any(), finding: z.any(), confidence: z.any(), metrics: z.record(z.string(), z.any()), timing: z.object({ totalMs: z.number() }), warnings: z.array(z.string()), disclaimer: z.string() }).safeParse(raw);
    if (!parsed.success) throw new HttpError(502, "Brain service output not recognised.", "INVALID_SERVICE_OUTPUT");
    return raw as AnalysisResult;
  },
};
