import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";


export const protect = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.sps_access_token;

  if (!token) {
    throw new AppError("Authentication required.", 401, "UNAUTHORIZED");
  }

  let decoded;

  try {
    decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    throw new AppError(
      "Your session has expired. Please sign in again.",
      401,
      "INVALID_TOKEN"
    );
  }

  const user = await User.findById(decoded.sub);

  if (!user) {
    throw new AppError("Account not found.", 401, "UNAUTHORIZED");
  }

  req.user = user;
  next();
});

// Sirf admin-approved users
export const requireApproved = (req, res, next) => {
  if (req.user.status !== "approved") {
    return next(
      new AppError("Your account is not approved.", 403, "NOT_APPROVED")
    );
  }
  next();
};

// Approved + Gemini key save ho chuki ho
export const requireGeminiKey = (req, res, next) => {
  if (!req.user.hasGeminiKey) {
    return next(
      new AppError("Gemini API key is required.", 403, "NO_API_KEY")
    );
  }
  next();
};