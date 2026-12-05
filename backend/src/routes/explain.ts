import axios from "axios";
import FormData from "form-data";
import multer from "multer";
import { Router } from "express";
import { env } from "../config/env.js";
import { isOrgan, SERVICES } from "../config/services.js";
import { HttpError } from "../utils/http-error.js";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.maxUploadBytes, files: 1 } });
export const explainRouter = Router();
explainRouter.post("/explain", upload.single("image"), async (req, res, next) => {
  try {
    if (!req.file) throw new HttpError(400, "Please upload an image.", "IMAGE_REQUIRED");
    const organ = String(req.body.organ ?? "").toLowerCase();
    if (!isOrgan(organ) || organ === "heart") throw new HttpError(503, "Explanations are not available for this organ.", "EXPLAIN_UNAVAILABLE");
    const service = SERVICES[organ];
    if (!service.url) throw new HttpError(503, `The ${organ} service is offline or still loading.`, "SERVICE_OFFLINE");
    const form = new FormData();
    form.append("image", req.file.buffer, { filename: req.file.originalname, contentType: req.file.mimetype });
    const base = new URL(service.url);
    const response = await axios.post(`${base.origin}/explain`, form, { headers: { ...form.getHeaders(), ...(service.apiKey ? { "X-API-Key": service.apiKey } : {}) }, timeout: env.requestTimeoutMs, validateStatus: () => true });
    if (response.status === 404) { res.json({ xai: null, reason: "not_available" }); return; }
    if (response.status >= 400) throw new HttpError(502, response.data?.detail ?? "The explanation service returned an invalid response.", "EXPLAIN_ERROR");
    res.json({ xai: response.data });
  } catch (error) { next(error); }
});
