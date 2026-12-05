import axios from "axios";
import { Router } from "express";
import { ORGAN_REGISTRY, SERVICES } from "../config/services.js";

export const healthRouter = Router();

let cache: { at: number; value: unknown[] } | undefined;

healthRouter.get("/health", async (_req, res) => {
  if (cache && Date.now() - cache.at < 30_000) { res.json(cache.value); return; }
  const value = await Promise.all(ORGAN_REGISTRY.map(async (entry) => {
    if (!entry.enabled) return { organ: entry.id, status: "coming_soon" };
    const service = SERVICES[entry.id];
    if (!service.url) return { organ: entry.id, status: "not_configured" };
    try {
      await axios.get(new URL("/health", service.url).toString(), { timeout: 3000, validateStatus: () => true });
      return { organ: entry.id, status: "up" };
    } catch { return { organ: entry.id, status: "down" }; }
  }));
  cache = { at: Date.now(), value };
  res.json(value);
});
