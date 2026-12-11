
import User from "../models/User.js";

import { encrypt } from "../utils/crypto.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";

// SAVE USER'S GEMINI API KEY
export const saveApiKey = asyncHandler(async (req, res) => {
  const userId = req.user?._id || req.user?.id;

  if (!userId) {
    throw new AppError(
      "Authentication required.",
      401
    );
  }

  const apiKey = String(req.body?.apiKey || "").trim();

  if (apiKey.length < 20 || apiKey.length > 200) {
    throw new AppError(
      "Invalid API key.",
      400,
      "INVALID_API_KEY"
    );
  }

  // VERIFY USER'S API KEY WITH GEMINI
  let check;

  try {
    check = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models",
      {
        method: "GET",
        headers: {
          "x-goog-api-key": apiKey,
        },
        signal: AbortSignal.timeout(15000),
      }
    );
  } catch (error) {
    throw new AppError(
      "Unable to verify Gemini API key. Please try again.",
      503
    );
  }

  if (!check.ok) {
    throw new AppError(
      "Gemini rejected this API key.",
      400,
      "INVALID_API_KEY"
    );
  }

  // ENCRYPT AND SAVE IN MONGODB
  const encryptedKey = encrypt(apiKey);

  await User.findByIdAndUpdate(
    userId,
    {
      $set: {
        geminiKeyEnc: encryptedKey,
        hasGeminiKey: true,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );

  return res.status(200).json({
    success: true,
    message: "Gemini API key saved successfully.",
    hasGeminiKey: true,
  });
});

// REMOVE USER'S GEMINI API KEY
export const removeApiKey = asyncHandler(async (req, res) => {
  const userId = req.user?._id || req.user?.id;

  if (!userId) {
    throw new AppError(
      "Authentication required.",
      401
    );
  }

  await User.findByIdAndUpdate(
    userId,
    {
      $unset: {
        geminiKeyEnc: 1,
      },
      $set: {
        hasGeminiKey: false,
      },
    }
  );

  return res.status(200).json({
    success: true,
    message: "Gemini API key removed successfully.",
    hasGeminiKey: false,
  });
});
