import { Router } from "express";
import { z } from "zod";
import { HttpError } from "../utils/http-error.js";

const resultSchema = z.record(z.string(), z.unknown());
export const reportRouter = Router();

reportRouter.post("/report", async (req, res, next) => {
  try {
    const parsed = resultSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "The analysis result is invalid.", "INVALID_RESULT");
    const result = parsed.data;
    const finding = (result.finding as { label?: string; summary?: string } | undefined);
    const confidence = (result.confidence as { level?: string; basis?: string } | undefined);
    res.json({
      plainSummary: finding?.summary ?? "The model produced a result for review.",
      whatTheModelNoticed: finding?.label ?? "No finding summary was supplied.",
      howSure: `${confidence?.level ?? "unavailable"} certainty. ${confidence?.basis ?? "Certainty was not reported."}`,
      generalPrecautions: [],
      whenToSeeADoctor: ["Discuss unexpected or concerning findings with a qualified healthcare professional."],
      limitations: ["This is a research prototype and not a diagnosis.", "The model result should not be used alone for medical decisions."],
      disclaimer: "Research use only. This result is not a diagnosis.",
      source: "fallback",
    });
  } catch (error) { next(error); }
});
