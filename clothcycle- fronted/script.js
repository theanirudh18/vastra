/* Vastra — Final Stable JS */
/* ==============================
     LOGIN / SIGNUP TAB SWITCH
============================== */
let leaderboardExpanded = false;

function switchTab(tab) {
  const loginForm = safeGet("loginPageForm");
  const signupForm = safeGet("signupPageForm");
  const tabButtons = document.querySelectorAll(".tab-btn");

  if (!loginForm || !signupForm) return;

  // Switch to SIGN IN
  if (tab === "signin") {
    loginForm.style.display = "block";
    signupForm.style.display = "none";

    tabButtons[0].classList.add("active");
    tabButtons[1].classList.remove("active");
  }

  // Switch to SIGN UP
  if (tab === "signup") {
    loginForm.style.display = "none";
    signupForm.style.display = "block";

    tabButtons[0].classList.remove("active");
    tabButtons[1].classList.add("active");
  }
}

/* ==============================
      CONFIG & UTILITIES
============================== */

function resolveApiBase() {
  const configured =
    window.VASTRA_API_BASE ||
    document.querySelector('meta[name="vastra-api-base"]')?.content?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const isLocalHost =
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1" ||
    /^192\.168\.\d+\.\d+$/.test(location.hostname) ||
    /^10\.\d+\.\d+\.\d+$/.test(location.hostname);

  if (isLocalHost) {
    return `${location.protocol}//${location.hostname}:5001/api`;
  }
  return `${location.origin}/api`;
}

const API_BASE = resolveApiBase();

function safeGet(id) {
  return document.getElementById(id) || null;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getInitials(name) {
  return String(name || "U")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(w => w[0].toUpperCase())
    .slice(0, 2)
    .join("");
}

async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem("token");

  const headers = { ...(options.headers || {}) };
  if (options.body && !headers["Content-Type"])
    headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = "Bearer " + token;

  try {
    const res = await fetch(API_BASE + endpoint, { ...options, headers });
    const txt = await res.text();
    let data = {};
    try {
      data = txt ? JSON.parse(txt) : {};
    } catch {}

    if (!res.ok) {
      const err = new Error(data.error || "Request failed");
      err.status = res.status;
      throw err;
    }
    return data;
  } catch (err) {
    if (err.status) throw err;
    throw new Error(err.message || "Network error");
  }
}

/* ==============================
           NAVIGATION
============================== */

function navigateTo(section) {
  document.querySelectorAll(".screen").forEach(s => (s.style.display = "none"));
  const el = safeGet(section);
  if (el) el.style.display = "";

  document.querySelectorAll(".nav-link").forEach(n => n.classList.remove("active"));
  document.querySelector(`[data-nav="${section}"]`)?.classList.add("active");

  if (section === "bins") loadBins();
  if (section === "profile") loadProfileToUI();
  if (section === "donate") loadMyPickups();
  
  if (section === "impact") {
    renderImpact();
    loadImpactLeaderboard(); // FIXED
  }
}

/* ==============================
            AUTH SYSTEM
============================== */

