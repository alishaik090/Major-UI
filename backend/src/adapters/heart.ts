import { HttpError } from "../utils/http-error.js";
import type { Adapter, AnalysisResult } from "./types.js";

export class NotConfiguredError extends HttpError {
  constructor() { super(503, "Heart analysis is not configured yet.", "HEART_NOT_CONFIGURED"); }
}
export const heartAdapter: Adapter = {
  healthPath: "/health",
  normalize(_raw: unknown, _ctx): AnalysisResult { throw new NotConfiguredError(); },
};
