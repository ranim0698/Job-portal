// ===================================================================
// routes/companies.js
// ===================================================================
const express = require("express");
const db = require("../db");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// GET /api/companies — public
router.get("/", async (req, res) => {
  try {
    const { rows } = await db.query("select * from companies order by created_at desc");
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Couldn't load companies." });
  }
});

// POST /api/companies — admin, create
router.post("/", requireAuth, async (req, res) => {
  const { name, location, blurb, verified } = req.body;
  if (!name) return res.status(400).json({ error: "Company name is required." });

  try {
    const { rows } = await db.query(
      `insert into companies (name, location, blurb, verified) values ($1,$2,$3,$4) returning *`,
      [name, location, blurb, !!verified]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Couldn't create company." });
  }
});

// PUT /api/companies/:id — admin, update
router.put("/:id", requireAuth, async (req, res) => {
  const { name, location, blurb, verified } = req.body;
  try {
    const { rows } = await db.query(
      `update companies set name=$1, location=$2, blurb=$3, verified=$4 where id=$5 returning *`,
      [name, location, blurb, !!verified, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: "Company not found." });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Couldn't update company." });
  }
});

// DELETE /api/companies/:id — admin
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    await db.query("delete from companies where id = $1", [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Couldn't delete company." });
  }
});

module.exports = router;
