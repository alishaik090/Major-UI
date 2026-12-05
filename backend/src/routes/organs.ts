import { Router } from "express";
import { ORGAN_REGISTRY } from "../config/services.js";

export const organsRouter = Router();
organsRouter.get("/organs", (_req, res) => res.json(ORGAN_REGISTRY));
