import User from "../models/User.js";
import { encrypt } from "../utils/crypto.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";

export const saveApiKey = asyncHandler(async (req, res) => {
  const apiKey = String(req.body.apiKey || "").trim();

  if (apiKey.length < 20 || apiKey.length > 200) {
    throw new AppError("Invalid API key.", 400, "INVALID_API_KEY");
  }

  // Gemini se verify karo (key header mein, URL mein nahi, taake logs mein na aaye)
  const check = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models",
    { headers: { "x-goog-api-key": apiKey } }
  );

  if (!check.ok) {
    throw new AppError("Gemini rejected this API key.", 400, "INVALID_API_KEY");
  }

  await User.findByIdAndUpdate(req.user._id, {
    geminiKeyEnc: encrypt(apiKey),
    hasGeminiKey: true
  });

  res.status(200).json({ success: true, message: "API key saved.", hasGeminiKey: true });
});

export const removeApiKey = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, {
    $unset: { geminiKeyEnc: 1 },
    hasGeminiKey: false
  });

  res.status(200).json({ success: true, message: "API key removed.", hasGeminiKey: false });
});