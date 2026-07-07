// ===================================================================
// routes/stats.js — counts used by the public stats bar + dashboard KPIs
// ===================================================================
const express = require("express");
const db = require("../db");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// GET /api/stats — public counters (open jobs, companies, applications, hires)
router.get("/", async (req, res) => {
  try {
    const { rows } = await db.query(`
      select
        (select count(*) from jobs where status = 'open') as jobs,
        (select count(*) from companies) as companies,
        (select count(*) from applications) as applications,
        (select count(*) from applications where status = 'Hired') as hires
    `);
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Couldn't load stats." });
  }
});

// GET /api/stats/admin — dashboard KPIs (open jobs, companies, applications, pending)
router.get("/admin", requireAuth, async (req, res) => {
  try {
    const { rows } = await db.query(`
      select
        (select count(*) from jobs where status = 'open') as jobs,
        (select count(*) from companies) as companies,
        (select count(*) from applications) as applications,
        (select count(*) from applications where status = 'Pending') as pending
    `);
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Couldn't load stats." });
  }
});

module.exports = router;
