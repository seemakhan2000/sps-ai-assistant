
import { GoogleGenAI } from "@google/genai";
import mongoose from "mongoose";

import User from "../models/User.js";
import Session from "../models/Session.js";

import {
  Answer,
  TranscriptLine,
} from "../models/Answer.model.js";

import { decrypt } from "../utils/crypto.js";

// GEMINI MODEL CONFIGURATION
// API key is NEVER loaded from .env.
const AI_MODEL =
  process.env.DEFAULT_AI_MODEL || "gemini-2.5-flash";

const ALLOWED_LANGUAGES = new Set([
  "en",
  "es",
  "fr",
  "de",
  "ar",
  "ur",
  "ur-roman",
]);

// ANSWER FORMAT RULES
const FORMAT_RULES = {
  bullet_points: "Answer in short, clear bullet points.",

  script_bullets:
    "Answer in bullet points where each bullet is a complete sentence the user can say aloud.",

  full_script:
    "Answer as a complete, natural script the user can read aloud word for word.",
};

// AUTHENTICATION HELPERS
function getUserId(req) {
  return req.user?._id || req.user?.id || req.user?.userId;
}

// GET USER'S OWN GEMINI API KEY
async function getUserGeminiAI(userId) {
  const user = await User.findById(userId)
    .select("+geminiKeyEnc")
    .lean();

  if (!user || !user.hasGeminiKey || !user.geminiKeyEnc) {
    const error = new Error(
      "Please add your Gemini API key in Settings to use AI features."
    );

    error.statusCode = 403;
    throw error;
  }

  let apiKey;

  try {
    apiKey = decrypt(user.geminiKeyEnc);
  } catch (err) {
    console.error("Gemini API key decryption failed:", err);

    const error = new Error(
      "Unable to access your saved Gemini API key. Please add it again."
    );

    error.statusCode = 500;
    throw error;
  }

  if (!apiKey || typeof apiKey !== "string") {
    const error = new Error(
      "Your saved Gemini API key is invalid. Please add it again."
    );

    error.statusCode = 403;
    throw error;
  }

  return new GoogleGenAI({
    apiKey,
  });
}

// RETRY GEMINI REQUEST ON TEMPORARY ERRORS
async function generateContentWithRetry(ai, request) {
  const maxRetries = 2;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await ai.models.generateContent(request);
    } catch (error) {
      const status = Number(error.status || error.statusCode);

      const retryableStatuses = [
        408, 429, 500, 502, 503, 504, 529
      ];

      if (
        !retryableStatuses.includes(status) ||
        attempt === maxRetries
      ) {
        throw error;
      }

      const delay =
        1000 * Math.pow(2, attempt) +
        Math.floor(Math.random() * 500);

      console.warn(
        `Gemini temporary error ${status}. Retry ${attempt + 1}/${maxRetries} after ${delay}ms.`
      );

      await new Promise((resolve) =>
        setTimeout(resolve, delay)
      );
    }
  }
}

// FIND USER'S OWN SESSION
async function findOwnedSession(req) {
  const userId = getUserId(req);

  if (!userId) {
    const error = new Error("User authentication required.");
    error.statusCode = 401;
    throw error;
  }

  const sessionId = req.params.sessionId;

  if (!mongoose.Types.ObjectId.isValid(sessionId)) {
    const error = new Error("Invalid session ID.");
    error.statusCode = 400;
    throw error;
  }

  const session = await Session.findOne({
    _id: sessionId,
    userId,
  });

  if (!session) {
    const error = new Error("Session not found.");
    error.statusCode = 404;
    throw error;
  }

  return session;
}

// SYSTEM PROMPT
function buildSystemPrompt(session) {
  const parts = [
    "You are SPS AI Assistant, a real-time AI assistant helping the user during a live call.",
    "Give a direct, accurate and useful answer immediately.",
    "Do not include unnecessary introductions or preambles.",
    "Keep answers concise unless detailed information is required.",

    FORMAT_RULES[session.answerFormat] ||
      FORMAT_RULES.bullet_points,

    session.language === "ur-roman"
      ? "Reply in Roman Urdu (Urdu written in English letters), not Urdu script. Keep technical terms in English."
      : `Reply in this language code: ${session.language || "en"}.`,
  ];

  if (
    session.mode === "interview" ||
    session.mode === "mock"
  ) {
    parts.push(
      `The user is in a ${session.mode} interview for the role "${session.role || ""}" at "${session.company || ""}".`
    );

    if (session.jobDescription) {
      parts.push(
        `Job description:\n${session.jobDescription}`
      );
    }
  }

  if (session.reviewMode) {
    parts.push(
      "The call has already ended. The user is reviewing it afterwards. " +
        "Answer using the call transcript provided and mention what was actually said. " +
        "If the transcript is empty, say that no call was recorded."
    );
  }

  if (session.instructions) {
    parts.push(
      `Additional instructions from the user:\n${session.instructions}`
    );
  }

  return parts.join("\n\n");
}

