// ===================================================================
// server.js — Express API + static file server
// ===================================================================
require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");

const jobsRoutes = require("./routes/jobs");
const companiesRoutes = require("./routes/companies");
const applicationsRoutes = require("./routes/applications");
const authRoutes = require("./routes/auth");
const statsRoutes = require("./routes/stats");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Uploaded résumés
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/jobs", jobsRoutes);
app.use("/api/companies", companiesRoutes);
app.use("/api/applications", applicationsRoutes);
app.use("/api/stats", statsRoutes);

// Public site + dashboard (static frontend)
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.get("/dashboard.html", (req, res) => res.sendFile(path.join(__dirname, "public", "dashboard.html")));

// Fallback error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || "Something went wrong." });
});

app.listen(PORT, () => {
  console.log(`CareerConnect server running at http://localhost:${PORT}`);
});
