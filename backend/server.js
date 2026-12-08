
import http from "node:http";

import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";

import { env } from "./config/env.js";
import { connectDatabase } from "./config/database.js";

// Routes
import authRoutes from "./routes/auth.routes.js";
import adminRoute from "./routes/adminRoute.js";
import sessionRoutes from "./routes/session.routes.js";
import documentRoutes from "./routes/document.routes.js";
import modelRoutes from "./routes/model.routes.js";
import answerRoutes from "./routes/Answer.routes.js";
import apiKeyRoutes from "./routes/apikey.routes.js";

// User authentication middleware
import {
  protect,
  requireApproved,
  requireGeminiKey,
} from "./middleware/auth.middleware.js";

// Error middleware
import {
  notFound,
  errorHandler,
} from "./middleware/error.middleware.js";

// Socket.IO
import { initializeSockets } from "./sockets/index.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

/* =====================================================
   CORS CONFIGURATION
===================================================== */

const allowedOrigins = new Set(
  [
    env.FRONTEND_URL,
    "http://localhost:3000",
    "http://localhost:3001",
    ...(env.FRONTEND_URLS || "").split(","),
  ]
    .map((url) => url?.trim().replace(/\/+$/, ""))
    .filter(Boolean)
);

// Allow SPS AI Assistant Vercel preview deployments
const isAllowedVercelPreview = (origin) => {
  if (!origin) return false;

  return /^https:\/\/sps-ai-assistant(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(
    origin
  );
};

const corsOptions = {
  origin(origin, callback) {
    // Allow requests without Origin (Postman, server-to-server)
    if (!origin) {
      return callback(null, true);
    }

    const normalizedOrigin = origin.replace(/\/+$/, "");

    if (
      allowedOrigins.has(normalizedOrigin) ||
      isAllowedVercelPreview(normalizedOrigin)
    ) {
      return callback(null, true);
    }

    console.error("Blocked CORS origin:", origin);

    return callback(
      new Error("Origin not allowed by CORS.")
    );
  },

  credentials: true,

  methods: [
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS",
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization",
  ],
};

/* =====================================================
   GLOBAL MIDDLEWARE
===================================================== */

app.use(helmet());

app.use(compression());

// CORS must run before routes
app.use(cors(corsOptions));

// Parse JSON
app.use(
  express.json({
    limit: "1mb",
  })
);

// Parse URL encoded data
app.use(
  express.urlencoded({
    extended: true,
    limit: "1mb",
  })
);

// IMPORTANT: Cookie parser must run before admin
// and user authentication routes.
app.use(cookieParser());

/* =====================================================
   RATE LIMITING
===================================================== */

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  limit: 200,

  standardHeaders: "draft-8",

  legacyHeaders: false,

  // Audio transcription and Roman Urdu conversion
  // have their own rate limiters.
  skip: (req) =>
    req.path.endsWith("/transcribe") ||
    req.path.endsWith("/romanize"),

  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
});

// Apply rate limiting to API routes
app.use("/api", apiLimiter);

/* =====================================================
   HEALTH CHECK
===================================================== */

app.get("/api/health", (req, res) => {
  return res.status(200).json({
    success: true,
    application: "SPS AI Assistant API",
    status: "healthy",
    environment: env.NODE_ENV,
  });
});

/* =====================================================
   ADMIN ROUTES
===================================================== */

// Public:
// POST /api/admin/login
//
// Protected:
// GET /api/admin/stats
// GET /api/admin/users
// PATCH /api/admin/users/:id/status
//
// Admin cookie authentication is handled inside
// adminRoute.js using adminProtect.

app.use("/api/admin", adminRoute);

/* =====================================================
   USER AUTHENTICATION ROUTES
===================================================== */

// User login, registration and profile routes
app.use("/api/auth", authRoutes);

/* =====================================================
   API KEY ROUTES
===================================================== */

// Logged-in users can save their Gemini API key.
// These routes use their own authentication middleware.
app.use("/api/settings/api-key", apiKeyRoutes);

/* =====================================================
   PROTECTED USER ROUTES
===================================================== */

// Approved users only
app.use(
  "/api/sessions",
  protect,
  requireApproved,
  sessionRoutes
);

app.use(
  "/api/documents",
  protect,
  requireApproved,
  documentRoutes
);

app.use(
  "/api/models",
  protect,
  requireApproved,
  modelRoutes
);

/* =====================================================
   AI ANSWER ROUTES
===================================================== */

// Authentication + approved account + Gemini API key
app.use(
  "/api",
  protect,
  requireApproved,
  requireGeminiKey,
  answerRoutes
);

/* =====================================================
   ROOT ROUTE
===================================================== */

app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "SPS AI Assistant API is running",
  });
});

/* =====================================================
   ERROR HANDLING
===================================================== */

app.use(notFound);

app.use(errorHandler);

/* =====================================================
   DATABASE CONNECTION REUSE
===================================================== */

let databaseConnection;

async function connectToDatabase() {
  if (!databaseConnection) {
    databaseConnection = connectDatabase().catch((error) => {
      databaseConnection = null;
      throw error;
    });
  }

  return databaseConnection;
}

/* =====================================================
   LOCAL DEVELOPMENT SERVER
===================================================== */

if (env.NODE_ENV !== "production") {
  const httpServer = http.createServer(app);

  initializeSockets(httpServer);

  async function startServer() {
    try {
      await connectToDatabase();

      httpServer.listen(env.PORT, () => {
        console.log(
          `SPS API running on http://localhost:${env.PORT}`
        );

        console.log(
          `Environment: ${env.NODE_ENV}`
        );

        console.log(
          "Admin authentication: HttpOnly cookie enabled"
        );
      });

    } catch (error) {
      console.error("Server startup failed:", error);

      process.exit(1);
    }
  }

  startServer();

  /* ================= GRACEFUL SHUTDOWN ================= */

  async function shutdown() {
    console.log("Shutting down SPS API...");

    httpServer.close(async () => {
      try {
        const mongoose = await import("mongoose");

        await mongoose.default.disconnect();

        console.log("MongoDB disconnected successfully.");

      } catch (error) {
        console.error("Database shutdown error:", error);

      } finally {
        process.exit(0);
      }
    });
  }

  process.on("SIGTERM", shutdown);

  process.on("SIGINT", shutdown);
}

/* =====================================================
   VERCEL SERVERLESS HANDLER
===================================================== */

export default async function handler(req, res) {
  try {
    await connectToDatabase();

    return app(req, res);

  } catch (error) {
    console.error("Database connection error:", error);

    return res.status(503).json({
      success: false,
      message: "Database connection failed",
    });
  }
}
