
import express from "express";

import {
  loginAdmin,
  logoutAdmin,
  adminMe,
  getStats,
  getUsers,
  updateUserStatus,
   deleteUser,
} from "../controllers/adminController.js";

import { adminProtect } from "../middleware/adminAuth.js";

const router = express.Router();

// Public routes
router.post("/login", loginAdmin);

// Protected routes
router.use(adminProtect);

router.get("/me", adminMe);
router.post("/logout", logoutAdmin);
router.get("/stats", getStats);
router.get("/users", getUsers);
router.patch("/users/:id/status", updateUserStatus);
router.delete("/users/:id", deleteUser);

export default router;