// IMAGE PARSER
function parseImage(dataUrl) {
  if (typeof dataUrl !== "string") {
    return null;
  }

  const match =
    /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i.exec(
      dataUrl
    );

  if (!match) {
    return null;
  }

  return {
    mimeType: match[1],
    data: match[2],
  };
}

// POST /sessions/:sessionId/answers
export async function askAnswer(req, res) {
  try {
    const session = await findOwnedSession(req);
    const userId = getUserId(req);

    // ONLY THE LOGGED-IN USER'S GEMINI KEY
    const ai = await getUserGeminiAI(userId);

    const {
      question,
      transcript = "",
      image,
      language,
      mode,
    } = req.body || {};

    if (
      typeof question !== "string" ||
      !question.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Question is required.",
      });
    }

    if (question.length > 4000) {
      return res.status(400).json({
        success: false,
        message: "Question must not exceed 4000 characters.",
      });
    }

    const imagePart = image ? parseImage(image) : null;

    if (image && !imagePart) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid image. Only JPEG, PNG and WebP screenshots are supported.",
      });
    }

    const answerLanguage = ALLOWED_LANGUAGES.has(language)
      ? language
      : session.language || "en";

    const isReview = mode === "review";

    let conversation = String(transcript || "");

    if (isReview && !conversation.trim()) {
      const saved = await TranscriptLine.find({
        sessionId: session._id,
        userId,
      })
        .sort({ createdAt: -1 })
        .limit(300)
        .select("text")
        .lean();

      conversation = saved
        .reverse()
        .map((d) => d.text)
        .join("\n");
    }

    const parts = [
      {
        text:
          (conversation
            ? `${
                isReview
                  ? "Call transcript"
                  : "Recent conversation"
              }:\n${conversation.slice(
                isReview ? -12000 : -6000
              )}\n\n`
            : "") + `Question:\n${question.trim()}`,
      },
    ];

    if (imagePart) {
      parts.push({
        inlineData: imagePart,
      });
    }

    const startedAt = Date.now();

    // GEMINI REQUEST WITH AUTOMATIC RETRIES
    const response = await generateContentWithRetry(ai, {
      model: AI_MODEL,

      contents: [
        {
          role: "user",
          parts,
        },
      ],

      config: {
        systemInstruction: buildSystemPrompt({
          ...session.toObject(),
          language: answerLanguage,
          reviewMode: isReview,
        }),

        temperature: 0.4,
      },
    });

    const answerText = (response.text || "").trim();

    if (!answerText) {
      return res.status(502).json({
        success: false,
        message: "Gemini returned an empty answer.",
      });
    }

    const saved = await Answer.create({
      sessionId: session._id,
      userId,
      question: question.trim(),
      answer: answerText,
      source: imagePart ? "screenshot" : "manual",
      hasImage: Boolean(imagePart),
      model: AI_MODEL,
      language: answerLanguage,
      latencyMs: Date.now() - startedAt,
    });

    return res.status(200).json({
      success: true,
      id: saved._id,
      answer: answerText,
      source: saved.source,
      model: AI_MODEL,
      latencyMs: saved.latencyMs,
    });
  } catch (error) {
    console.error("askAnswer failed:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : error.status === 503 || error.status === 429
          ? "Gemini is temporarily busy. Please try again shortly."
          : "Unable to generate an answer right now.",
    });
  }
}

// GET /sessions/:sessionId/answers
export async function listAnswers(req, res) {
  try {
    const session = await findOwnedSession(req);
    const userId = getUserId(req);

    const answers = await Answer.find({
      sessionId: session._id,
      userId,
    })
      .sort({ createdAt: 1 })
      .select(
        "question answer source hasImage createdAt model language latencyMs"
      )
      .lean();

    return res.status(200).json({
      success: true,
      answers,
    });
  } catch (error) {
    console.error("listAnswers failed:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to load answers.",
    });
  }
}

