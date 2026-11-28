require("dns").setServers(["8.8.8.8", "8.8.4.4"]);
require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const nodemailer = require("nodemailer");
const User = require("./models/User");

const app = express();
const PORT = process.env.PORT || 5000;
const COMMON_PASSWORD = process.env.COMMON_PASSWORD || "gvr@12345";
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "admin@gilbarco.com")
  .trim()
  .toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Ragul@1234";
const ALLOWED_DOMAIN = "@gilbarco.com";

const loginLogSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, lowercase: true },
    role: { type: String, enum: ["admin", "user"], default: "user" },
    loggedInAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const LoginLog =
  mongoose.models.LoginLog || mongoose.model("LoginLog", loginLogSchema);

// app.use(
//   cors({
//     origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
//     methods: ["GET", "POST", "PUT", "DELETE"],
//     allowedHeaders: ["Content-Type"],
//   })
// );
app.use(
  cors({
    origin: [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "https://gilbarco-defect-triage.vercel.app",
    ],
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

app.use(express.json());

const otpStore = new Map();

function validateGilbarcoEmail(rawEmail) {
  const clean = (rawEmail || "").trim().toLowerCase();
  const parts = clean.split("@");
  const valid =
    clean.endsWith(ALLOWED_DOMAIN) &&
    parts.length === 2 &&
    parts[0].trim().length > 0;
  return { clean, valid, username: parts[0] || "" };
}

async function sendOtpEmail(otpCode, targetEmail) {
  const user = (process.env.EMAIL_USER || "").trim();
  const pass = (process.env.EMAIL_PASS || "").replace(/\s+/g, "");

  if (!user || !pass) {
    throw new Error("EMAIL_USER or EMAIL_PASS is missing in .env");
  }

  const host = (process.env.EMAIL_HOST || "smtp.gmail.com").trim();
  const port = Number(process.env.EMAIL_PORT) || 587;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass,
    },
  });

  await transporter.sendMail({
    from: `"Gilbarco Defect Triage" <${user}>`,
    to: targetEmail,
    subject: "Gilbarco Defect Triage - Registration OTP",
    text: `Hello,\n\nYour 4-digit registration OTP is: ${otpCode}\nThis OTP is valid for 5 minutes.\n\nIf you did not request this, please ignore this email.`,
  });
}

app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok", service: "gilbarco-api" });
});

