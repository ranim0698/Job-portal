// ===================================================================
// routes/jobs.js
// ===================================================================
const express = require("express");
const db = require("../db");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

const JOB_SELECT = `
  select j.id, j.title, j.location, j.salary, j.category, j.employment_type,
         j.icon, j.description, j.status, j.posted_at, j.company_id,
         c.name as company_name
  from jobs j
  left join companies c on c.id = j.company_id
`;

// GET /api/jobs — public, open roles only
router.get("/", async (req, res) => {
  try {
    const { rows } = await db.query(`${JOB_SELECT} where j.status = 'open' order by j.posted_at desc`);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Couldn't load jobs." });
  }
});

// GET /api/jobs/admin — admin, all roles (any status)
router.get("/admin", requireAuth, async (req, res) => {
  try {
    const { rows } = await db.query(`${JOB_SELECT} order by j.posted_at desc`);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Couldn't load jobs." });
  }
});

// POST /api/jobs — admin, create
router.post("/", requireAuth, async (req, res) => {
  const { title, company_id, location, salary, category, employment_type, icon, description, status } = req.body;
  if (!title) return res.status(400).json({ error: "Title is required." });

  try {
    const { rows } = await db.query(
      `insert into jobs (title, company_id, location, salary, category, employment_type, icon, description, status)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`,
      [title, company_id || null, location, salary, category, employment_type || "Full-time",
       icon || "fa-solid fa-briefcase", description, status || "open"]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Couldn't create job." });
  }
});

// PUT /api/jobs/:id — admin, update
router.put("/:id", requireAuth, async (req, res) => {
  const { title, company_id, location, salary, category, employment_type, icon, description, status } = req.body;

  try {
    const { rows } = await db.query(
      `update jobs set title=$1, company_id=$2, location=$3, salary=$4, category=$5,
         employment_type=$6, icon=$7, description=$8, status=$9
       where id=$10 returning *`,
      [title, company_id || null, location, salary, category, employment_type || "Full-time",
       icon || "fa-solid fa-briefcase", description, status || "open", req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: "Job not found." });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Couldn't update job." });
  }
});

// DELETE /api/jobs/:id — admin
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    await db.query("delete from jobs where id = $1", [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Couldn't delete job." });
  }
});

module.exports = router;
