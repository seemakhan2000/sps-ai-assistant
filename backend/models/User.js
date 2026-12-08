import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },

    email: { type: String, required: true, unique: true, lowercase: true, trim: true },

    passwordHash: { type: String, required: true, select: false },

    // pending -> approved / rejected / suspended
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "suspended"],
      default: "pending",
      index: true
    },

    emailVerified: { type: Boolean, default: false },

    theme: { type: String, enum: ["light", "dark"], default: "light" },

    privacyPreferences: {
      saveTranscriptByDefault: { type: Boolean, default: false },
      questionBankContribution: { type: Boolean, default: false }
    },

    // Gemini key (encrypted, kabhi frontend ko nahi jati)
    geminiKeyEnc: { type: String, select: false },
    hasGeminiKey: { type: Boolean, default: false }
  },
  { timestamps: true, versionKey: false }
);

const User = mongoose.model("User", userSchema);

export default User;