// 1. Send 4-digit OTP strictly to targetEmail
app.post("/api/send-otp", async (req, res) => {
  try {
    const { name, email, password, outlookPassword } = req.body;
    const { clean, valid } = validateGilbarcoEmail(email);
    const chosenPassword = (password || outlookPassword || "").trim();

    if (!name || !name.trim()) {
      return res.status(400).json({ message: "Full name is required." });
    }
    if (!valid) {
      return res
        .status(400)
        .json({ message: "Please enter a valid @gilbarco.com email address." });
    }
    if (!chosenPassword) {
      return res.status(400).json({ message: "Password is required." });
    }

    const existingUser = await User.findOne({ email: clean });
    if (existingUser) {
      return res.status(409).json({
        message: "This email is already registered. Please sign in.",
      });
    }

    const otp = String(Math.floor(1000 + Math.random() * 9000));
    otpStore.set(clean, {
      otp,
      name: name.trim(),
      password: chosenPassword,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    await sendOtpEmail(otp, clean);

    return res.status(200).json({
      message: `4-digit OTP sent to ${clean}. Please check your email and enter the OTP.`,
      email: clean,
    });
  } catch (err) {
    console.error("Send OTP error:", err.message);
    return res.status(500).json({
      message:
        "Failed to send OTP to email. Check EMAIL_USER, App Password, and network.",
    });
  }
});

// 2. Verify 4-digit OTP & save registered user in MongoDB
app.post("/api/verify-register-otp", async (req, res) => {
  try {
    const { name, email, otp, password } = req.body;
    const { clean, valid } = validateGilbarcoEmail(email);

    if (!valid) {
      return res
        .status(400)
        .json({ message: "Please enter a valid @gilbarco.com email address." });
    }
    if (!otp || String(otp).trim().length !== 4) {
      return res.status(400).json({ message: "Please enter the 4-digit OTP." });
    }

    const record = otpStore.get(clean);
    if (!record || Date.now() > record.expiresAt) {
      otpStore.delete(clean);
      return res.status(400).json({
        message: "OTP expired or not found. Click Register Account again.",
      });
    }

    if (record.otp !== String(otp).trim()) {
      return res
        .status(400)
        .json({ message: "Invalid OTP. Please check your email." });
    }

    const existingUser = await User.findOne({ email: clean });
    if (existingUser) {
      otpStore.delete(clean);
      return res.status(409).json({
        message: "Already registered. Please sign in.",
      });
    }

    const finalName = (name && name.trim()) || record.name;
    const finalPassword =
      (password && password.trim()) || record.password || COMMON_PASSWORD;

    const newUser = await User.create({
      name: finalName,
      email: clean,
      password: finalPassword,
      isVerified: true,
    });

    otpStore.delete(clean);

    return res.status(201).json({
      message: "Registration successful! Please sign in.",
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
      },
    });
  } catch (err) {
    console.error("Verify OTP error:", err);
    return res.status(500).json({ message: "Registration failed." });
  }
});

// 3. Sign In (Hardcoded Admin check + User password or COMMON_PASSWORD check)
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const cleanEmail = (email || "").trim().toLowerCase();

    if (!cleanEmail || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required." });
    }

    if (cleanEmail === ADMIN_EMAIL) {
      if (password !== ADMIN_PASSWORD) {
        return res.status(401).json({ message: "Invalid admin password." });
      }

      await LoginLog.create({
        name: "Admin",
        email: ADMIN_EMAIL,
        role: "admin",
      });

      return res.status(200).json({
        message: "Admin sign in successful!",
        user: {
          id: "hardcoded-admin",
          name: "Admin",
          email: ADMIN_EMAIL,
          role: "admin",
        },
      });
    }

    const { valid, username } = validateGilbarcoEmail(cleanEmail);
    if (!valid) {
      return res
        .status(400)
        .json({ message: "Please enter a valid @gilbarco.com email address." });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(404).json({
        message: "Account not found. Please register first.",
      });
    }

    const isValidUserPass =
      password === user.password || password === COMMON_PASSWORD;
    if (!isValidUserPass) {
      return res.status(401).json({ message: "Invalid password." });
    }

    await LoginLog.create({
      name: user.name,
      email: user.email,
      role: "user",
    });

    return res.status(200).json({
      message: "Sign in successful!",
      user: {
        id: user._id,
        name: user.name || username,
        email: user.email,
        role: "user",
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ message: "Sign in failed." });
  }
});

// 4. Admin records (Registered Users + Login Logs)
app.get("/api/admin/records", async (req, res) => {
  try {
    const registeredUsers = await User.find({}, { password: 0 }).sort({
      createdAt: -1,
    });
    const loginLogs = await LoginLog.find({}).sort({ loggedInAt: -1 });

    return res.status(200).json({
      registeredUsers,
      loginLogs,
    });
  } catch (err) {
    console.error("Admin records error:", err);
    return res.status(500).json({ message: "Failed to load records." });
  }
});

