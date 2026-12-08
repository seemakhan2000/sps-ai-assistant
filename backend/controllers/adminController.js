
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { env } from "../config/env.js";

import {
  ADMIN_COOKIE,
  adminCookieOptions,
} from "../middleware/adminAuth.js";

const STATUSES = [
  "pending",
  "approved",
  "rejected",
  "suspended",
];

/* ================= ADMIN LOGIN ================= */

export const loginAdmin = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "Username and password are required.",
      });
    }

    const adminUsername = process.env.ADMIN_USERNAME;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminUsername || !adminPassword || !env.JWT_SECRET) {
      console.error("Admin environment variables are missing.");

      return res.status(500).json({
        success: false,
        message: "Admin authentication is not configured.",
      });
    }

    if (
      username.trim() !== adminUsername ||
      password !== adminPassword
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password.",
      });
    }

    const token = jwt.sign(
      {
        role: "admin",
        username: adminUsername,
      },
      env.JWT_SECRET,
      {
        algorithm: "HS256",
        expiresIn: "8h",
      }
    );

    res.cookie(
      ADMIN_COOKIE,
      token,
      adminCookieOptions
    );

    return res.status(200).json({
      success: true,
      message: "Login successful.",
    });

  } catch (error) {
    console.error("Admin login error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

/* ================= ADMIN LOGOUT ================= */

export const logoutAdmin = async (req, res) => {
  try {
    res.clearCookie(ADMIN_COOKIE, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite:
        process.env.NODE_ENV === "production" ? "none" : "lax",
      path: "/",
    });

    return res.status(200).json({
      success: true,
      message: "Admin logged out successfully.",
    });

  } catch (error) {
    console.error("Admin logout error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not logout admin.",
    });
  }
};

/* ================= DASHBOARD STATISTICS ================= */

export const getStats = async (req, res) => {
  try {
    const [
      total,
      pending,
      approved,
      rejected,
      suspended,
    ] = await Promise.all([
      User.countDocuments(),
      ...STATUSES.map((status) =>
        User.countDocuments({ status })
      ),
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        total,
        pending,
        approved,
        rejected,
        suspended,
      },
    });

  } catch (error) {
    console.error("Admin getStats error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not load statistics.",
    });
  }
};

/* ================= GET USERS ================= */

export const getUsers = async (req, res) => {
  try {
    const { status } = req.query;

    const filter = STATUSES.includes(status)
      ? { status }
      : {};

    const users = await User.find(filter)
      .select("name email status createdAt")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      users,
    });

  } catch (error) {
    console.error("Admin getUsers error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not load users.",
    });
  }
};

/* ================= UPDATE USER STATUS ================= */

export const updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user id.",
      });
    }

    if (!STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status.",
      });
    }

    const user = await User.findByIdAndUpdate(
      id,
      { status },
      {
        new: true,
        runValidators: true,
      }
    )
      .select("name email status createdAt")
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      user,
    });

  } catch (error) {
    console.error("Admin updateUserStatus error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not update user.",
    });
  }
};

export const adminMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    admin: {
      username: req.admin.username,
      role: req.admin.role,
    },
  });
};

/* ================= DELETE USER ================= */

export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user id.",
      });
    }

    const user = await User.findByIdAndDelete(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }
    return res.status(200).json({
      success: true,
      message: "User deleted.",
    });
  } catch (error) {
    console.error("Admin deleteUser error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not delete user.",
    });
  }
};