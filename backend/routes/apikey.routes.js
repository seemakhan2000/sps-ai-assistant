import { Router } from "express";
import { saveApiKey, removeApiKey } from "../controllers/apikey.controller.js";
import { protect, requireApproved } from "../middleware/auth.middleware.js";

const router = Router();

router.put("/", protect, requireApproved, saveApiKey);
router.delete("/", protect, requireApproved, removeApiKey);

export default router;