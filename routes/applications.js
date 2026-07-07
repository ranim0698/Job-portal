// ===================================================================
// routes/applications.js
// ===================================================================
const express = require("express");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const db = require("../db");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

const storage = multer.diskStorage({
  destination: path.join(__dirname, "..", "uploads"),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowed = [".pdf", ".doc", ".docx"];
    cb(null, allowed.includes(path.extname(file.originalname).toLowerCase()));
  },
});

const VALID_STATUSES = ["Pending", "Reviewed", "Shortlisted", "Rejected", "Hired"];

// POST /api/applications — public, submit an application
router.post("/", upload.single("resume"), async (req, res) => {
  const { job_id, full_name, email, phone, cover_letter } = req.body;
  if (!job_id || !full_name || !email) {
    return res.status(400).json({ error: "Job, full name, and email are required." });
  }

  const resumeUrl = req.file ? `/uploads/${req.file.filename}` : null;

  try {
    const { rows } = await db.query(
      `insert into applications (job_id, full_name, email, phone, cover_letter, resume_url)
       values ($1,$2,$3,$4,$5,$6) returning *`,
      [job_id, full_name, email, phone, cover_letter, resumeUrl]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Couldn't submit application." });
  }
});

// GET /api/applications/admin — admin, list all (optional ?status= filter)
router.get("/admin", requireAuth, async (req, res) => {
  const { status } = req.query;
  try {
    const params = [];
    let sql = `
      select a.*, j.title as job_title
      from applications a
      left join jobs j on j.id = a.job_id
    `;
    if (status) {
      params.push(status);
      sql += ` where a.status = $1`;
    }
    sql += ` order by a.applied_at desc`;

    const { rows } = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Couldn't load applications." });
  }
});

// GET /api/applications/admin/recent — admin, latest N for the overview panel
router.get("/admin/recent", requireAuth, async (req, res) => {
  try {
    const { rows } = await db.query(`
      select a.full_name, a.status, a.applied_at, j.title as job_title
      from applications a
      left join jobs j on j.id = a.job_id
      order by a.applied_at desc
      limit 6
    `);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Couldn't load recent applications." });
  }
});

// PATCH /api/applications/:id/status — admin, update pipeline stage
router.patch("/:id/status", requireAuth, async (req, res) => {
  const { status } = req.body;
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: "Invalid status." });
  }
  try {
    const { rows } = await db.query(
      "update applications set status = $1 where id = $2 returning *",
      [status, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: "Application not found." });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Couldn't update status." });
  }
});

module.exports = router;
