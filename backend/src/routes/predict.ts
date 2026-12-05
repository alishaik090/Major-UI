import axios from "axios";
import FormData from "form-data";
import { Router } from "express";
import multer from "multer";
import { imageSize } from "image-size";
import { env } from "../config/env.js";
import { isOrgan, SERVICES } from "../config/services.js";
import { HttpError } from "../utils/http-error.js";
import { retinaAdapter } from "../adapters/retina.js";
import { kidneyAdapter } from "../adapters/kidney.js";
import { brainAdapter } from "../adapters/brain.js";
import { heartAdapter } from "../adapters/heart.js";
import type { Adapter } from "../adapters/types.js";

const acceptedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/tiff"]);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadBytes, files: 1 },
  fileFilter: (_req, file, callback) => {
    callback(null, acceptedMimeTypes.has(file.mimetype));
  },
});

export const predictRouter = Router();
const adapters: Record<string, Adapter> = { retina: retinaAdapter, kidney: kidneyAdapter, brain: brainAdapter, heart: heartAdapter };

predictRouter.post("/predict", upload.single("image"), async (req, res, next) => {
  try {
    if (!req.file) throw new HttpError(400, "Please upload a PNG, JPEG, WebP, or TIFF image.", "IMAGE_REQUIRED");

    const organ = String(req.body.organ ?? "").toLowerCase().trim();
    if (!isOrgan(organ)) throw new HttpError(400, "Select a supported organ.", "INVALID_ORGAN");
    if (organ === "heart") throw new HttpError(503, "Heart analysis is not configured yet.", "HEART_NOT_CONFIGURED");

    const service = SERVICES[organ];
    if (!service.url) throw new HttpError(503, "Selected organ service is not connected.", "SERVICE_UNAVAILABLE");

    const form = new FormData();
    form.append("image", req.file.buffer, { filename: req.file.originalname, contentType: req.file.mimetype });
    form.append("organ", organ);

    const downstream = await axios.post(service.url, form, {
      headers: { ...form.getHeaders(), "x-request-id": req.requestId ?? "", ...(service.apiKey ? { "X-API-Key": service.apiKey } : {}) },
      timeout: env.requestTimeoutMs,
      maxBodyLength: env.maxUploadBytes,
      maxContentLength: env.maxUploadBytes,
      validateStatus: () => true,
    });

    if (downstream.status === 503) throw new HttpError(503, `The ${organ} service is offline or still loading.`, "SERVICE_OFFLINE");
    if (downstream.status >= 400) {
      const detail = downstream.data && typeof downstream.data === "object" && "detail" in downstream.data ? String((downstream.data as { detail: unknown }).detail) : "The selected organ service returned an invalid response.";
      throw new HttpError(downstream.status === 404 ? 502 : downstream.status, detail, "INVALID_SERVICE_RESPONSE");
    }
    if (!downstream.data || typeof downstream.data !== "object") {
      throw new HttpError(502, "The selected organ service returned an invalid response.", "INVALID_SERVICE_RESPONSE");
    }

    let width = 0, height = 0;
    try { const dimensions = imageSize(req.file.buffer); width = dimensions.width ?? 0; height = dimensions.height ?? 0; } catch { /* A downstream adapter can reject malformed image output. */ }
    const normalized = adapters[organ].normalize(downstream.data, { fileName: req.file.originalname, width, height });
    res.status(200).json(normalized);
  } catch (error) {
    next(error);
  }
});