// 5. Admin: Add new registered user or sign-in log directly
app.post("/api/admin/records/add", async (req, res) => {
  try {
    const { listType, name, email, role } = req.body;
    const cleanName = (name || "").trim();
    const cleanEmail = (email || "").trim().toLowerCase();

    if (!cleanName || !cleanEmail) {
      return res
        .status(400)
        .json({ message: "Name and email are required." });
    }

    if (listType === "signin") {
      const createdLog = await LoginLog.create({
        name: cleanName,
        email: cleanEmail,
        role: role === "admin" ? "admin" : "user",
        loggedInAt: new Date(),
      });
      return res.status(201).json({
        message: "Sign-in record added to MongoDB.",
        record: createdLog,
      });
    }

    if (listType === "register") {
      const existing = await User.findOne({ email: cleanEmail });
      if (existing) {
        return res.status(409).json({
          message: "This email is already in the register list.",
        });
      }

      const createdUser = await User.create({
        name: cleanName,
        email: cleanEmail,
        password: COMMON_PASSWORD,
        isVerified: true,
      });

      return res.status(201).json({
        message: "User added to register list & MongoDB.",
        record: createdUser,
      });
    }

    return res.status(400).json({ message: "Invalid list type." });
  } catch (err) {
    console.error("Add record error:", err);
    return res.status(500).json({ message: "Failed to add record." });
  }
});

// 6. Admin: Edit existing registered user or sign-in log in MongoDB
app.put("/api/admin/records/edit", async (req, res) => {
  try {
    const { listType, id, name, email, role } = req.body;
    const cleanName = (name || "").trim();
    const cleanEmail = (email || "").trim().toLowerCase();

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid record ID." });
    }
    if (!cleanName || !cleanEmail) {
      return res
        .status(400)
        .json({ message: "Name and email are required." });
    }

    if (listType === "signin") {
      const updatedLog = await LoginLog.findByIdAndUpdate(
        id,
        {
          name: cleanName,
          email: cleanEmail,
          role: role === "admin" ? "admin" : "user",
        },
        { new: true }
      );
      if (!updatedLog) {
        return res.status(404).json({ message: "Sign-in record not found." });
      }
      return res.status(200).json({
        message: "Sign-in record updated successfully.",
        record: updatedLog,
      });
    }

    if (listType === "register") {
      const duplicate = await User.findOne({
        email: cleanEmail,
        _id: { $ne: id },
      });
      if (duplicate) {
        return res.status(409).json({
          message: "Another user already uses this email.",
        });
      }

      const updatedUser = await User.findByIdAndUpdate(
        id,
        { name: cleanName, email: cleanEmail },
        { new: true, projection: { password: 0 } }
      );
      if (!updatedUser) {
        return res.status(404).json({ message: "Registered user not found." });
      }
      return res.status(200).json({
        message: "Registered user updated successfully.",
        record: updatedUser,
      });
    }

    return res.status(400).json({ message: "Invalid list type." });
  } catch (err) {
    console.error("Edit record error:", err);
    return res.status(500).json({ message: "Failed to update record." });
  }
});

// 7. Admin: Delete ONLY selected records by IDs from UI & MongoDB
app.post("/api/admin/records/delete-selected", async (req, res) => {
  try {
    const { listType, ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return res
        .status(400)
        .json({ message: "Please select at least one record to delete." });
    }

    const validIds = ids.filter((id) => mongoose.Types.ObjectId.isValid(id));
    if (validIds.length === 0) {
      return res.status(400).json({ message: "Invalid record IDs." });
    }

    if (listType === "signin") {
      const result = await LoginLog.deleteMany({ _id: { $in: validIds } });
      return res.status(200).json({
        message: `Deleted ${result.deletedCount} selected sign-in record(s) from database.`,
        deletedCount: result.deletedCount,
      });
    }

    if (listType === "register") {
      const result = await User.deleteMany({
        _id: { $in: validIds },
        email: { $ne: ADMIN_EMAIL },
      });
      return res.status(200).json({
        message: `Deleted ${result.deletedCount} selected registered user(s) from database.`,
        deletedCount: result.deletedCount,
      });
    }

    return res.status(400).json({ message: "Invalid list type." });
  } catch (err) {
    console.error("Delete selected error:", err);
    return res
      .status(500)
      .json({ message: "Failed to delete selected records." });
  }
});

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected successfully!");
    app.listen(PORT, () => {
      console.log(`Backend API running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err.message);
  });