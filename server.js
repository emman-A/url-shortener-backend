// server.js (ESM version)
import dotenv from "dotenv";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import { nanoid } from "nanoid";

dotenv.config();

console.log("MONGO_URI from .env:", process.env.MONGO_URI);

const app = express();
app.use(express.json());

// --- CORS setup ---
app.use(cors({
  origin: [
    'https://url-shott.netlify.app',  // your frontend
    'http://localhost:3000',          // local dev
    /\.netlify\.app$/                 // allow any Netlify preview builds
  ],
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type']
}));

// --- MongoDB Connection ---
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  serverSelectionTimeoutMS: 20000 // 20 seconds timeout
})
  .then(() => console.log("✅ MongoDB connected"))
  .catch(err => console.error("❌ MongoDB connection error:", err));

// --- URL Schema & Model ---
const urlSchema = new mongoose.Schema({
  originalUrl: String,
  shortCode: { type: String, unique: true },
  clicks: { type: Number, default: 0 },
});
const URL = mongoose.model("URL", urlSchema);

// --- API Routes ---

// Shorten a URL
app.post("/shorten", async (req, res) => {
  try {
    let { originalUrl } = req.body;

    // ✅ If missing http/https, prepend https://
    if (!/^https?:\/\//i.test(originalUrl)) {
      originalUrl = "https://" + originalUrl;
    }

    // ✅ Check if URL already exists
    let url = await URL.findOne({ originalUrl });
    const baseUrl = process.env.BASE_URL || `https://${req.headers.host}`;

    if (url) {
      return res.json({ shortUrl: `${baseUrl}/${url.shortCode}` });
    }

    // ✅ Create new short URL
    const shortCode = nanoid(6);
    const newUrl = new URL({ originalUrl, shortCode });
    await newUrl.save();

    res.json({ shortUrl: `${baseUrl}/${shortCode}` });
  } catch (error) {
    console.error("Shorten error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// Redirect to original
app.get("/:shortCode", async (req, res) => {
  try {
    const { shortCode } = req.params;
    const url = await URL.findOne({ shortCode });

    if (url) {
      url.clicks++;
      await url.save();
      return res.redirect(url.originalUrl);
    } else {
      return res.status(404).json({ error: "URL not found" });
    }
  } catch (error) {
    console.error("Redirect error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// Analytics
app.get("/analytics/:shortCode", async (req, res) => {
  try {
    const { shortCode } = req.params;
    const url = await URL.findOne({ shortCode });

    if (!url) {
      return res.status(404).json({ error: "URL not found" });
    }

    res.json({
      originalUrl: url.originalUrl,
      shortCode: url.shortCode,
      clicks: url.clicks
    });
  } catch (error) {
    console.error("Analytics error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// Root route
app.get("/", (req, res) => {
  res.send("✅ URL Shortener Backend is running!");
});

// --- Start Server ---
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
