
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const ADMIN_COOKIE = "sps_admin_token";

export const adminCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 8 * 60 * 60 * 1000,
  path: "/",
};

export function adminProtect(req, res, next) {
  const token = req.cookies?.[ADMIN_COOKIE];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Admin authentication required.",
    });
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (decoded.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Admin access denied.",
      });
    }

    req.admin = decoded;

    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Admin session expired. Please login again.",
    });
  }
}