function getStoredUser() {
  try {
    const parsed = JSON.parse(localStorage.getItem("user") || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    localStorage.removeItem("user");
    return {};
  }
}

function updateAuthUI() {
  const navAuth = safeGet("nav-auth");
  const user = getStoredUser();
  if (!navAuth) return;

  if (user?.id) {
    navAuth.innerText = user.name || "Profile";
    navAuth.dataset.nav = "profile";
  } else {
    navAuth.innerText = "Sign In";
    navAuth.dataset.nav = "login";
  }
}

async function handleSignupPage(e) {
  e.preventDefault();

  const btn = safeGet("signupSubmitBtn");
  const name = safeGet("signup_name").value.trim();
  const email = safeGet("signup_email").value.trim();
  const password = safeGet("signup_pass").value;

  if (btn) btn.disabled = true;
  try {
    const res = await apiFetch("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ name, email, password })
    });

    // 🟢 SIGNUP SUCCESS — show message
    alert("Thank you for registering!");

    // Save data and continue
    localStorage.setItem("token", res.token);
    localStorage.setItem("user", JSON.stringify(res.user));
    updateAuthUI();
    navigateTo("home");

  } catch (err) {

    // 🛑 SIGNUP FAILED — detect exact backend error
    const msg = err.message.toLowerCase();

    if (msg.includes("registered")) {
      alert("Signup failed: Email already registered.");
    } else {
      alert("Signup failed: " + err.message);
    }

    return; // stop execution
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function handleLoginPage(e) {
  e.preventDefault();
  const btn = safeGet("loginSubmitBtn");
  const email = safeGet("login_email").value.trim();
  const password = safeGet("login_pass").value;

  if (btn) btn.disabled = true;
  try {
    const res = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });

    localStorage.setItem("token", res.token);
    localStorage.setItem("user", JSON.stringify(res.user));
    updateAuthUI();
    navigateTo("home");
  } catch (err) {
    alert("Login failed: " + err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

function signOut() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  updateAuthUI();
  navigateTo("login");
}

/* ==============================
       BINS + MAP SECTION
============================== */

let leafletMap = null;
let leafletMarkers = [];

function initLeafletMap() {
  const map = safeGet("mapContainer");
  if (!map || leafletMap) return;

  leafletMap = L.map("mapContainer").setView([13.036, 77.60], 13);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(leafletMap);
}

async function loadBins() {
  initLeafletMap();
  const list = safeGet("binsList");
  if (!list) return;

  list.innerHTML = "<div class='muted'>Loading bins...</div>";

  try {
    const bins = await apiFetch("/bins");
    list.innerHTML = "";

    leafletMarkers.forEach(m => leafletMap.removeLayer(m));
    leafletMarkers = [];

    bins.forEach(b => {
      const card = document.createElement("div");
      card.className = "bin-card";
      card.innerHTML = `
        <div class="title">${escapeHtml(b.name)}</div>
        <div class="muted small">${escapeHtml(b.address)}</div>
        <button class="btn small btn-primary" type="button">View</button>
      `;
      card.querySelector("button").onclick = () => openBinDetails(b.bin_code);
      list.appendChild(card);

      const marker = L.marker([b.latitude, b.longitude]).addTo(leafletMap);
      marker.bindPopup(`${escapeHtml(b.name)}<br>${escapeHtml(b.address)}`);
      leafletMarkers.push(marker);
    });

    safeGet("bins-count").innerText = bins.length;
  } catch (err) {
    list.innerHTML = `<div class="muted">Error: ${escapeHtml(err.message)}</div>`;
  }
}

async function openBinDetails(binCode) {
  try {
    let bin;
    const encoded = encodeURIComponent(binCode);
    try { bin = await apiFetch(`/bins/code/${encoded}`); }
    catch { bin = await apiFetch(`/bins/${encoded}`); }

    safeGet("binActionModal")?.remove();

    const modal = document.createElement("div");
    modal.id = "binActionModal";
    modal.style = `
      position:fixed; inset:0; background:#0008;
      display:flex; justify-content:center; align-items:center;
      z-index:999;
    `;

    modal.innerHTML = `
      <div style="
        background:white; padding:25px; border-radius:18px; 
        width:340px; text-align:center;
      ">
        <h3>${escapeHtml(bin.name)}</h3>
        <p class="muted">${escapeHtml(bin.address)}</p>

        <!-- GET DIRECTIONS -->
        <button class="btn btn-primary" id="binDirectionsBtn" type="button" style="width:100%; margin-top:15px;">
          Get Directions
        </button>

        <!-- CANCEL -->
        <button class="btn btn-ghost" id="binCancelBtn" type="button" style="width:100%; margin-top:12px;">
          Cancel
        </button>
      </div>
    `;

    document.body.appendChild(modal);

    safeGet("binDirectionsBtn").onclick = () => getBinDirections(bin.latitude, bin.longitude);
    safeGet("binCancelBtn").onclick = closeBinActionModal;

  } catch (err) {
    alert("Unable to load bin details.");
  }
}
function closeBinActionModal() {
  const modal = document.getElementById("binActionModal");
  if (modal) modal.remove();
}

/* ==============================
       to get directions
============================== */
function getBinDirections(lat, lng) {
  if (!lat || !lng) {
    alert("Location not available for this bin.");
    return;
  }

  const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  window.open(url, "_blank");
}



/* ==============================
        DONATION MODAL
============================== */

function openDonateModal(bin) {
  safeGet("donateModal")?.remove();

  const modal = document.createElement("div");
  modal.id = "donateModal";
  modal.style = `
    position:fixed; inset:0; background:#0008;
    display:flex; justify-content:center; align-items:center; z-index:999;
  `;

  modal.innerHTML = `
    <div style="background:white;padding:20px;border-radius:14px;width:350px;">
      <h3>${escapeHtml(bin.name)}</h3>
      <p>${escapeHtml(bin.address)}</p>

     <div class="donate-field">
  <label>Items (1–50)</label>
  <input id="don_items" type="number" value="1" min="1" max="50" step="1">
</div>

<div class="donate-field" style="margin-top:14px;">
  <label>Weight (kg, 0.1–25)</label>
  <input id="don_kg" type="number" value="1" min="0.1" max="25" step="0.01">
</div>


      <button class="btn btn-primary" id="submitDonationBtn" type="button" style="width:100%">Submit</button>
      <button class="btn btn-ghost" id="cancelDonationBtn" type="button" style="width:100%;margin-top:8px;">Cancel</button>
    </div>
  `;
  document.body.appendChild(modal);
  safeGet("submitDonationBtn").onclick = () => submitDonation(bin.bin_code);
  safeGet("cancelDonationBtn").onclick = closeDonateModal;
}

function closeDonateModal() {
  safeGet("donateModal")?.remove();
}

/* ==============================
       DONATION SUBMISSION
============================== */

async function submitDonation(binCode) {
  const token = localStorage.getItem("token");
  if (!token) {
    alert("Please sign in to log a donation.");
    closeDonateModal();
    navigateTo("login");
    return;
  }

  const user = getStoredUser();
  const items = Number(safeGet("don_items").value);
  const kg = Number(safeGet("don_kg").value);
  const submitBtn = safeGet("submitDonationBtn");

  if (submitBtn) submitBtn.disabled = true;
  try {
    // User ID is always derived from the JWT on the server.
    const res = await apiFetch("/scan", {
      method: "POST",
      body: JSON.stringify({ binCode, items, kg })
    });

    user.points = (Number(user.points) || 0) + res.awardedPoints;
    user.donations = (Number(user.donations) || 0) + items;
    localStorage.setItem("user", JSON.stringify(user));

    closeDonateModal();
    loadProfileToUI();
    renderImpact();
    loadImpactLeaderboard();

    if (Array.isArray(res.newBadges) && res.newBadges.length > 0) {
      const latest = res.newBadges[res.newBadges.length - 1];
      showBadgePopup(latest.name, latest.icon);
    } else {
      showSimpleSuccess();
    }
  } catch (err) {
    if (err.status === 401) {
      closeDonateModal();
      signOut();
      return;
    }
    alert("Donation failed: " + err.message);
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

/* ==============================
        QR SCANNER (3 Alerts)
============================== */

let html5QrCode = null;
let isScanning = false;

async function startQRScanner() {
  const area = safeGet("qr-reader");
  if (!area) return alert("Scanner area missing.");

  try {
    if (!html5QrCode) html5QrCode = new Html5Qrcode("qr-reader");

    await html5QrCode.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: 250 },
      decoded => handleQRCodeSuccess(decoded)
    );

    isScanning = true;
    alert("Scanner started successfully.");

  } catch {
    alert("Camera permission denied. Please allow camera access.");
  }
}

async function stopQRScanner() {
  if (!html5QrCode || !isScanning) return;

  try {
    await html5QrCode.stop();
    html5QrCode.clear();
  } catch (err) {
    console.warn("QR scanner stop error:", err);
  } finally {
    isScanning = false;
  }
}

async function handleQRCodeSuccess(text) {
  await stopQRScanner();

  let binCode = text;
  try {
    const obj = JSON.parse(text);
    if (obj.binCode) binCode = obj.binCode;
  } catch {}

  showScanSuccessModal(binCode);
}

/* ==============================
      SCAN SUCCESS MODAL
============================== */

function showScanSuccessModal(binCode) {
  safeGet("scanSuccessModal")?.remove();

  const modal = document.createElement("div");
  modal.id = "scanSuccessModal";
  modal.className = "scan-modal";

  modal.innerHTML = `
    <div class="scan-modal-card">
      <h3>Scan Successful!</h3>
      <p class="muted">Bin: <strong>${escapeHtml(binCode)}</strong></p>

      <button class="btn btn-primary" id="proceedToDonateBtn" type="button">
        Proceed to Donate
      </button>
      <button class="btn btn-ghost" id="closeScanModalBtn" type="button">Close</button>
    </div>
  `;

  document.body.appendChild(modal);
  safeGet("proceedToDonateBtn").onclick = async () => {
    closeScanModal();
    try {
      const encoded = encodeURIComponent(binCode);
      const bin = await apiFetch(`/bins/code/${encoded}`);
      openDonateModal(bin);
    } catch (err) {
      alert("Could not verify scanned bin: " + err.message);
    }
  };
  safeGet("closeScanModalBtn").onclick = closeScanModal;
}

function closeScanModal() {
  safeGet("scanSuccessModal")?.remove();
}

/* ==============================
   PROFILE & HISTORY
============================== */

function renderDonationHistory(history) {
  const container = safeGet("donationHistory");
  const filterDropdown = safeGet("donationMonthFilter");

  container.innerHTML = "";

  if (!history || history.length === 0) {
    container.innerHTML = "<p>No donations yet.</p>";
    return;
  }

  // Sort latest first
  history = history.sort((a, b) => {
    const dateA = new Date(a.date || a.created_at || a.timestamp || a.time);
    const dateB = new Date(b.date || b.created_at || b.timestamp || b.time);
    return dateB - dateA;
  });

  const SHOW_LIMIT = 10;
  let showingFull = false;

  // Helpers
  function formatMonthTitle(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleString("en-US", { month: "long", year: "numeric" });
  }

  function getDonationDate(item) {
    return item.date || item.created_at || item.timestamp || item.time;
  }

  // Build list of unique months for dropdown
  const months = [...new Set(history.map(item => formatMonthTitle(getDonationDate(item))))];

  // Add "All Months" option
  filterDropdown.innerHTML = `<option value="all">All Donations</option>` +
    months.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join("");

  // Rendering function
  function render() {
    container.innerHTML = "";

    const selectedMonth = filterDropdown.value;

    // Filter by month or show last 10 donations
    let listToShow;

    if (selectedMonth === "all") {
      listToShow = showingFull ? history : history.slice(0, SHOW_LIMIT);
    } else {
      listToShow = history.filter(item =>
        formatMonthTitle(getDonationDate(item)) === selectedMonth
      );
    }

    // Group items by month
    const grouped = {};
    listToShow.forEach(item => {
      const key = formatMonthTitle(getDonationDate(item));
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(item);
    });

    // Render groups
    Object.keys(grouped).forEach(month => {
      // Month Header
      const header = document.createElement("div");
      header.className = "month-header";
      header.innerText = month;
      container.appendChild(header);

      // Items
      grouped[month].forEach(item => {
        const donationDate = getDonationDate(item);
        const div = document.createElement("div");
        div.className = "donation-item";
        div.innerHTML = `
          <strong>${escapeHtml(item.items)} items — ${Number(item.weight_kg).toFixed(2)}kg</strong><br>
          <span class="muted">${escapeHtml(formatDonationDate(donationDate))}</span>
        `;
        container.appendChild(div);
      });
    });

    // SEE MORE button appears ONLY in "all" mode
    if (selectedMonth === "all" && history.length > SHOW_LIMIT) {
      const btn = document.createElement("button");
      btn.className = "see-more-btn";
      btn.innerText = showingFull ? "Show Less" : "See More";
      btn.onclick = () => {
        showingFull = !showingFull;
        render();
      };
      container.appendChild(btn);
    }
  }

  // Render initially
  render();

  // Update when month is changed
  filterDropdown.onchange = () => {
    showingFull = false; // reset
    render();
  };
}
// Format date utility
function formatDonationDate(dateStr) {
  const d = new Date(dateStr);

  if (isNaN(d)) return "Invalid Date";

  return d.toLocaleString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}



async function loadProfileToUI() {
  const token = localStorage.getItem("token");
  if (!token) return;

  try {
    const data = await apiFetch("/user/me");

    const profile = data.profile;
    const history = data.history || [];
    const badges = data.badges || [];

    localStorage.setItem("user", JSON.stringify(profile));
    updateAuthUI();

    safeGet("profileName").innerText = profile.name;
    safeGet("profileEmail").innerText = profile.email;
    safeGet("profilePoints").innerText = profile.points;

    const totalKg = data.totalKg !== undefined
      ? Number(data.totalKg)
      : history.reduce((a, b) => a + Number(b.weight_kg || 0), 0);
    const families = data.familiesHelped !== undefined
      ? Number(data.familiesHelped)
      : history.reduce((a, b) => a + Math.floor(b.items / 2), 0);

    safeGet("profileKg").innerText = totalKg.toFixed(2);
    safeGet("profileFam").innerText = families;
    safeGet("profileAvatar").innerText = getInitials(profile.name);

    renderDonationHistory(history);

    // Server-computed badges
    const badgeContainer = safeGet("profileBadges");
    badgeContainer.innerHTML = "";

    badges.forEach(b => {
      const earned = Boolean(b.earned);
      const div = document.createElement("div");
      div.className = "badge-item " + (earned ? "unlocked" : "locked");
      div.title = `${b.description || ""} (${b.min_kg} kg)`;
      div.innerHTML = `<span>${earned ? escapeHtml(b.icon) : "🔒"}</span> ${escapeHtml(b.name)}`;
      badgeContainer.appendChild(div);
    });
  } catch (err) {
    if (err.status === 401) {
      signOut();
      return;
    }
    console.error("Profile load failed:", err);
  }
}

/* ==============================
            IMPACT
============================== */

async function renderImpact() {
  try {
    const d = await apiFetch("/leaderboard/impact");

    safeGet("impact-kg").innerText = d.kg;
    safeGet("impact-families").innerText = d.families;
    safeGet("impact-co2").innerText = d.co2;

    safeGet("cnt-kg").innerText = d.kg;
    safeGet("cnt-fam").innerText = d.families;

  } catch {}
}

/* ==============================
   IMPACT PAGE LEADERBOARD
============================== */

async function loadImpactLeaderboard() {
  const listBox = safeGet("impactLeaderboard");
  const topBox = safeGet("topDonorDetails");
  const toggleBtn = safeGet("toggleLeaderboardBtn");

  if (!listBox || !topBox) return;

  listBox.innerHTML = "<div class='muted'>Loading...</div>";

  try {
    const leaders = await apiFetch("/leaderboard");

    if (!leaders || !leaders.length) {
      topBox.innerHTML = "";
      listBox.innerHTML = "<div class='muted'>No donors yet</div>";
      if (toggleBtn) toggleBtn.style.display = "none";
      return;
    }

    // Top donor
    const top = leaders[0];
    const topKg = Number(top.total_kg ?? 0);
    const maxKg = Math.max(topKg, 1);
    topBox.innerHTML = `
      <div class="top-donor-highlight">
        <h3 style="margin:0">${escapeHtml(top.name)}</h3>
        <div style="margin-top:6px"><strong>${escapeHtml(topKg)} kg donated</strong></div>
        <div class="lb-progress"><div class="lb-progress-fill" style="width:100%"></div></div>
      </div>
    `;

    // choose slice
    const display = leaderboardExpanded ? leaders : leaders.slice(0,5);

    listBox.innerHTML = display.map((u, idx) => {
      const userKg = Number(u.total_kg ?? 0);
      const pct = Math.min(100, Math.max(0, (userKg / maxKg) * 100));
      return `
      <div class="leaderboard-item">
        <div style="display:flex;align-items:center;">
          <div class="rank-badge">${idx + 1}</div>
          <div class="lb-avatar">${escapeHtml(getInitials(u.name))}</div>
          <div>${escapeHtml(u.name)}</div>
        </div>
        <div style="text-align:right;min-width:120px;">
          <div><strong>${escapeHtml(userKg)} kg</strong></div>
          <div class="lb-progress" style="width:110px;"><div class="lb-progress-fill" style="width:${pct}%"></div></div>
        </div>
      </div>
    `;
    }).join("");

    // toggle visibility
    if (toggleBtn) {
      if (leaders.length <= 5) toggleBtn.style.display = "none";
      else { toggleBtn.style.display = "inline-block"; toggleBtn.innerText = leaderboardExpanded ? "See Less" : "See More"; }
    }

  } catch (err) {
    console.error("loadImpactLeaderboard error:", err);
    listBox.innerHTML = "<div class='muted'>Failed to load leaderboard</div>";
    if (toggleBtn) toggleBtn.style.display = "none";
  }
}




/* ==============================
         INIT APP
============================== */

function init() {
  document.querySelectorAll(".nav-link").forEach(n =>
    n.addEventListener("click", e => {
      e.preventDefault();
      navigateTo(n.dataset.nav);
      safeGet("mainNav")?.classList.remove("open");
      document.querySelector(".mobile-menu-toggle")?.classList.remove("active");
    })
  );

  updateAuthUI();

  if (localStorage.getItem("token")) navigateTo("home");
  else navigateTo("login");

  renderImpact();
}

window.addEventListener("load", init);

function toggleMobileMenu() {
  safeGet("mainNav")?.classList.toggle("open");
  document.querySelector(".mobile-menu-toggle")?.classList.toggle("active");
}

async function loadMyPickups() {
  const box = safeGet("myPickupsList");
  const minLabel = safeGet("pickupMinKgLabel");
  const kgInput = safeGet("d_kg");
  const dateInput = safeGet("d_date");
  if (!box) return;

  if (dateInput && !dateInput.value) {
    const todayIst = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    dateInput.min = todayIst;
    dateInput.value = todayIst;
  }

  if (!localStorage.getItem("token")) {
    box.innerHTML = `<p class="muted">Please sign in to view or submit pickup requests.</p>`;
    return;
  }

  box.innerHTML = `<p class="muted">Loading pickup requests...</p>`;

  try {
    const data = await apiFetch("/pickups/mine");
    if (minLabel) minLabel.innerText = String(data.minKg);
    if (kgInput) {
      kgInput.min = String(data.minKg);
      kgInput.max = String(data.maxKg);
    }

    const requests = data.requests || [];
    if (!requests.length) {
      box.innerHTML = `<p class="muted">No pickup requests yet.</p>`;
      return;
    }

    box.innerHTML = "";
    requests.forEach(r => {
      const card = document.createElement("div");
      card.className = "donation-item";
      const canCancel = r.status === "pending" || r.status === "scheduled";
      card.innerHTML = `
        <strong>${escapeHtml(r.estimated_kg)} kg — ${escapeHtml(String(r.status).toUpperCase())}</strong><br>
        <span>${escapeHtml(r.address)}</span><br>
        <span class="muted">Date: ${escapeHtml(r.preferred_date)} · Phone: ${escapeHtml(r.phone)}</span>
        ${r.notes ? `<br><span class="muted">Notes: ${escapeHtml(r.notes)}</span>` : ""}
        ${canCancel ? `<div style="margin-top:8px;"><button class="btn small btn-outline" type="button">Cancel Request</button></div>` : ""}
      `;
      if (canCancel) {
        card.querySelector("button").onclick = () => cancelPickup(r.id);
      }
      box.appendChild(card);
    });
  } catch (err) {
    if (err.status === 401) {
      signOut();
      return;
    }
    box.innerHTML = `<p class="muted">Error: ${escapeHtml(err.message)}</p>`;
  }
}

async function cancelPickup(id) {
  if (!confirm("Cancel this pickup request?")) return;
  try {
    await apiFetch(`/pickups/${encodeURIComponent(id)}/cancel`, { method: "PATCH" });
    loadMyPickups();
  } catch (err) {
    if (err.status === 401) {
      signOut();
      return;
    }
    alert("Could not cancel request: " + err.message);
  }
}

async function handleDonate(e) {
  e.preventDefault();
  if (!localStorage.getItem("token")) {
    alert("Please sign in to submit a pickup request.");
    navigateTo("login");
    return;
  }

  const btn = safeGet("pickupSubmitBtn");
  const address = safeGet("d_address").value.trim();
  const phone = safeGet("d_phone").value.trim();
  const estimatedKg = Number(safeGet("d_kg").value);
  const preferredDate = safeGet("d_date").value.trim();
  const notes = safeGet("d_notes").value.trim();

  if (btn) btn.disabled = true;
  try {
    await apiFetch("/pickups", {
      method: "POST",
      body: JSON.stringify({ address, phone, estimatedKg, preferredDate, notes })
    });
    alert("Pickup request submitted! (Pickup requests do not award points or badges.)");
    e.target.reset();
    loadMyPickups();
  } catch (err) {
    if (err.status === 401) {
      signOut();
      return;
    }
    alert("Pickup request failed: " + err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

function handleContactForm(e) {
  e.preventDefault();
  alert("Thanks for reaching out! Contact submissions are demo-only for now.");
  e.target.reset();
}

/* ==============================
   GLOBAL EXPORTS FOR HTML
============================== */

window.startQRScanner = startQRScanner;
window.stopQRScanner = stopQRScanner;
window.toggleMobileMenu = toggleMobileMenu;
window.handleDonate = handleDonate;
window.handleContactForm = handleContactForm;
window.openBinDetails = openBinDetails;
window.submitDonation = submitDonation;
window.signOut = signOut;
window.navigateTo = navigateTo;
window.closeScanModal = closeScanModal;

window.centerOnUserLocation = centerOnUserLocation;

function centerOnUserLocation() {
  if (!leafletMap) return;

  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(pos => {
      leafletMap.setView([pos.coords.latitude, pos.coords.longitude], 15);
    }, () => {
      alert("Unable to fetch your location.");
    });
  } else {
    alert("Geolocation is not supported by your device.");
  }
}
function toggleLeaderboard() {
  leaderboardExpanded = !leaderboardExpanded;

  const btn = safeGet("toggleLeaderboardBtn");
  if (btn) btn.innerText = leaderboardExpanded ? "See Less" : "See More";

  loadImpactLeaderboard();

  setTimeout(() => {
    if (leaderboardExpanded) {
      // Smooth scroll downward to the expanded list
      const leaderboardTop = safeGet("impactLeaderboard")?.offsetTop || 0;
      window.scrollTo({
        top: leaderboardTop - 100,
        behavior: "smooth"
      });
    } else {
      // Scroll back to the top donor section
      const topDonorTop = safeGet("topDonorCard")?.offsetTop || 0;
      window.scrollTo({
        top: topDonorTop - 80,
        behavior: "smooth"
      });
    }
  }, 200);
}
// Simple toast for donation success
function showSimpleSuccess() {
  const old = document.getElementById("simpleSuccessToast");
  if (old) old.remove();

  const toast = document.createElement("div");
  toast.id = "simpleSuccessToast";

  toast.innerHTML = `
    <span class="checkmark">✔</span>
    Donation Successful
  `;

  document.body.appendChild(toast);

  // Fade + scale in
  setTimeout(() => {
    toast.style.opacity = "1";
    toast.style.transform = "translate(-50%, -50%) scale(1)";
  }, 20);

  // Fade + scale out
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translate(-50%, -50%) scale(0.9)";
    setTimeout(() => toast.remove(), 300);
  }, 1500);
}
// Badge popup notification
function showBadgePopup(badgeName, badgeIcon) {
  const old = document.getElementById("badgePopup");
  if (old) old.remove();

  const div = document.createElement("div");
  div.id = "badgePopup";
  div.innerHTML = `${escapeHtml(badgeIcon)} Badge Unlocked: <br> <strong>${escapeHtml(badgeName)}</strong>`;

  document.body.appendChild(div);

  // Fade-in animation
  setTimeout(() => {
    div.style.opacity = "1";
    div.style.transform = "translate(-50%, -50%) scale(1)";
  }, 20);

  // Auto remove
  setTimeout(() => {
    div.style.opacity = "0";
    div.style.transform = "translate(-50%, -50%) scale(0.8)";
    setTimeout(() => div.remove(), 300);
  }, 2000);
}

