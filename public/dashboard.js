// ===================================================================
// CareerConnect — admin dashboard logic
// Talks to the Node/Express API. Auth is a JWT issued by
// POST /api/auth/login and stored in localStorage.
// ===================================================================

const API = "/api";
let COMPANIES_CACHE = [];

document.addEventListener("DOMContentLoaded", async () => {
  wireLogin();
  wireSidebar();
  wireModals();

  if (getToken() && await verifyToken()) {
    showDashboard();
  }
});

// ---------------------------------------------------------------
// Auth
// ---------------------------------------------------------------
function getToken() { return localStorage.getItem("cc_token"); }
function setToken(t) { localStorage.setItem("cc_token", t); }
function clearToken() { localStorage.removeItem("cc_token"); }

function authHeaders(extra = {}) {
  return { Authorization: `Bearer ${getToken()}`, ...extra };
}

async function verifyToken() {
  try {
    const res = await fetch(`${API}/auth/me`, { headers: authHeaders() });
    return res.ok;
  } catch {
    return false;
  }
}

function wireLogin() {
  document.getElementById("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById("loginError");
    errorEl.textContent = "";

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    try {
      const res = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body = await res.json();
      if (!res.ok) {
        errorEl.textContent = body.error || "Invalid email or password.";
        return;
      }
      setToken(body.token);
      showDashboard();
    } catch (err) {
      errorEl.textContent = "Couldn't reach the server.";
    }
  });

  document.getElementById("signOutBtn").addEventListener("click", () => {
    clearToken();
    location.reload();
  });
}

function showDashboard() {
  document.getElementById("loginScreen").style.display = "none";
  document.getElementById("dashShell").style.display = "flex";
  loadOverview();
  loadJobs();
  loadCompanies();
  loadApplications();
}

// If a protected call ever comes back 401, bounce to login.
async function apiFetch(url, options = {}) {
  const res = await fetch(url, { ...options, headers: authHeaders(options.headers || {}) });
  if (res.status === 401) {
    clearToken();
    location.reload();
    throw new Error("Session expired");
  }
  return res;
}

// ---------------------------------------------------------------
// Sidebar / view switching
// ---------------------------------------------------------------
function wireSidebar() {
  document.querySelectorAll(".sidebar a[data-view]").forEach(link => {
    link.addEventListener("click", () => {
      document.querySelectorAll(".sidebar a[data-view]").forEach(a => a.classList.remove("active"));
      link.classList.add("active");
      document.querySelectorAll("main > section").forEach(s => s.style.display = "none");
      document.getElementById(`view-${link.dataset.view}`).style.display = "block";
    });
  });
}

// ---------------------------------------------------------------
// Overview
// ---------------------------------------------------------------
async function loadOverview() {
  try {
    const statsRes = await apiFetch(`${API}/stats/admin`);
    const s = await statsRes.json();
    document.getElementById("kpiJobs").textContent = s.jobs ?? 0;
    document.getElementById("kpiCompanies").textContent = s.companies ?? 0;
    document.getElementById("kpiApps").textContent = s.applications ?? 0;
    document.getElementById("kpiPending").textContent = s.pending ?? 0;

    const recentRes = await apiFetch(`${API}/applications/admin/recent`);
    const data = await recentRes.json();

    document.getElementById("recentAppsBody").innerHTML = (data || []).map(a => `
      <tr>
        <td>${escapeHtml(a.full_name)}</td>
        <td>${escapeHtml(a.job_title || '—')}</td>
        <td><span class="badge badge-${a.status}">${a.status}</span></td>
        <td>${formatDate(a.applied_at)}</td>
      </tr>
    `).join("") || `<tr><td colspan="4" class="empty-state">No applications yet.</td></tr>`;
  } catch (err) {
    console.error(err);
  }
}

// ---------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------
async function loadJobs() {
  await ensureCompanies();
  const body = document.getElementById("jobsBody");
  try {
    const res = await apiFetch(`${API}/jobs/admin`);
    const data = await res.json();

    body.innerHTML = (data || []).map(j => `
      <tr>
        <td>${escapeHtml(j.title)}</td>
        <td>${escapeHtml(j.company_name || '—')}</td>
        <td>${escapeHtml(j.location || '—')}</td>
        <td>${escapeHtml(j.salary || '—')}</td>
        <td><span class="badge badge-${j.status}">${j.status}</span></td>
        <td class="row-actions">
          <button class="icon-btn" onclick='editJob(${JSON.stringify(j).replace(/'/g, "&#39;")})'><i class="fa-solid fa-pen"></i></button>
          <button class="icon-btn danger" onclick="deleteJob('${j.id}')"><i class="fa-solid fa-trash"></i></button>
        </td>
      </tr>
    `).join("") || `<tr><td colspan="6" class="empty-state">No jobs yet — add your first one.</td></tr>`;
  } catch (err) {
    body.innerHTML = `<tr><td colspan="6" class="empty-state">Couldn't load jobs.</td></tr>`;
  }
}

