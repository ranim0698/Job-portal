// ===================================================================
// CareerConnect — public site logic
// Talks to the Node/Express API (same origin) instead of Supabase directly.
// ===================================================================

const API = "/api";
let ALL_JOBS = [];

document.addEventListener("DOMContentLoaded", () => {
  loadJobs();
  loadCompanies();
  loadStats();
  wireApplyModal();
  wireContactForm();
});

// ---------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------
async function loadJobs() {
  const container = document.getElementById("jobContainer");
  try {
    const res = await fetch(`${API}/jobs`);
    if (!res.ok) throw new Error("request failed");
    ALL_JOBS = await res.json();
    renderJobs(ALL_JOBS);
  } catch (err) {
    console.error(err);
    container.innerHTML = `<p style="text-align:center;color:var(--danger)">Couldn't load jobs right now.</p>`;
  }
}

function renderJobs(jobs) {
  const container = document.getElementById("jobContainer");
  if (!jobs.length) {
    container.innerHTML = `<p style="text-align:center;color:var(--slate)">No open roles match your search right now.</p>`;
    return;
  }

  container.innerHTML = jobs.map(job => `
    <div class="job-card">
      <i class="${job.icon || 'fa-solid fa-briefcase'} job-icon"></i>
      <div class="job-code">REF-${job.id.slice(0, 8).toUpperCase()}</div>
      <h3>${escapeHtml(job.title)}</h3>
      <p><strong>Company:</strong> ${escapeHtml(job.company_name || 'Confidential')}</p>
      <p><strong>Location:</strong> ${escapeHtml(job.location || '—')}</p>
      <p><strong>Salary:</strong> ${escapeHtml(job.salary || 'Negotiable')}</p>
      <p class="job-desc">${escapeHtml(job.description || '')}</p>
      <button onclick="openApplyModal('${job.id}')">Apply Now</button>
    </div>
  `).join("");
}

function searchJob() {
  const term = document.getElementById("searchJob").value.trim().toLowerCase();
  if (!term) { renderJobs(ALL_JOBS); return; }

  const filtered = ALL_JOBS.filter(job =>
    job.title?.toLowerCase().includes(term) ||
    job.location?.toLowerCase().includes(term) ||
    job.category?.toLowerCase().includes(term) ||
    job.company_name?.toLowerCase().includes(term)
  );
  renderJobs(filtered);
}

// ---------------------------------------------------------------
// Companies
// ---------------------------------------------------------------
async function loadCompanies() {
  const container = document.getElementById("companyList");
  try {
    const res = await fetch(`${API}/companies`);
    if (!res.ok) throw new Error("request failed");
    const data = await res.json();

    container.innerHTML = data.slice(0, 8).map(c => `
      <div class="company">
        ${c.verified ? '<div class="verified"><i class="fa-solid fa-check"></i></div>' : ''}
        <i class="fa-solid fa-building"></i>
        <h3>${escapeHtml(c.name)}</h3>
        <p>${escapeHtml(c.blurb || c.location || '')}</p>
      </div>
    `).join("");
  } catch (err) {
    console.error(err);
    container.innerHTML = `<p style="text-align:center;color:var(--danger)">Couldn't load companies right now.</p>`;
  }
}

// ---------------------------------------------------------------
// Stats
// ---------------------------------------------------------------
async function loadStats() {
  try {
    const res = await fetch(`${API}/stats`);
    if (!res.ok) throw new Error("request failed");
    const s = await res.json();
    setStat("statJobs", s.jobs);
    setStat("statCompanies", s.companies);
    setStat("statApplications", s.applications);
    setStat("statHires", s.hires);
  } catch (err) {
    console.error(err);
  }
}

function setStat(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = (value ?? 0) + "+";
}

// ---------------------------------------------------------------
// Apply modal
// ---------------------------------------------------------------
function wireApplyModal() {
  document.getElementById("closeModal").addEventListener("click", closeApplyModal);
  document.getElementById("applyModal").addEventListener("click", (e) => {
    if (e.target.id === "applyModal") closeApplyModal();
  });
  document.getElementById("applyForm").addEventListener("submit", submitApplication);
}

function openApplyModal(jobId) {
  const job = ALL_JOBS.find(j => j.id === jobId);
  if (!job) return;

  document.getElementById("applyJobId").value = jobId;
  document.getElementById("modalJobTitle").textContent = `Apply — ${job.title}`;
  document.getElementById("modalJobMeta").textContent = `${job.company_name || 'Confidential'} · ${job.location || ''}`;
  document.getElementById("applyMsg").textContent = "";
  document.getElementById("applyForm").reset();
  document.getElementById("applyModal").classList.add("open");
}

function closeApplyModal() {
  document.getElementById("applyModal").classList.remove("open");
}

async function submitApplication(e) {
  e.preventDefault();
  const msgEl = document.getElementById("applyMsg");
  const submitBtn = e.target.querySelector("button[type=submit]");
  msgEl.textContent = "";
  msgEl.className = "form-msg";
  submitBtn.disabled = true;
  submitBtn.textContent = "Submitting…";

  try {
    const formData = new FormData();
    formData.append("job_id", document.getElementById("applyJobId").value);
    formData.append("full_name", document.getElementById("applyName").value.trim());
    formData.append("email", document.getElementById("applyEmail").value.trim());
    formData.append("phone", document.getElementById("applyPhone").value.trim());
    formData.append("cover_letter", document.getElementById("applyCoverLetter").value.trim());
    const resumeFile = document.getElementById("applyResume").files[0];
    if (resumeFile) formData.append("resume", resumeFile);

    const res = await fetch(`${API}/applications`, { method: "POST", body: formData });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || "Submission failed");
    }

    msgEl.textContent = "Application submitted — good luck!";
    msgEl.classList.add("success");
    showToast("Application submitted successfully");
    setTimeout(closeApplyModal, 1400);
    loadStats();
  } catch (err) {
    console.error(err);
    msgEl.textContent = "Something went wrong. Please try again.";
    msgEl.classList.add("error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Submit Application";
  }
}

// ---------------------------------------------------------------
// Contact form (client-side confirmation only)
// ---------------------------------------------------------------
function wireContactForm() {
  document.getElementById("contactForm").addEventListener("submit", (e) => {
    e.preventDefault();
    showToast("Message sent — we'll be in touch.");
    e.target.reset();
  });
}

// ---------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------
function showToast(text) {
  const toast = document.getElementById("toast");
  toast.textContent = text;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2800);
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