// POST /sessions/:sessionId/transcript
export async function saveTranscript(req, res) {
  try {
    const session = await findOwnedSession(req);
    const userId = getUserId(req);

    if (!session.saveTranscript) {
      return res.status(200).json({
        success: true,
        saved: 0,
        message: "Transcript saving is disabled for this session.",
      });
    }

    const lines = Array.isArray(req.body?.lines)
      ? req.body.lines
      : [];

    if (lines.length > 50) {
      return res.status(400).json({
        success: false,
        message: "Maximum 50 transcript lines per request.",
      });
    }

    const docs = lines
      .filter(
        (line) =>
          typeof line === "string" &&
          line.trim().length > 0
      )
      .map((text) => ({
        sessionId: session._id,
        userId,
        text: text.trim().slice(0, 4000),
      }));

    if (docs.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid transcript lines provided.",
      });
    }

    await TranscriptLine.insertMany(docs);

    return res.status(201).json({
      success: true,
      saved: docs.length,
    });
  } catch (error) {
    console.error("saveTranscript failed:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to save transcript.",
    });
  }
}

// GET /sessions/:sessionId/transcript
export async function listTranscript(req, res) {
  try {
    const session = await findOwnedSession(req);
    const userId = getUserId(req);

    const lines = await TranscriptLine.find({
      sessionId: session._id,
      userId,
    })
      .sort({ createdAt: 1 })
      .limit(1000)
      .select("text")
      .lean();

    return res.status(200).json({
      success: true,
      lines: lines.map((l) => l.text),
    });
  } catch (error) {
    console.error("listTranscript failed:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to load transcript.",
    });
  }
}

// POST /sessions/:sessionId/transcribe
// Tab audio chunk -> text
export async function transcribeAudio(req, res) {
  try {
    await findOwnedSession(req);

    const userId = getUserId(req);

    // ONLY THE LOGGED-IN USER'S GEMINI KEY
    const ai = await getUserGeminiAI(userId);

    const {
      audio,
      mimeType = "audio/webm",
      language = "en",
    } = req.body || {};

    if (typeof audio !== "string" || !audio) {
      return res.status(400).json({
        success: false,
        message: "Audio is required.",
      });
    }

    if (audio.length > 900000) {
      return res.status(413).json({
        success: false,
        message: "Audio chunk is too large.",
      });
    }

    if (!/^audio\/(webm|ogg|mp4|mpeg|wav)$/i.test(mimeType)) {
      return res.status(400).json({
        success: false,
        message: "Unsupported audio type.",
      });
    }

    const romanOut = language === "ur-roman";
    const spokenLanguage = romanOut ? "ur" : language;

    const response = await generateContentWithRetry(ai, {
      model: AI_MODEL,

      contents: [
        {
          role: "user",

          parts: [
            {
              text:
                `Transcribe the speech in this audio verbatim. Language code: ${String(
                  spokenLanguage
                ).slice(0, 8)}. ` +
                (romanOut
                  ? "Write the transcript in Roman Urdu (Urdu in English letters), not Urdu script. "
                  : "") +
                "Add normal punctuation. Output only the transcript text. " +
                "If there is no clear human speech, output exactly: NO_SPEECH",
            },

            {
              inlineData: {
                mimeType,
                data: audio,
              },
            },
          ],
        },
      ],

      config: {
        temperature: 0,
      },
    });

    let text = (response.text || "").trim();

    if (!text || /NO_SPEECH/i.test(text)) {
      text = "";
    }

    return res.status(200).json({
      success: true,
      text,
    });
  } catch (error) {
    console.error("transcribeAudio failed:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to transcribe audio.",
    });
  }
}

// POST /sessions/:sessionId/romanize
// Urdu script -> Roman Urdu
export async function romanizeText(req, res) {
  try {
    await findOwnedSession(req);

    const userId = getUserId(req);

    // ONLY THE LOGGED-IN USER'S GEMINI KEY
    const ai = await getUserGeminiAI(userId);

    const { text } = req.body || {};

    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.length > 2000
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid text is required.",
      });
    }

    const response = await generateContentWithRetry(ai, {
      model: AI_MODEL,

      contents: [
        {
          role: "user",

          parts: [
            {
              text:
                "Convert this text to Roman Urdu (Urdu written in English letters). " +
                "Keep the meaning exactly the same. English words stay as they are. " +
                "Output only the converted text, nothing else.\n\n" +
                text.trim(),
            },
          ],
        },
      ],

      config: {
        temperature: 0,
      },
    });

    return res.status(200).json({
      success: true,
      text: (response.text || "").trim(),
    });
  } catch (error) {
    console.error("romanizeText failed:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to convert text.",
    });
  }
}