function openJobModal() {
  document.getElementById("jobModalTitle").textContent = "New job";
  document.getElementById("jobForm").reset();
  document.getElementById("jobId").value = "";
  document.getElementById("jobFormMsg").textContent = "";
  populateCompanySelect();
  document.getElementById("jobModal").classList.add("open");
}

function editJob(job) {
  document.getElementById("jobModalTitle").textContent = "Edit job";
  document.getElementById("jobId").value = job.id;
  document.getElementById("jobTitle").value = job.title || "";
  document.getElementById("jobLocation").value = job.location || "";
  document.getElementById("jobSalary").value = job.salary || "";
  document.getElementById("jobCategory").value = job.category || "";
  document.getElementById("jobIcon").value = job.icon || "";
  document.getElementById("jobDescription").value = job.description || "";
  document.getElementById("jobStatus").value = job.status || "open";
  document.getElementById("jobFormMsg").textContent = "";
  populateCompanySelect(job.company_id);
  document.getElementById("jobModal").classList.add("open");
}

async function deleteJob(id) {
  if (!confirm("Delete this job posting? This cannot be undone.")) return;
  try {
    const res = await apiFetch(`${API}/jobs/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error();
    showToast("Job deleted");
    loadJobs();
    loadOverview();
  } catch {
    showToast("Couldn't delete job.");
  }
}

async function saveJob(e) {
  e.preventDefault();
  const msgEl = document.getElementById("jobFormMsg");
  const id = document.getElementById("jobId").value;
  const payload = {
    title: document.getElementById("jobTitle").value.trim(),
    company_id: document.getElementById("jobCompany").value || null,
    location: document.getElementById("jobLocation").value.trim(),
    salary: document.getElementById("jobSalary").value.trim(),
    category: document.getElementById("jobCategory").value.trim(),
    icon: document.getElementById("jobIcon").value.trim() || "fa-solid fa-briefcase",
    description: document.getElementById("jobDescription").value.trim(),
    status: document.getElementById("jobStatus").value,
  };

  try {
    const res = await apiFetch(`${API}/jobs${id ? "/" + id : ""}`, {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error();

    closeModal("jobModal");
    showToast("Job saved");
    loadJobs();
    loadOverview();
  } catch {
    msgEl.textContent = "Couldn't save job.";
    msgEl.className = "form-msg error";
  }
}

// ---------------------------------------------------------------
// Companies
// ---------------------------------------------------------------
async function ensureCompanies() {
  const res = await fetch(`${API}/companies`); // public endpoint, no auth needed
  COMPANIES_CACHE = await res.json();
}

function populateCompanySelect(selectedId) {
  const sel = document.getElementById("jobCompany");
  sel.innerHTML = COMPANIES_CACHE.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("");
  if (selectedId) sel.value = selectedId;
}

async function loadCompanies() {
  const body = document.getElementById("companiesBody");
  try {
    const res = await fetch(`${API}/companies`);
    const data = await res.json();

    body.innerHTML = (data || []).map(c => `
      <tr>
        <td>${escapeHtml(c.name)}</td>
        <td>${escapeHtml(c.location || '—')}</td>
        <td>${escapeHtml(c.blurb || '—')}</td>
        <td>${c.verified ? '<span class="badge badge-open">Verified</span>' : '<span class="badge badge-Pending">Unverified</span>'}</td>
        <td class="row-actions">
          <button class="icon-btn" onclick='editCompany(${JSON.stringify(c).replace(/'/g, "&#39;")})'><i class="fa-solid fa-pen"></i></button>
          <button class="icon-btn danger" onclick="deleteCompany('${c.id}')"><i class="fa-solid fa-trash"></i></button>
        </td>
      </tr>
    `).join("") || `<tr><td colspan="5" class="empty-state">No companies yet.</td></tr>`;
  } catch {
    body.innerHTML = `<tr><td colspan="5" class="empty-state">Couldn't load companies.</td></tr>`;
  }
}

function openCompanyModal() {
  document.getElementById("companyModalTitle").textContent = "New company";
  document.getElementById("companyForm").reset();
  document.getElementById("companyId").value = "";
  document.getElementById("companyFormMsg").textContent = "";
  document.getElementById("companyModal").classList.add("open");
}

function editCompany(c) {
  document.getElementById("companyModalTitle").textContent = "Edit company";
  document.getElementById("companyId").value = c.id;
  document.getElementById("companyName").value = c.name || "";
  document.getElementById("companyLocation").value = c.location || "";
  document.getElementById("companyBlurb").value = c.blurb || "";
  document.getElementById("companyVerified").checked = !!c.verified;
  document.getElementById("companyFormMsg").textContent = "";
  document.getElementById("companyModal").classList.add("open");
}

async function deleteCompany(id) {
  if (!confirm("Delete this company? Jobs linked to it will be kept but unlinked.")) return;
  try {
    const res = await apiFetch(`${API}/companies/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error();
    showToast("Company deleted");
    loadCompanies();
    loadOverview();
  } catch {
    showToast("Couldn't delete company.");
  }
}

async function saveCompany(e) {
  e.preventDefault();
  const msgEl = document.getElementById("companyFormMsg");
  const id = document.getElementById("companyId").value;
  const payload = {
    name: document.getElementById("companyName").value.trim(),
    location: document.getElementById("companyLocation").value.trim(),
    blurb: document.getElementById("companyBlurb").value.trim(),
    verified: document.getElementById("companyVerified").checked,
  };

  try {
    const res = await apiFetch(`${API}/companies${id ? "/" + id : ""}`, {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error();

    closeModal("companyModal");
    showToast("Company saved");
    loadCompanies();
    loadOverview();
  } catch {
    msgEl.textContent = "Couldn't save company.";
    msgEl.className = "form-msg error";
  }
}

// ---------------------------------------------------------------
// Applications
// ---------------------------------------------------------------
async function loadApplications() {
  const filter = document.getElementById("appStatusFilter").value;
  const body = document.getElementById("appsBody");
  const statuses = ["Pending", "Reviewed", "Shortlisted", "Rejected", "Hired"];

  try {
    const url = `${API}/applications/admin${filter ? "?status=" + encodeURIComponent(filter) : ""}`;
    const res = await apiFetch(url);
    const data = await res.json();

    body.innerHTML = (data || []).map(a => `
      <tr>
        <td>${escapeHtml(a.full_name)}</td>
        <td>${escapeHtml(a.job_title || '—')}</td>
        <td>${escapeHtml(a.email)}${a.phone ? '<br><span style="color:var(--slate)">' + escapeHtml(a.phone) + '</span>' : ''}</td>
        <td>${a.resume_url ? `<a href="${a.resume_url}" target="_blank" class="icon-btn"><i class="fa-solid fa-file-arrow-down"></i></a>` : '—'}</td>
        <td>
          <select class="status-select" onchange="updateAppStatus('${a.id}', this.value)">
            ${statuses.map(s => `<option value="${s}" ${s === a.status ? "selected" : ""}>${s}</option>`).join("")}
          </select>
        </td>
        <td>${formatDate(a.applied_at)}</td>
      </tr>
    `).join("") || `<tr><td colspan="6" class="empty-state">No applications yet.</td></tr>`;
  } catch {
    body.innerHTML = `<tr><td colspan="6" class="empty-state">Couldn't load applications.</td></tr>`;
  }
}

async function updateAppStatus(id, status) {
  try {
    const res = await apiFetch(`${API}/applications/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error();
    showToast("Status updated");
    loadOverview();
  } catch {
    showToast("Couldn't update status.");
  }
}

// ---------------------------------------------------------------
// Modals
// ---------------------------------------------------------------
function wireModals() {
  document.getElementById("newJobBtn").addEventListener("click", openJobModal);
  document.getElementById("newCompanyBtn").addEventListener("click", openCompanyModal);
  document.getElementById("jobForm").addEventListener("submit", saveJob);
  document.getElementById("companyForm").addEventListener("submit", saveCompany);
  document.getElementById("appStatusFilter").addEventListener("change", loadApplications);

  document.querySelectorAll("[data-close]").forEach(btn => {
    btn.addEventListener("click", () => closeModal(btn.dataset.close));
  });
  document.querySelectorAll(".modal-overlay").forEach(overlay => {
    overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.classList.remove("open"); });
  });
}

function closeModal(id) {
  document.getElementById(id).classList.remove("open");
}

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------
function showToast(text) {
  const toast = document.getElementById("toast");
  toast.textContent = text;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2600);
}

function formatDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
