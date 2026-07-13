//  UTILS (must be first  used by everything below) 
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

//  STATE 
let D = {}, tab = "Today", chartData = null;
let pinBuffer = "";
let calYear = new Date().getFullYear(), calMonth = new Date().getMonth();
let deferredInstallPrompt = null;
let _sheetDragY = 0, _sheetStartY = 0;


//  SPLASH SCREEN 
function hideSplash() {
  const splash = $("#splash");
  if (!splash) return;
  splash.classList.add("hide");
  setTimeout(() => { splash.style.display = "none"; }, 600);
}

//  PWA INSTALL PROMPT 
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  deferredInstallPrompt = e;
  setTimeout(() => {
    const banner = $("#install-banner");
    if (banner) banner.classList.remove("hidden");
  }, 3000);
});

function installApp() {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  deferredInstallPrompt.userChoice.then(() => {
    deferredInstallPrompt = null;
    dismissInstall();
  });
}

function dismissInstall() {
  const banner = $("#install-banner");
  if (banner) banner.classList.add("hidden");
}

window.addEventListener("appinstalled", () => {
  dismissInstall();
  deferredInstallPrompt = null;
});
const esc = s => (s||"").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = d => { const dt = new Date(d); return isNaN(dt) ? "" : dt.toLocaleDateString("en-IN",{day:"numeric",month:"short"}); };
const today = () => new Date().toISOString().slice(0,10);
const clamp = (v,min,max) => Math.min(max, Math.max(min, v));

const muscleEmoji = m => ({
  chest:"", biceps:"", triceps:"", back:"", shoulders:"",
  legs:"", quads:"", glutes:"", traps:"", "rear delts":"",
  forearms:"", core:"", abs:""
}[(m||"").toLowerCase()] || "");

const tabTitles = {
  Today:"Today", Body:"Body", Food:"Nutrition",
  Sleep:"Sleep", Habits:"Habits", Calendar:"Calendar",
  Work:"Work & Growth", Brain:"Brain AI",
  Weight:"Weight & Body", Mood:"Mood Tracker",
  Goals:"Targets & Goals", Photos:"Progress Gallery"
};
const tabSubs = {
  Today:"Your performance overview", Body:"Workouts & cardio",
  Food:"Vegetarian  No banana ", Sleep:"Rest & recovery",
  Habits:"Daily checklist", Calendar:"Activity history",
  Work:"Career & projects", Brain:"AI pattern analysis",
  Weight:"Track your physique", Mood:"Emotional log",
  Goals:"Set your targets", Photos:"Visual progress"
};

//  API & OFFLINE QUEUE 
async function api(u, o = {}) {
  try {
    const r = await fetch(u, { headers: {"Content-Type":"application/json"}, ...o });
    if (r.status === 401) { showLock(); throw 0; }
    return r.json();
  } catch(e) {
    if (e === 0) throw e; // Auth error
    if (o.method && o.method !== 'GET') {
      const q = JSON.parse(localStorage.getItem('offlineQ') || '[]');
      q.push({ u, o });
      localStorage.setItem('offlineQ', JSON.stringify(q));
      toast('Saved offline. Will sync when back online.', 'warning');
      return { _offline: true };
    }
    throw e;
  }
}

async function syncOffline() {
  const q = JSON.parse(localStorage.getItem('offlineQ') || '[]');
  if (!q.length) return;
  toast(`Syncing ${q.length} offline changes...`, 'info');
  let success = 0;
  for (const item of q) {
    try {
      await fetch(item.u, { headers: {"Content-Type":"application/json"}, ...item.o });
      success++;
    } catch(e) { break; } // stop if offline again
  }
  if (success === q.length) {
    localStorage.removeItem('offlineQ');
    toast('Offline sync complete!', 'success');
  } else {
    localStorage.setItem('offlineQ', JSON.stringify(q.slice(success)));
  }
}
function showLock() { $("#shell").classList.add("hidden"); $("#lock").classList.remove("hidden"); }

//  PIN NUMPAD 
function pinKey(n) {
  if (pinBuffer.length >= 6) return;
  pinBuffer += String(n);
  updateDots();
  if (pinBuffer.length >= 4) { setTimeout(login, 150); }  // auto-submit after 4 digits
}
function pinClear() {
  pinBuffer = pinBuffer.slice(0, -1);
  updateDots();
}
function updateDots() {
  const dots = $$("#pin-dots span");
  dots.forEach((d, i) => d.classList.toggle("filled", i < pinBuffer.length));
}

//  AUTH 
async function login() {
  if (!pinBuffer) return;
  try {
    await api("/api/login", { method:"POST", body: JSON.stringify({ pin: pinBuffer }) });
    $("#lock").classList.add("hidden");
    $("#shell").classList.remove("hidden");
    load();
  } catch {
    $("#err").textContent = "Wrong PIN";
    pinBuffer = "";
    updateDots();
    // shake animation
    const card = $(".login-card");
    card.style.animation = "none";
    requestAnimationFrame(() => { card.style.animation = "shake 0.4s ease"; });
  }
}

async function boot() {
  try {
    const m = await api("/api/me");
    if (m && m.authenticated) { // Added check for m due to offline logic returning {_offline:true}
      $("#lock").classList.add("hidden");
      $("#shell").classList.remove("hidden");
      await syncOffline(); // Flush offline queue
      load();
    } else {
      $("#lock").classList.remove("hidden");
    }
  } catch {
    $("#lock").classList.remove("hidden");
  }
}

async function load() {
  showSkeleton();
  D = await api("/api/dashboard");
  render();
}

//  SKELETON LOADER 
function showSkeleton() {
  const app = $("#app");
  if (!app) return;
  app.innerHTML = `
    <div class="skel-hdr"><div class="skel skel-lg"></div><div class="skel skel-sm" style="margin-left:auto;width:36px;height:36px;border-radius:12px"></div></div>
    <div class="skel-card">
      <div class="skel skel-ring"></div>
      <div style="flex:1;display:flex;flex-direction:column;gap:12px">
        <div class="skel" style="height:12px;width:80%"></div>
        <div class="skel" style="height:12px;width:60%"></div>
        <div class="skel" style="height:12px;width:70%"></div>
        <div class="skel" style="height:12px;width:50%"></div>
      </div>
    </div>
    <div class="skel-card" style="height:120px"></div>
    <div class="skel-card" style="height:90px"></div>
    <div class="skel-card" style="height:140px"></div>`;
}

//  TOAST SYSTEM 
function toast(msg, type = 'info', duration = 3000) {
  let container = $("#toast-container");
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  const icons = { success: '✓', error: '✕', info: 'ℹ', warning: '!' };
  t.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ'}</span><span class="toast-msg">${msg}</span>`;
  container.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    t.addEventListener('transitionend', () => t.remove(), { once: true });
  }, duration);
}


//  NAVIGATION 
const TAB_ORDER = ['Today','Body','Food','Sleep','Habits','Calendar','Work','Brain','Weight','Mood','Goals','Photos'];

// FAB config per tab
const TAB_FAB = {
  Today:    { icon: '+', title: 'Quick Log', action: 'openQuickLog()' },
  Body:     { icon: '🏋', title: 'Log Workout', action: "openQuickLog()" },
  Food:     { icon: '🍽', title: 'Log Meal', action: 'openQuickLog()' },
  Sleep:    { icon: '🌙', title: 'Log Sleep', action: 'openQuickLog()' },
  Habits:   { icon: '✓', title: 'Check In', action: 'openQuickLog()' },
  Brain:    { icon: '💡', title: 'Ask AI', action: "$('#brain-q')?.focus()" },
  Goals:    { icon: '+', title: 'Add Goal', action: 'openQuickLog()' },
  Weight:   { icon: '⚖', title: 'Log Weight', action: 'openQuickLog()' },
  Mood:     { icon: '😊', title: 'Log Mood', action: 'openQuickLog()' },
  Photos:   { icon: '📷', title: 'Add Photo', action: "$('#photo-upload-input')?.click()" },
  Calendar: { icon: null },
  Work:     { icon: '+', title: 'Log Session', action: 'openQuickLog()' },
};

function updateFab(name) {
  const fab = $("#fab");
  if (!fab) return;
  const cfg = TAB_FAB[name];
  if (!cfg || !cfg.icon) { fab.style.display = 'none'; return; }
  fab.style.display = '';
  fab.title = cfg.title || '';
  fab.onclick = new Function(cfg.action);
  const isEmoji = cfg.icon !== '+'  && cfg.icon !== '✓';
  fab.innerHTML = isEmoji
    ? `<span style="font-size:20px;line-height:1">${cfg.icon}</span>`
    : `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`;
}

function switchTab(name, direction) {
  const prevIdx = TAB_ORDER.indexOf(tab);
  const nextIdx = TAB_ORDER.indexOf(name);
  if (direction === undefined) direction = nextIdx >= prevIdx ? 'forward' : 'back';
  tab = name;
  $$(".nav-item").forEach(b => b.classList.remove("active"));
  const btn = $(`#nav-${name}`);
  if (btn) btn.classList.add("active");
  const ht = $("#header-title"), hs = $("#header-sub");
  if (ht) ht.textContent = tabTitles[name] || name;
  if (hs) hs.textContent = tabSubs[name] || "";
  updateFab(name);
  render(direction);
  $(".content-wrap")?.scrollTo({ top: 0, behavior: "instant" });
}

function render(direction = 'forward') {
  const views = { Today, Body, Food, Sleep, Habits, Calendar, Work, Brain, Weight, Mood, Goals, Photos };
  const app = $("#app");
  app.classList.remove("slide-in-right","slide-in-left","slide-out-right","slide-out-left");
  app.innerHTML = views[tab]();
  const cls = direction === 'back' ? 'slide-in-left' : 'slide-in-right';
  void app.offsetWidth;
  app.classList.add(cls);
  // Staggered card entry animation
  requestAnimationFrame(() => {
    $$(".app-card, .rings-card, .streak-card, .water-card, .chart-card, .score-hero, .stat-chip, .weekly-tile").forEach((el, i) => {
      el.style.animationDelay = `${i * 38}ms`;
      el.classList.add('card-enter');
    });
    $$(".bar-fill, .protein-bar-fill").forEach(el => {
      const w = el.dataset.w;
      if (w !== undefined) el.style.width = w + "%";
    });
    if (tab === "Today") { drawCharts(); updateHabitRing(); }
    if (tab === "Habits") updateHabitRing();
    if (tab === "Calendar") buildCalendar();
    if (tab === "Sleep") setTimeout(drawSleepChart, 150);
    if (tab === "Weight") setTimeout(drawWeightChart, 150);
    setTimeout(initRipples, 120);
  });
}

//  QUICK LOG SHEET  (with drag-to-dismiss)
function openQuickLog() {
  const sheet = $(".bottom-sheet");
  const overlay = $(".sheet-overlay");
  if (!sheet) return;
  sheet.classList.add("open");
  sheet.style.transform = '';
  overlay.classList.add("active");
  const fab = $("#fab");
  if (fab) fab.classList.add("open");
  setTimeout(() => $("#log-input")?.focus(), 350);
  initSheetDrag(sheet, overlay);
}
function closeQuickLog() {
  const sheet = $(".bottom-sheet");
  const overlay = $(".sheet-overlay");
  if (!sheet) return;
  sheet.style.transform = '';
  sheet.classList.remove("open");
  overlay.classList.remove("active");
  const fab = $("#fab");
  if (fab) fab.classList.remove("open");
  const input = $("#log-input");
  if (input) input.blur();
}
function initSheetDrag(sheet, overlay) {
  const handle = sheet.querySelector('.sheet-handle');
  if (!handle || handle._dragInit) return;
  handle._dragInit = true;
  let startY = 0, curY = 0;
  const onStart = e => {
    startY = e.touches ? e.touches[0].clientY : e.clientY;
    curY = 0;
    sheet.style.transition = 'none';
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd);
  };
  const onMove = e => {
    const y = (e.touches ? e.touches[0].clientY : e.clientY) - startY;
    if (y > 0) {
      curY = y;
      sheet.style.transform = `translateY(${y}px)`;
      overlay.style.opacity = String(1 - y / 320);
      e.preventDefault();
    }
  };
  const onEnd = () => {
    sheet.style.transition = '';
    overlay.style.opacity = '';
    document.removeEventListener('touchmove', onMove);
    document.removeEventListener('touchend', onEnd);
    if (curY > 100) {
      closeQuickLog();
    } else {
      sheet.style.transform = '';
    }
  };
  handle.addEventListener('touchstart', onStart, { passive: true });
}

//  AVERAGES 
function averages() {
  const keys = ["energy","focus","recovery","sleep"], o = {};
  for (const k of keys) {
    const vals = D.logs.map(x => x.metrics?.[k]).filter(Number.isFinite);
    o[k] = vals.length ? +(vals.reduce((a,b) => a+b, 0)/vals.length).toFixed(1) : null;
  }
  return o;
}

function calcStreak() {
  if (!D.logs.length) return 0;
  const days = new Set(D.logs.map(x => (x.created_at||"").slice(0,10)));
  let streak = 0, d = new Date();
  for (let i = 0; i < 365; i++) {
    if (days.has(d.toISOString().slice(0,10))) { streak++; d.setDate(d.getDate()-1); }
    else break;
  }
  return streak;
}

function timeOfDay() {
  const h = new Date().getHours();
  return h < 5 ? "night" : h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}

//  TODAY 
function Today() {
  const workouts = D.workouts || [];
  const cardio   = D.cardio   || [];
  const streak   = calcStreak();
  const waterPct = clamp(Math.round((D.water_today||0)/3000*100), 0, 100);
  const waterL   = ((D.water_today||0)/1000).toFixed(1);

  const weekWorkouts = workouts.length;
  const totalSets    = workouts.reduce((a,x) => a+(x.sets||0), 0);
  const totalMins    = workouts.reduce((a,x) => a+(x.duration_min||0), 0) +
                       cardio.reduce((a,x) => a+(x.duration_min||0), 0);

  // Ring percentages (0-100, capped)
  const rW = clamp(Math.round(weekWorkouts / 6  * 100), 0, 100);
  const rD = clamp(Math.round(totalMins   / 300 * 100), 0, 100);
  const rS = clamp(Math.round(totalSets   / 30  * 100), 0, 100);
  const rT = clamp(Math.round(streak      / 30  * 100), 0, 100);

  // SVG ring helper: cx=90,cy=90 (viewBox 180x180)
  function svgRing(r, pct, stroke, dim) {
    const C  = +(2 * Math.PI * r).toFixed(2);
    const d  = +(pct / 100 * C).toFixed(2);
    const off = +(C / 4).toFixed(2);
    return `<circle cx="90" cy="90" r="${r}" fill="none" stroke="${dim}" stroke-width="11"/>
            <circle cx="90" cy="90" r="${r}" fill="none" stroke="${stroke}" stroke-width="11"
              stroke-dasharray="${d} ${C}" stroke-dashoffset="${off}"
              stroke-linecap="round"/>`;
  }

  const rings = `
    <svg viewBox="0 0 180 180" width="158" height="158" style="overflow:visible">
      ${svgRing(80, rW, 'rgba(255,255,255,0.9)', 'rgba(255,255,255,0.13)')}
      ${svgRing(64, rD, '#3dd8ff', 'rgba(61,216,255,0.13)')}
      ${svgRing(48, rS, '#4ade80', 'rgba(74,222,128,0.13)')}
      ${svgRing(32, rT, '#FFB800', 'rgba(255,184,0,0.13)')}
    </svg>`;

  // PR rows
  const prRows = workouts.slice(0,3).map(x => {
    const badge = x.weight ? x.weight+'kg' : (x.reps ? x.reps+'r' : '');
    const detail = [x.sets ? x.sets+' sets' : '', x.reps ? x.reps+' reps' : '', fmt(x.created_at)].filter(Boolean).join('  ');
    return `<div class="pr-row">
      <div class="pr-icon-wrap">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="var(--orange)" stroke="none"><path d="M17.66 8.34C16.07 7.26 14.76 6.08 13.88 4.41c-.42-.8-.72-1.67-.88-2.41C11.24 4.5 10 7.5 10 10a5 5 0 0 0 10 0c0-1.35-.43-2.6-2.34-1.66z"/><path d="M7 10c0-.85.13-1.67.37-2.44A9.01 9.01 0 0 1 4 15c0 4.97 4.03 9 9 9s9-4.03 9-9c0-2.14-.75-4.1-2-5.66A7.99 7.99 0 0 1 15 10c0 3.31-2.69 6-6 6S3 13.31 3 10s2.69-6 6-6z" opacity="0"/></svg>
      </div>
      <div class="pr-body">
        <div class="pr-name">${esc(x.exercise)}</div>
        <div class="pr-detail">${detail}</div>
      </div>
      <div style="text-align:right">
        <div class="pr-value">${badge}</div>
        <div class="pr-sub">${x.muscle || ''}</div>
      </div>
    </div>`;
  }).join('') || `<div class="pr-empty">Log workouts to see your PRs</div>`;

  // Streak progress
  const goalPct = clamp(Math.round(streak/7*100), 0, 100);
  const daysLeft = Math.max(0, 7 - streak);

  // Recent logs
  const recentLogs = D.logs.slice(0,4).map(entryRow).join('') ||
    `<div class="empty-state"><div class="empty-icon"></div><div class="empty-text">No logs yet. Tap + to add your first entry</div></div>`;

  return `
    <!-- Greeting header -->
    <div class="today-hdr">
      <div>
        <div class="today-date">${new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'})}</div>
        <div class="today-greet">Good ${timeOfDay()}</div>
      </div>
      <button class="notif-pill" onclick="switchTab('Brain')" title="AI Brain">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
      </button>
    </div>

    <!-- Activity rings card -->
    <div class="rings-card">
      <div class="rings-svg-wrap">
        ${rings}
        <div class="rings-center-label">
          <div class="rings-center-num">${weekWorkouts}</div>
          <div class="rings-center-sub">workouts</div>
        </div>
      </div>
      <div class="rings-legend">
        <div class="ring-leg-item">
          <div class="ring-leg-dot" style="background:rgba(255,255,255,0.9)"></div>
          <div class="ring-leg-key">Workouts</div>
          <div class="ring-leg-val" style="color:rgba(255,255,255,0.9)">${weekWorkouts}<span class="ring-leg-max">/6</span></div>
        </div>
        <div class="ring-leg-item">
          <div class="ring-leg-dot" style="background:#3dd8ff"></div>
          <div class="ring-leg-key">Duration</div>
          <div class="ring-leg-val" style="color:#3dd8ff">${totalMins}<span class="ring-leg-max">/300m</span></div>
        </div>
        <div class="ring-leg-item">
          <div class="ring-leg-dot" style="background:#4ade80"></div>
          <div class="ring-leg-key">Sets</div>
          <div class="ring-leg-val" style="color:#4ade80">${totalSets}<span class="ring-leg-max">/30</span></div>
        </div>
        <div class="ring-leg-item">
          <div class="ring-leg-dot" style="background:#FFB800"></div>
          <div class="ring-leg-key">Streak</div>
          <div class="ring-leg-val" style="color:#FFB800">${streak}<span class="ring-leg-max">/30d</span></div>
        </div>
      </div>
    </div>

    <!-- Your PRs -->
    <div class="section-hdr">
      <span class="section-hdr-title">Your PRs</span>
      <span class="section-hdr-link" onclick="switchTab('Body')">All</span>
    </div>
    <div class="app-card"><div class="app-card-body">${prRows}</div></div>

    <!-- Streak Goal -->
    <div class="streak-card">
      <div class="streak-top">
        <span class="streak-title">Streak Goal</span>
        <button class="streak-settings-btn" onclick="switchTab('Habits')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/></svg>
        </button>
      </div>
      <div class="streak-body">
        <div class="streak-count">
          <span class="streak-num">${streak}</span><span class="streak-denom">/ 7 days</span>
        </div>
        <button class="streak-add-btn" onclick="switchTab('Habits')">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        </button>
        <div class="streak-arrow" onclick="switchTab('Habits')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="9 18 15 12 9 6"/></svg>
        </div>
      </div>
      <div class="streak-bar-track"><div class="streak-bar-fill" style="width:${goalPct}%"></div></div>
      <div class="streak-sub">${daysLeft > 0 ? daysLeft+' days until you reach your goal' : 'Goal achieved! Great work!'}</div>
    </div>

    <!-- Water -->
    <div class="water-card">
      <div class="water-top">
        <div>
          <div class="water-label">Water Today</div>
          <div class="water-val">${waterL}L <span style="font-size:13px;color:var(--t3);font-weight:500">/ 3L</span></div>
        </div>
        <div style="text-align:right">
          <div style="font-size:26px;font-weight:900;color:var(--cyan)">${waterPct}%</div>
          <div style="font-size:11px;color:var(--t3)">of goal</div>
        </div>
      </div>
      <div class="bar-track"><div class="bar-fill blue" data-w="${waterPct}" style="width:0%"></div></div>
      <div class="water-btns">
        <button class="water-btn" onclick="addWater(250)">+250ml</button>
        <button class="water-btn" onclick="addWater(500)">+500ml</button>
        <button class="water-btn" onclick="addWater(750)">+750ml</button>
        <button class="water-btn" onclick="addWater(1000)">+1L</button>
        <button class="water-btn reset" onclick="resetWater()">Reset</button>
      </div>
    </div>

    <!-- Trend chart -->
    <div class="chart-card">
      <div class="chart-title">14-Day Trends</div>
      <canvas id="chart-metrics" height="110"></canvas>
    </div>

    <!-- Recent logs -->
    <div class="sec-label">Recent Logs</div>
    <div class="app-card"><div class="app-card-body">${recentLogs}</div></div>`;
}

//  CHARTS 
async function drawCharts() {
  if (!chartData) { try { chartData = await api("/api/charts"); } catch { return; } }
  const canvas = $("#chart-metrics");
  if (!canvas) return;
  const W = canvas.offsetWidth || 300;
  canvas.width = W; canvas.height = 110;
  const ctx = canvas.getContext("2d");
  const data = chartData.metrics;
  if (!data?.length) {
    ctx.fillStyle = "#4b5a72";
    ctx.font = "13px Outfit,sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Log more entries to see trends", W/2, 55);
    return;
  }
  const keys = ["energy","sleep","focus","recovery"];
  const colors = ["#a3ff6b","#4dd9ff","#ffc247","#ff6b6b"];
  const pad = { l:22, r:8, t:12, b:22 };
  const cW = W - pad.l - pad.r, cH = 110 - pad.t - pad.b;
  // Grid lines
  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + cH - i*(cH/4);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke();
  }
  // X labels
  ctx.fillStyle = "#4b5a72"; ctx.font = "9px Outfit,sans-serif"; ctx.textAlign = "center";
  const step = Math.ceil(data.length / 5);
  data.forEach((d,i) => {
    if (i % step === 0) {
      const x = pad.l + (i/(data.length-1||1))*cW;
      ctx.fillText(d.date.slice(5), x, 110-4);
    }
  });
  // Lines + dots
  keys.forEach((k, ki) => {
    const pts = data.map((d,i) => ({
      x: pad.l + (i/(data.length-1||1))*cW,
      y: pad.t + cH - (((d[k]||0)/10)*cH)
    }));
    // Gradient fill under line
    const grad = ctx.createLinearGradient(0, pad.t, 0, pad.t + cH);
    grad.addColorStop(0, colors[ki] + "30");
    grad.addColorStop(1, colors[ki] + "00");
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pad.t + cH);
    pts.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.lineTo(pts[pts.length-1].x, pad.t + cH);
    ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
    // Line
    ctx.strokeStyle = colors[ki]; ctx.lineWidth = 2;
    ctx.beginPath();
    pts.forEach((p, i) => i===0 ? ctx.moveTo(p.x,p.y) : ctx.lineTo(p.x,p.y));
    ctx.stroke();
    // Dots
    pts.forEach(p => {
      ctx.fillStyle = colors[ki];
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI*2); ctx.fill();
    });
  });
  // Legend
  ctx.textAlign = "left"; ctx.font = "9px Outfit,sans-serif";
  keys.forEach((k,i) => {
    ctx.fillStyle = colors[i];
    ctx.fillRect(pad.l + i*55, 0, 8, 8);
    ctx.fillStyle = "#4b5a72";
    ctx.fillText(k, pad.l + i*55 + 11, 8);
  });
}

//  ENTRY ROW 
function entryRow(x) {
  const tags = (x.categories||[]).map(c => `<span class="tag ${c||"default"}">${c}</span>`).join("");
  return `
    <div class="entry-row">
      <div class="entry-row-top">
        <div class="entry-text">${esc(x.text)}</div>
        <div style="display:flex;gap:4px">
          <button class="del-btn" style="background-image:none;display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--t2)" onclick="editData('logs', ${x.id}, '${esc(x.text).replace(/'/g,"\\'").replace(/\n/g,"\\n")}')">✏️</button>
          <button class="del-btn" onclick="deleteLog(${x.id})"></button>
        </div>
      </div>
      <div class="entry-meta">${tags}<span class="entry-time">${fmt(x.created_at)}</span></div>
      ${x.summary ? `<div class="entry-summary">${esc(x.summary)}</div>` : ""}
    </div>`;
}

async function editData(table, id, currentText, fieldName = 'text') {
  const newVal = prompt(`Edit ${fieldName}:`, currentText);
  if (newVal === null || newVal === currentText) return;
  await api(`/api/edit/${table}/${id}`, { method: 'PATCH', body: JSON.stringify({ [fieldName]: newVal }) });
  toast('Updated successfully', 'success');
  load();
}

async function deleteLog(id) {
  if (!confirm("Delete this entry?")) return;
  await api(`/api/log/${id}`, { method:"DELETE" });
  await load();
}
async function deleteWorkout(id) {
  if (!confirm("Delete exercise?")) return;
  await api(`/api/workout/${id}`, { method:"DELETE" });
  await load();
}

//  WATER 
async function addWater(ml) {
  const r = await api("/api/water", { method:"POST", body: JSON.stringify({ amount_ml: ml }) });
  D.water_today = r.total_ml;
  render();
}
async function resetWater() {
  await api("/api/water", { method:"DELETE" });
  D.water_today = 0;
  render();
}

//  BODY 
function Body() {
  const workouts = D.workouts || [];
  const cardio   = D.cardio   || [];

  // Rest days counter
  const lastWorkoutDate = workouts.length
    ? new Date(workouts[0].created_at)
    : null;
  const restDays = lastWorkoutDate
    ? Math.floor((Date.now() - lastWorkoutDate) / 86400000)
    : null;
  const restMsg = restDays === 0 ? 'Trained today!' :
    restDays === 1 ? 'Rest day (1 day ago)' :
    restDays !== null ? `${restDays} days since last workout` : 'No workouts yet';
  const restColor = restDays === 0 ? 'var(--green)' :
    restDays <= 2 ? 'var(--amber)' : 'var(--red)';

  // PR detection: best weight per exercise
  const prMap = {};
  workouts.slice().reverse().forEach(x => {
    if (!x.exercise) return;
    const key = x.exercise.toLowerCase();
    if (!prMap[key] || (x.weight && x.weight > prMap[key].weight)) {
      prMap[key] = x;
    }
  });
  const prBadge = (x) => {
    if (!x.weight || !x.exercise) return '';
    const key = x.exercise.toLowerCase();
    return prMap[key]?.id === x.id ? ' <span class="pr-badge">PR</span>' : '';
  };

  // Progressive overload alerts: any exercise with same weight for 5+ sessions
  const exerciseHistory = {};
  workouts.slice().reverse().forEach(x => {
    if (!x.exercise) return;
    const k = x.exercise.toLowerCase();
    if (!exerciseHistory[k]) exerciseHistory[k] = [];
    exerciseHistory[k].push(x.weight || 0);
  });
  const stagnant = Object.entries(exerciseHistory)
    .filter(([k, weights]) => weights.length >= 4 && new Set(weights.slice(-4)).size === 1 && weights[0] > 0)
    .map(([k]) => k);

  const totalSets = workouts.reduce((a,x) => a + (x.sets||0), 0);
  const totalKm   = cardio.reduce((a,x) => a + (x.distance_km||0), 0).toFixed(1);

  // Volume by muscle group
  const muscleVol = {};
  let splitVol = { Push:0, Pull:0, Legs:0, Core:0 };
  
  workouts.forEach(x => {
    if (!x.muscle) return;
    const m = x.muscle.toLowerCase();
    const sets = x.sets || 1;
    muscleVol[m] = (muscleVol[m] || 0) + sets;
    
    if (['chest','shoulders','triceps','front delts'].some(k=>m.includes(k))) splitVol.Push += sets;
    else if (['back','biceps','traps','rear delts','forearms'].some(k=>m.includes(k))) splitVol.Pull += sets;
    else if (['legs','quads','glutes','hamstrings','calves'].some(k=>m.includes(k))) splitVol.Legs += sets;
    else if (['core','abs'].some(k=>m.includes(k))) splitVol.Core += sets;
  });
  
  const muscleEntries = Object.entries(muscleVol).sort((a,b) => b[1]-a[1]).slice(0,6);
  const totalSplitVol = Object.values(splitVol).reduce((a,b)=>a+b, 0) || 1;

  // Workout list with PR badge and exercise history link
  const workoutList = workouts.map(x => `
    <div class="list-row" onclick="showExerciseHistory('${esc(x.exercise)}')"
         style="cursor:pointer">
      <div class="list-icon green">${muscleEmoji(x.muscle)}</div>
      <div class="list-body">
        <div class="list-title">${esc(x.exercise)}${prBadge(x)}</div>
        <div class="list-detail">
          ${x.sets ? x.sets+' sets' : ''}${x.reps ? '  '+x.reps+' reps' : ''}${x.weight ? '  '+x.weight+' kg' : ''}${x.soreness ? '  Soreness '+x.soreness+'/10' : ''}
        </div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
        <span class="list-right">${fmt(x.created_at)}</span>
        <button class="del-btn" onclick="event.stopPropagation();deleteWorkout(${x.id})"></button>
      </div>
    </div>`).join('') ||
    `<div class="empty-state"><div class="empty-icon"></div><div class="empty-text">Log workouts via Quick Log</div></div>`;

  const cardioList = cardio.map(x => `
    <div class="list-row">
      <div class="list-icon blue">🏃</div>
      <div class="list-body">
        <div class="list-title">${esc(x.type||'Cardio')}</div>
        <div class="list-detail">${x.distance_km ? x.distance_km+' km':''} ${x.duration_min ? x.duration_min+' min':''} ${x.calories ? x.calories+' kcal':''}</div>
      </div>
      <span class="list-right">${fmt(x.created_at)}</span>
    </div>`).join('') ||
    `<div class="empty-state" style="padding:20px 0"><div class="empty-text">No cardio logged yet</div></div>`;

  return `
    <!-- Stats row -->
    <div class="stats-row">
      <div class="stat-chip"><div class="stat-num" style="color:var(--green)">${workouts.length}</div><div class="stat-label">Exercises</div></div>
      <div class="stat-chip"><div class="stat-num" style="color:var(--cyan)">${totalSets}</div><div class="stat-label">Sets</div></div>
      <div class="stat-chip"><div class="stat-num" style="color:var(--blue)">${totalKm}km</div><div class="stat-label">Cardio</div></div>
      <div class="stat-chip"><div class="stat-num" style="color:${restColor}">${restDays !== null ? restDays+'d' : '–'}</div><div class="stat-label">Rest Days</div></div>
    </div>

    <!-- Rest days banner -->
    ${stagnant.length ? `
    <div class="overload-alert">
      <span style="font-size:15px">⚠️</span>
      <div>
        <div style="font-weight:700;font-size:13px;margin-bottom:2px">Progressive Overload Alert</div>
        <div style="font-size:11px;color:var(--t2)">No weight increase in last 4 sessions: ${stagnant.slice(0,2).join(', ')}</div>
      </div>
    </div>` : ''}

    <!-- Volume by muscle chart -->
    ${muscleEntries.length ? `
    <div class="sec-label">Workout Split & Volume</div>
    <div class="app-card" style="margin-bottom:12px">
      <div class="app-card-body">
        <div style="display:flex;height:8px;border-radius:4px;overflow:hidden;margin-bottom:16px">
          <div style="width:${splitVol.Push/totalSplitVol*100}%;background:var(--blue)" title="Push"></div>
          <div style="width:${splitVol.Pull/totalSplitVol*100}%;background:var(--purple)" title="Pull"></div>
          <div style="width:${splitVol.Legs/totalSplitVol*100}%;background:var(--green)" title="Legs"></div>
          <div style="width:${splitVol.Core/totalSplitVol*100}%;background:var(--amber)" title="Core"></div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--t2);margin-bottom:16px;text-align:center">
          <div style="flex:1"><div style="color:var(--blue);font-weight:700">${Math.round(splitVol.Push/totalSplitVol*100)}%</div>Push</div>
          <div style="flex:1"><div style="color:var(--purple);font-weight:700">${Math.round(splitVol.Pull/totalSplitVol*100)}%</div>Pull</div>
          <div style="flex:1"><div style="color:var(--green);font-weight:700">${Math.round(splitVol.Legs/totalSplitVol*100)}%</div>Legs</div>
          <div style="flex:1"><div style="color:var(--amber);font-weight:700">${Math.round(splitVol.Core/totalSplitVol*100)}%</div>Core</div>
        </div>
        
        <div style="height:1px;background:var(--line);margin:0 -16px 16px -16px"></div>
        
        ${muscleEntries.map(([m, vol]) => {
          const maxVol = muscleEntries[0][1];
          const pct = Math.round(vol/maxVol*100);
          return `<div class="muscle-bar-row">
            <div class="muscle-bar-label">${muscleEmoji(m)} ${m}</div>
            <div class="muscle-bar-track"><div class="muscle-bar-fill" style="width:${pct}%"></div></div>
            <div class="muscle-bar-val">${vol}s</div>
          </div>`;
        }).join('')}
      </div>
    </div>` : ''}

    <!-- AI Workout Suggestion -->
    <div class="sec-label">AI Trainer</div>
    <div class="app-card">
      <div class="app-card-body" style="padding-top:14px;padding-bottom:14px">
        <div style="font-size:13px;color:var(--t2);margin-bottom:12px;line-height:1.6">Get a tailored workout for today based on your recovery and past volume.</div>
        <button class="btn btn-primary" id="suggest-btn" onclick="suggestWorkout()">Suggest Workout 🤖</button>
        <div id="suggest-answer" class="brain-answer"></div>
      </div>
    </div>

    <!-- Exercise history modal placeholder -->
    <div id="exercise-history-panel"></div>

    <!-- Log Cardio -->
    <div class="sec-label">Log Cardio</div>
    <div class="app-card">
      <div class="app-card-body" style="padding-top:14px;padding-bottom:14px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">
          <input id="c-type" class="app-input" placeholder="Type (jogging)">
          <input id="c-dist" class="app-input" type="number" placeholder="Distance km">
          <input id="c-dur"  class="app-input" type="number" placeholder="Duration min">
          <input id="c-cal"  class="app-input" type="number" placeholder="Calories">
        </div>
        <button class="btn btn-primary" onclick="logCardio()">Log Cardio 🏃</button>
      </div>
    </div>

    <!-- Rest Timer -->
    <div class="sec-label">Rest Timer</div>
    <div class="app-card" id="rest-timer-card">
      <div class="app-card-body" style="padding:16px 18px">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
          <div style="font-size:36px;font-weight:900;letter-spacing:-1px" id="rest-display">1:30</div>
          <div style="display:flex;gap:8px">
            <button class="timer-btn" onclick="startRestTimer(90)" title="90s">90s</button>
            <button class="timer-btn" onclick="startRestTimer(120)" title="2min">2m</button>
            <button class="timer-btn" onclick="startRestTimer(180)" title="3min">3m</button>
            <button class="timer-btn stop-btn" id="timer-stop-btn" onclick="stopRestTimer()" style="display:none">■</button>
          </div>
        </div>
        <div class="timer-bar-track"><div class="timer-bar-fill" id="timer-bar" style="width:100%"></div></div>
      </div>
    </div>

    <!-- Baselines -->
    <div class="sec-label">Peak Baselines</div>
    <div class="app-card"><div class="app-card-body">
      ${baselineRow('Incline DB Press','chest','17.5 kg × 8 reps','green')}
      ${baselineRow('Flat DB Press','chest','15 kg × 10 × 3 sets','green')}
      ${baselineRow('Leg Press','quads','90 kg × 60 reps','blue')}
      ${baselineRow('Rear Delt Fly','rear delts','46 kg × 15 reps','yellow')}
      ${baselineRow('Face Pull','rear delts','38 kg × 12 reps','yellow')}
    </div></div>

    ${cardio.length ? `<div class="sec-label">Cardio History</div><div class="app-card"><div class="app-card-body">${cardioList}</div></div>` : ''}

    <div class="sec-label">All Exercises <span style="font-size:10px;color:var(--t3);font-weight:500">(tap for history)</span></div>
    <div class="app-card"><div class="app-card-body">${workoutList}</div></div>`;
}

// Show per-exercise history
function showExerciseHistory(exercise) {
  const panel = $('#exercise-history-panel');
  if (!panel) return;
  const sessions = (D.workouts || []).filter(x =>
    x.exercise && x.exercise.toLowerCase() === exercise.toLowerCase()
  );
  if (!sessions.length) return;
  panel.innerHTML = `
    <div class="exercise-history-card">
      <div class="exercise-history-hdr">
        <div style="font-weight:800;font-size:15px">${esc(exercise)}</div>
        <button onclick="this.closest('.exercise-history-card').remove()" style="background:none;border:none;color:var(--t2);font-size:18px;cursor:pointer">✕</button>
      </div>
      ${sessions.map((x,i) => `
        <div class="exercise-session-row ${i===0?'latest':''}">
          <div style="font-size:12px;color:var(--t2)">${fmt(x.created_at)}</div>
          <div style="font-size:13px;font-weight:700">${x.weight ? x.weight+'kg' : '–'} ${x.sets ? '× '+x.sets+' sets' : ''} ${x.reps ? '× '+x.reps+' reps' : ''}</div>
        </div>`).join('')}
    </div>`;
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function suggestWorkout() {
  const ans = $('#suggest-answer'), btn = $('#suggest-btn');
  if (!ans || !btn) return;
  ans.className = 'brain-answer loading'; ans.textContent = ' Building workout...'; btn.disabled = true;
  try {
    const d = await api('/api/workout-suggestion');
    ans.className = 'brain-answer visible'; ans.textContent = d.suggestion;
  } catch(e) { if(e!==0){ans.className='brain-answer visible';ans.textContent='Error. Try again.';} }
  finally { btn.disabled = false; }
}

function baselineRow(name, muscle, val, color) {
  return `
    <div class="list-row">
      <div class="list-icon ${color}"></div>
      <div class="list-body">
        <div class="list-title">${name}</div>
        <div class="list-detail">${muscle}</div>
      </div>
      <span class="list-badge ${color}">${val}</span>
    </div>`;
}

async function logCardio() {
  const type = $('#c-type').value.trim() || 'Cardio';
  const dist = parseFloat($('#c-dist').value)||null;
  const dur  = parseInt($('#c-dur').value)||null;
  const cal  = parseInt($('#c-cal').value)||null;
  await api('/api/cardio', { method:'POST', body: JSON.stringify({ type, distance_km:dist, duration_min:dur, calories:cal }) });
  toast('Cardio logged!', 'success');
  await load();
}

// REST TIMER
let _timerInterval = null, _timerTotal = 0, _timerLeft = 0;
function startRestTimer(secs) {
  if (_timerInterval) clearInterval(_timerInterval);
  _timerTotal = secs; _timerLeft = secs;
  const display = $('#rest-display');
  const bar = $('#timer-bar');
  const stopBtn = $('#timer-stop-btn');
  if (stopBtn) stopBtn.style.display = '';
  function tick() {
    if (!$('#rest-display')) { clearInterval(_timerInterval); return; }
    const m = Math.floor(_timerLeft/60), s = _timerLeft%60;
    $('#rest-display').textContent = `${m}:${String(s).padStart(2,'0')}`;
    $('#timer-bar').style.width = (_timerLeft/_timerTotal*100)+'%';
    if (_timerLeft <= 0) {
      clearInterval(_timerInterval);
      $('#rest-display').textContent = 'Go!';
      $('#timer-bar').style.width = '0%';
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      toast('Rest over — next set! 💪', 'success');
      if ($('#timer-stop-btn')) $('#timer-stop-btn').style.display = 'none';
      return;
    }
    _timerLeft--;
  }
  tick();
  _timerInterval = setInterval(tick, 1000);
}
function stopRestTimer() {
  if (_timerInterval) clearInterval(_timerInterval);
  const d = $('#rest-display'); if (d) d.textContent = '–';
  const b = $('#timer-bar'); if (b) b.style.width = '100%';
  const s = $('#timer-stop-btn'); if (s) s.style.display = 'none';
}

//  FOOD 
function Food() {
  const totalProtein  = Math.round(D.meals.reduce((a,x) => a+(x.protein||0), 0));
  const totalCal      = Math.round(D.meals.reduce((a,x) => a+(x.calories||0), 0));
  const pct = clamp(Math.round(totalProtein/140*100), 0, 100);

  const mealList = D.meals.map(x => `
    <div class="list-row">
      <div class="list-icon yellow"></div>
      <div class="list-body">
        <div class="list-title">${esc(x.meal)}</div>
        <div class="list-detail">${x.protein ? x.protein+"g protein ":""} ${x.calories ? " "+x.calories+" kcal":""}</div>
      </div>
      <span class="list-right">${fmt(x.created_at)}</span>
    </div>`).join("") ||
    `<div class="empty-state"><div class="empty-icon"></div><div class="empty-text">Log meals in Quick Log</div></div>`;

  return `
    <div class="protein-hero">
      <div class="protein-big">${totalProtein}<span style="font-size:20px">g</span></div>
      <div class="protein-info">
        <div class="protein-label">Total Protein Logged</div>
        <div style="font-size:22px;font-weight:900;color:var(--text)">${pct}%</div>
        <div class="protein-target">of 140g daily target</div>
        <div class="protein-bar-track"><div class="protein-bar-fill" data-w="${pct}" style="width:0%"></div></div>
      </div>
    </div>

    <div class="stats-row">
      <div class="stat-chip"><div class="stat-num" style="color:var(--accent4)">${totalProtein}g</div><div class="stat-label">Protein</div></div>
      <div class="stat-chip"><div class="stat-num" style="color:var(--accent3)">${totalCal}</div><div class="stat-label">Calories</div></div>
      <div class="stat-chip"><div class="stat-num" style="color:var(--accent2)">${D.meals.length}</div><div class="stat-label">Meals</div></div>
    </div>

    ${totalCal > 0 ? `
    <div class="app-card" style="margin-bottom:12px;padding:14px 16px;background:rgba(255,255,255,0.03)">
      <div style="font-size:12px;color:var(--t2);margin-bottom:8px;font-weight:600">MACRO BREAKDOWN (EST)</div>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div>
          <div style="font-size:11px;color:var(--t3)">Protein Calories</div>
          <div style="font-size:15px;font-weight:700;color:var(--accent4)">${totalProtein * 4} kcal</div>
        </div>
        <div style="text-align:right">
          <div style="font-size:11px;color:var(--t3)">Carbs + Fats</div>
          <div style="font-size:15px;font-weight:700;color:var(--accent3)">${Math.max(0, totalCal - (totalProtein * 4))} kcal</div>
        </div>
      </div>
      <div style="height:6px;width:100%;background:var(--accent3);border-radius:3px;margin-top:10px;overflow:hidden;display:flex">
        <div style="height:100%;width:${clamp((totalProtein * 4)/totalCal*100, 0, 100)}%;background:var(--accent4)"></div>
      </div>
    </div>` : ''}

    <div class="sec-label">Meal History</div>
    <div class="app-card"><div class="app-card-body">${mealList}</div></div>`;
}

//  SLEEP 
function Sleep() {
  const logs = D.sleep || [];
  const avgDur = logs.filter(x=>x.duration_hours).length
    ? +(logs.reduce((a,x)=>a+(x.duration_hours||0),0)/logs.filter(x=>x.duration_hours).length).toFixed(1) : null;
  const avgQ = logs.filter(x=>x.quality).length
    ? +(logs.reduce((a,x)=>a+(x.quality||0),0)/logs.filter(x=>x.quality).length).toFixed(1) : null;
  const bestSleep = logs.reduce((best,x) => (!best || (x.duration_hours||0) > (best.duration_hours||0)) ? x : best, null);

  const sleepList = logs.map(x => `
    <div class="list-row">
      <div class="list-icon blue">🌙</div>
      <div class="list-body">
        <div class="list-title">${x.bedtime||'?'} → ${x.wake_time||'?'}</div>
        <div class="list-detail">${x.duration_hours ? x.duration_hours+'h' : ''} ${x.quality ? ' · Quality '+x.quality+'/10' : ''}</div>
      </div>
      <span class="list-right">${fmt(x.created_at)}</span>
    </div>`).join('') ||
    `<div class="empty-state"><div class="empty-icon"></div><div class="empty-text">No sleep logged yet</div></div>`;

  return `
    <div class="stats-row">
      <div class="stat-chip"><div class="stat-num" style="color:var(--cyan)">${avgDur ?? '–'}</div><div class="stat-label">Avg Hours</div></div>
      <div class="stat-chip"><div class="stat-num" style="color:var(--purple)">${avgQ ?? '–'}</div><div class="stat-label">Avg Quality</div></div>
      <div class="stat-chip"><div class="stat-num" style="color:var(--green)">${bestSleep ? bestSleep.duration_hours+'h' : '–'}</div><div class="stat-label">Best Night</div></div>
    </div>

    <!-- Sleep trend chart -->
    ${logs.length >= 2 ? `
    <div class="chart-card">
      <div class="chart-title">Sleep Trend</div>
      <canvas id="chart-sleep" height="100"></canvas>
    </div>` : ''}

    <div class="sec-label">Log Sleep</div>
    <div class="app-card">
      <div class="app-card-body" style="padding-top:14px;padding-bottom:14px">
        <div class="sleep-grid">
          <div class="sleep-field"><label>Bedtime</label><input id="s-bed" type="time" class="app-input" value="22:30"></div>
          <div class="sleep-field"><label>Wake Time</label><input id="s-wake" type="time" class="app-input" value="05:00"></div>
          <div class="sleep-field"><label>Duration (hrs)</label><input id="s-dur" type="number" step="0.5" class="app-input" placeholder="6.5"></div>
          <div class="sleep-field"><label>Quality (1–10)</label><input id="s-q" type="number" min="1" max="10" class="app-input" placeholder="7"></div>
        </div>
        <button class="btn btn-primary" onclick="logSleep()">Save Sleep 🌙</button>
      </div>
    </div>

    <div class="sec-label">Sleep History</div>
    <div class="app-card"><div class="app-card-body">${sleepList}</div></div>

    <div class="app-card" style="padding:16px 18px;background:rgba(77,217,255,0.06);border:1px solid rgba(77,217,255,0.12)">
      <div style="font-size:13px;color:var(--cyan);font-weight:700;margin-bottom:4px">Baseline</div>
      <div style="font-size:13px;color:var(--t2);line-height:1.6">Your baseline: 10:30 PM → 4:30 AM (~6h). Target: 7.5h for optimal recovery.</div>
    </div>`;
}

async function logSleep() {
  const bed  = $('#s-bed').value;
  const wake = $('#s-wake').value;
  const dur  = parseFloat($('#s-dur').value)||null;
  const q    = parseInt($('#s-q').value)||null;
  await api('/api/sleep', { method:'POST', body: JSON.stringify({ bedtime:bed, wake_time:wake, duration_hours:dur, quality:q }) });
  toast('Sleep logged!', 'success');
  await load();
  // Draw sleep chart after load
  setTimeout(drawSleepChart, 200);
}

function drawSleepChart() {
  const canvas = $('#chart-sleep');
  if (!canvas) return;
  const logs = (D.sleep || []).slice(0,14).reverse();
  if (logs.length < 2) return;
  const W = canvas.offsetWidth || 300;
  canvas.width = W; canvas.height = 100;
  const ctx = canvas.getContext('2d');
  const pad = { l:28, r:8, t:10, b:22 };
  const cW = W - pad.l - pad.r, cH = 100 - pad.t - pad.b;
  // Grid
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
  [0, 3, 6, 9].forEach(v => {
    const y = pad.t + cH - (v/9)*cH;
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W-pad.r, y); ctx.stroke();
    ctx.fillStyle='rgba(255,255,255,0.2)'; ctx.font='9px Outfit'; ctx.textAlign='right';
    ctx.fillText(v+'h', pad.l-3, y+3);
  });
  // Duration line
  const dPts = logs.map((x,i) => ({ x: pad.l + (i/(logs.length-1))*cW, y: pad.t + cH - ((x.duration_hours||0)/9)*cH }));
  const grad = ctx.createLinearGradient(0, pad.t, 0, pad.t+cH);
  grad.addColorStop(0, '#3dd8ff44'); grad.addColorStop(1, '#3dd8ff00');
  ctx.beginPath(); ctx.moveTo(dPts[0].x, pad.t+cH);
  dPts.forEach(p => ctx.lineTo(p.x,p.y)); ctx.lineTo(dPts[dPts.length-1].x, pad.t+cH);
  ctx.fillStyle=grad; ctx.fill();
  ctx.strokeStyle='#3dd8ff'; ctx.lineWidth=2;
  ctx.beginPath(); dPts.forEach((p,i) => i===0?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y)); ctx.stroke();
  // Target line at 7.5h
  const ty = pad.t + cH - (7.5/9)*cH;
  ctx.strokeStyle='rgba(255,184,0,0.5)'; ctx.lineWidth=1; ctx.setLineDash([4,4]);
  ctx.beginPath(); ctx.moveTo(pad.l,ty); ctx.lineTo(W-pad.r,ty); ctx.stroke();
  ctx.setLineDash([]);
  // X labels
  ctx.fillStyle='rgba(255,255,255,0.25)'; ctx.font='9px Outfit'; ctx.textAlign='center';
  logs.forEach((x,i) => {
    if (i % 3 === 0) ctx.fillText(fmt(x.created_at), pad.l+(i/(logs.length-1))*cW, 100-4);
  });
}

//  HABITS 
function Habits() {
  const h = D.habits_today || {};
  const hist = D.habits_history || [];
  const defs = [
    { key:"gym",    icon:"", label:"Hit the gym" },
    { key:"protein",icon:"",  label:"Protein target" },
    { key:"sleep",  icon:"",  label:"7.5h sleep" },
    { key:"water",  icon:"",  label:"Drink 3L water" },
    { key:"work",   icon:"",  label:"Deep work session" },
    { key:"cardio", icon:"",  label:"Cardio done" },
  ];

  const streakFor = key => {
    let s = 0;
    const sorted = [...hist].sort((a,b) => b.date.localeCompare(a.date));
    for (const row of sorted) { if (row[key]) s++; else break; }
    return s;
  };

  const done = defs.filter(d => h[d.key]).length;
  const pct  = Math.round(done/defs.length*100);

  // Build ring CSS
  const deg = Math.round(pct/100*360);

  const habitRows = defs.map(d => `
    <div class="habit-item ${h[d.key]?"done":""}" onclick="toggleHabit('${d.key}',${h[d.key]?0:1})">
      <div class="habit-check-box">${h[d.key]?"":""}</div>
      <div class="habit-icon2">${d.icon}</div>
      <div class="habit-label">${d.label}</div>
      ${streakFor(d.key) > 0 ? `<div class="habit-streak-badge">${streakFor(d.key)}d</div>` : ""}
    </div>`).join("");

  const histRows = hist.slice(0,7).map(row => {
    const dayDone = defs.filter(d=>row[d.key]).length;
    return `
      <div class="list-row">
        <div class="list-icon ${dayDone>=5?"green":dayDone>=3?"yellow":"red"}">${dayDone>=5?"":dayDone>=3?"":""}</div>
        <div class="list-body">
          <div class="list-title">${row.date}</div>
          <div class="list-detail">${defs.map(d=>row[d.key]?d.icon:"").join(" ")}</div>
        </div>
        <span class="list-badge ${dayDone>=5?"green":dayDone>=3?"yellow":"blue"}">${dayDone}/${defs.length}</span>
      </div>`;
  }).join("") || `<div class="empty-state" style="padding:16px 0"><div class="empty-text">No history yet</div></div>`;

  return `
    <div class="habit-score-card">
      <div class="habit-score-ring" id="habit-ring" style="background:conic-gradient(var(--accent) ${deg*1}deg, rgba(255,255,255,0.05) 0deg)">
        <div class="habit-score-inner">
          <div>
            <div class="habit-score-num">${done}/${defs.length}</div>
            <div class="habit-score-label">Done</div>
          </div>
        </div>
      </div>
      <div style="font-size:13px;color:var(--text2)">${pct}% complete  ${new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"short"})}</div>
    </div>

    <div class="sec-label">Today's Habits</div>
    <div class="app-card"><div class="app-card-body">${habitRows}</div></div>

    <div class="sec-label">Last 7 Days</div>
    <div class="app-card"><div class="app-card-body">${histRows}</div></div>`;
}

function updateHabitRing() {
  const ring = $("#habit-ring");
  if (!ring) return;
  const h = D.habits_today || {};
  const defs = ["gym","protein","sleep","water","work","cardio"];
  const done = defs.filter(k => h[k]).length;
  const deg = Math.round(done/defs.length*360);
  ring.style.background = `conic-gradient(var(--accent) ${deg}deg, rgba(255,255,255,0.05) 0deg)`;
}

async function toggleHabit(key, val) {
  const h = { ...D.habits_today };
  h[key] = val;
  await api("/api/habits", { method:"POST", body: JSON.stringify(h) });
  D.habits_today = h;
  render();
}

//  CALENDAR 
function Calendar() {
  return `
    <div class="app-card">
      <div class="app-card-body" style="padding-top:16px;padding-bottom:16px">
        <div class="cal-nav">
          <button class="cal-nav-btn" onclick="calPrev()"></button>
          <span class="cal-month" id="cal-label"></span>
          <button class="cal-nav-btn" onclick="calNext()"></button>
        </div>
        <div id="cal-grid"></div>
        <div class="cal-legend">
          <span><span class="c-dot workout" style="width:8px;height:8px;display:inline-block;border-radius:50%"></span> workout</span>
          <span><span class="c-dot sleep"   style="width:8px;height:8px;display:inline-block;border-radius:50%"></span> sleep</span>
          <span><span class="c-dot food"    style="width:8px;height:8px;display:inline-block;border-radius:50%"></span> food</span>
          <span><span class="c-dot work"    style="width:8px;height:8px;display:inline-block;border-radius:50%"></span> work</span>
        </div>
      </div>
    </div>
    <div id="cal-detail"></div>`;
}

function buildCalendar() {
  const label = $("#cal-label");
  if (!label) return;
  label.textContent = new Date(calYear, calMonth, 1).toLocaleDateString("en-IN", { month:"long", year:"numeric" });
  const grid = $("#cal-grid");
  const todayStr = today();
  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth+1, 0).getDate();

  // Build activity map
  const logDates = {};
  D.logs.forEach(x => {
    const d = (x.created_at||"").slice(0,10);
    if (!logDates[d]) logDates[d] = new Set();
    (x.categories||[]).forEach(c => logDates[d].add(c));
  });

  const days = ["Su","Mo","Tu","We","Th","Fr","Sa"];
  let html = `<div class="cal-weekdays">${days.map(d=>`<span>${d}</span>`).join("")}</div><div class="cal-days">`;
  for (let i=0; i<firstDay; i++) html += `<div class="cal-day empty"></div>`;
  for (let d=1; d<=daysInMonth; d++) {
    const ds = `${calYear}-${String(calMonth+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    const cats = logDates[ds] || new Set();
    const isToday = ds === todayStr;
    const dots = [...cats].slice(0,3).map(c => `<span class="c-dot ${c}"></span>`).join("");
    html += `<div class="cal-day${isToday?" today":""}${cats.size?" has-data":""}" onclick="showCalDay('${ds}')">${d}<div class="cal-dots">${dots}</div></div>`;
  }
  html += "</div>";
  grid.innerHTML = html;
}

function calPrev() { calMonth--; if (calMonth<0){calMonth=11;calYear--;} buildCalendar(); }
function calNext() { calMonth++; if (calMonth>11){calMonth=0;calYear++;} buildCalendar(); }

function showCalDay(date) {
  const det = $("#cal-detail");
  const dayLogs = D.logs.filter(x => (x.created_at||"").slice(0,10) === date);
  $$(".cal-day.selected").forEach(el => el.classList.remove("selected"));
  const clicked = [...$$(".cal-day")].find(el => el.textContent.trim().startsWith(String(parseInt(date.slice(8)))));
  if (clicked) clicked.classList.add("selected");
  if (!dayLogs.length) { det.innerHTML = ""; return; }
  det.innerHTML = `
    <div class="sec-label"> ${date}</div>
    <div class="app-card"><div class="app-card-body">${dayLogs.map(entryRow).join("")}</div></div>`;
}

//  WORK 
function Work() {
  const totalMins = D.work.reduce((a,x) => a+(x.minutes||0), 0);
  const wFocus = D.work.filter(x=>x.focus);
  const avgFocus = wFocus.length ? +(wFocus.reduce((a,x)=>a+(x.focus||0),0)/wFocus.length).toFixed(1) : null;
  const projects = [...new Set(D.work.map(x=>x.project).filter(Boolean))].length;

  const workList = D.work.map(x => `
    <div class="list-row">
      <div class="list-icon purple"></div>
      <div class="list-body">
        <div class="list-title">${esc(x.project)}</div>
        <div class="list-detail">${x.minutes ? x.minutes+" min" : ""} ${fmt(x.created_at) ? " "+fmt(x.created_at) : ""}</div>
      </div>
      ${x.focus ? `<span class="list-badge purple">${x.focus}/10</span>` : ""}
    </div>`).join("") ||
    `<div class="empty-state"><div class="empty-icon"></div><div class="empty-text">Log work in Quick Log</div></div>`;

  return `
    <div class="stats-row">
      <div class="stat-chip"><div class="stat-num" style="color:var(--purple)">${Math.round(totalMins/60)}h</div><div class="stat-label">Time</div></div>
      <div class="stat-chip"><div class="stat-num" style="color:var(--green)">${avgFocus ?? ''}</div><div class="stat-label">Focus</div></div>
      <div class="stat-chip"><div class="stat-num" style="color:var(--cyan)">${projects}</div><div class="stat-label">Projects</div></div>
    </div>

    <div class="info-card purple">
      <div class="info-card-label"> Active Projects</div>
      <div class="info-card-body">AJAY OS  Sharma Overseas  Content (20k+ reels)  Digistore24  Budget Tracker</div>
    </div>

    <div class="sec-label">Work Sessions</div>
    <div class="app-card"><div class="app-card-body">${workList}</div></div>`;
}

//  BRAIN 
function Brain() {
  const prompts = [
    "What is holding me back?",
    "How is my recovery?",
    "Should I increase weights?",
    "Am I eating enough protein?",
    "Energy pattern this week?"
  ];
  return `
    <div class="app-card" style="padding:16px 18px;background:rgba(77,217,255,0.04)">
      <div style="font-size:13px;color:var(--accent2);font-weight:700;margin-bottom:4px"> AI Pattern Brain</div>
      <div style="font-size:13px;color:var(--text2);line-height:1.6">Ask anything about your history. Works with Groq AI or local analysis.</div>
    </div>

    <div class="sec-label">Quick Questions</div>
    <div class="prompt-chips">${prompts.map(p=>`<div class="p-chip" onclick="fillPrompt('${p.replace(/'/g,"\\'")}') ">${p}</div>`).join("")}</div>

    <div class="app-card">
      <div class="app-card-body" style="padding-top:14px;padding-bottom:14px">
        <input id="brain-input" class="app-input" placeholder="Ask anything about your data">
        <button class="btn btn-primary" id="brain-btn" onclick="askBrain()"> Ask My Data</button>
        <div id="brain-answer" class="brain-answer"></div>
      </div>
    </div>

    <div class="sec-label">Weekly Report</div>
    <div class="app-card">
      <div class="app-card-body" style="padding-top:14px;padding-bottom:14px">
        <div style="font-size:13px;color:var(--text2);margin-bottom:12px;line-height:1.6">Full AI analysis of body, nutrition, sleep, work, patterns and one priority for next week.</div>
        <button class="btn btn-secondary" onclick="weeklyReport()">Generate Report </button>
        <div id="weekly-answer" class="brain-answer"></div>
      </div>
    </div>
    
    <div class="sec-label">Data Management</div>
    <div class="app-card">
      <div class="app-card-body" style="padding-top:14px;padding-bottom:14px;display:flex;justify-content:space-between;align-items:center">
        <div>
          <div style="font-size:13px;font-weight:700">Export Backup</div>
          <div style="font-size:12px;color:var(--t2)">Download full database as JSON</div>
        </div>
        <button class="btn btn-secondary" style="width:auto;padding:0 16px;margin:0" onclick="exportData()">Export</button>
      </div>
    </div>`;
}

function exportData() {
  window.open('/api/export', '_blank');
}

function fillPrompt(text) { const i=$("#brain-input"); if(i) i.value=text; }

async function askBrain() {
  const q = $("#brain-input").value.trim();
  const ans = $("#brain-answer"), btn = $("#brain-btn");
  ans.className = "brain-answer loading"; ans.textContent = " Analyzing your history"; btn.disabled = true;
  try {
    const d = await api("/api/brain", { method:"POST", body: JSON.stringify({ question:q }) });
    ans.className = "brain-answer visible"; ans.textContent = d.answer;
  } catch(e) { if(e!==0){ans.className="brain-answer visible";ans.textContent="Error. Try again.";} }
  finally { btn.disabled = false; }
}

async function weeklyReport() {
  const ans = $("#weekly-answer");
  ans.className = "brain-answer loading"; ans.textContent = " Building your report";
  try {
    const d = await api("/api/weekly");
    ans.className = "brain-answer visible"; ans.textContent = d.report;
  } catch(e) { if(e!==0){ans.className="brain-answer visible";ans.textContent="Error. Try again.";} }
}

//  SAVE LOG 
async function saveLog() {
  const text = $("#log-input").value.trim();
  if (!text) return;
  const btn = $("#log-btn"), res = $("#log-result");
  btn.disabled = true; btn.textContent = "Analyzing";
  res.className = "ai-result loading"; res.textContent = " AI is analyzing";
  try {
    const d = await api("/api/log", { method:"POST", body: JSON.stringify({ text }) });
    res.className = "ai-result visible";
    res.textContent = `${d.summary}\n\n ${d.adjustment}`;
    $("#log-input").value = "";
    await load();
  } catch(e) { if(e!==0){res.className="ai-result visible";res.textContent="Error saving.";} }
  finally { btn.disabled = false; btn.textContent = "Analyze & Save"; }
}

//  PUSH NOTIFICATIONS 
async function subscribePush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
  const reg = await navigator.serviceWorker.ready;
  if (Notification.permission === 'granted') {
    try {
      const existing = await reg.pushManager.getSubscription();
      if (existing) return;
      const key = await api("/api/push/vapid-public-key");
      if (!key.key) return;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key.key
      });
      await api("/api/push/subscribe", { method:"POST", body: JSON.stringify(sub) });
    } catch(e) {}
  }
}
function enablePush() {
  Notification.requestPermission().then(p => {
    if (p === 'granted') subscribePush();
    render();
  });
}

//  WEIGHT 
function Weight() {
  const history = D.weight_history || [];
  const latest = history[0];
  const bmi = latest ? (latest.weight_kg / 3.3489).toFixed(1) : "";
  
  let list = history.map(x => `
    <div class="list-row">
      <div class="list-icon blue"></div>
      <div class="list-icon blue">⚖️</div>
      <div class="list-body">
        <div class="list-title">${x.weight_kg} kg ${x.body_fat_pct ? `· ${x.body_fat_pct}% fat` : ''}</div>
        <div class="list-detail">${x.note || ''}</div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
        <span class="list-right">${fmt(x.created_at)}</span>
        <button class="del-btn" onclick="deleteWeight(${x.id})"></button>
      </div>
    </div>
  `).join('') || `<div class="empty-state"><div class="empty-icon"></div><div class="empty-text">No weight logged yet</div></div>`;

  return `
    <div class="weight-hero">
      <div class="weight-big">${latest ? latest.weight_kg : '–'}<span style="font-size:20px">kg</span></div>
      <div class="weight-info">
        <div class="weight-label">Latest Weight</div>
        <div class="weight-bmi">BMI: ${bmi}</div>
        ${change !== null ? `<div style="font-size:13px;font-weight:700;color:${changeColor};margin-top:4px">${change > 0 ? '+' : ''}${change} kg total</div>` : ''}
      </div>
    </div>
    
    ${latest && latest.body_fat_pct ? `
    <div class="app-card" style="margin-bottom:12px;padding:14px 16px;background:rgba(255,255,255,0.03)">
      <div style="font-size:12px;color:var(--t2);margin-bottom:8px;font-weight:600">BODY COMPOSITION</div>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div>
          <div style="font-size:11px;color:var(--t3)">Lean Mass</div>
          <div style="font-size:15px;font-weight:700;color:var(--green)">${(latest.weight_kg * (1 - latest.body_fat_pct/100)).toFixed(1)} kg</div>
        </div>
        <div style="text-align:right">
          <div style="font-size:11px;color:var(--t3)">Fat Mass (${latest.body_fat_pct}%)</div>
          <div style="font-size:15px;font-weight:700;color:var(--red)">${(latest.weight_kg * (latest.body_fat_pct/100)).toFixed(1)} kg</div>
        </div>
      </div>
      <div style="height:6px;width:100%;background:var(--red);border-radius:3px;margin-top:10px;overflow:hidden;display:flex">
        <div style="height:100%;width:${100 - latest.body_fat_pct}%;background:var(--green)"></div>
      </div>
    </div>` : ''}

    ${history.length >= 2 ? `
    <div class="chart-card">
      <div class="chart-title">Weight Trend</div>
      <canvas id="chart-weight" height="100"></canvas>
    </div>` : ''}

    <div class="sec-label">Log Weight</div>
    <div class="app-card">
      <div class="app-card-body" style="padding-top:14px;padding-bottom:14px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">
          <input id="w-kg" class="app-input" type="number" step="0.1" placeholder="Weight (kg)">
          <input id="w-fat" class="app-input" type="number" step="0.1" placeholder="Fat % (opt)">
        </div>
        <input id="w-note" class="app-input" placeholder="Note (optional)" style="margin-bottom:10px">
        <button class="btn btn-primary" onclick="logWeight()">Save Weight ⚖️</button>
      </div>
    </div>

    <div class="sec-label">History</div>
    <div class="app-card"><div class="app-card-body">${list}</div></div>
  `;
}
async function logWeight() {
  const kg = parseFloat($('#w-kg').value);
  const fat = parseFloat($('#w-fat').value) || null;
  const note = $('#w-note').value.trim();
  if (!kg) { toast('Enter a weight!', 'warning'); return; }
  await api('/api/weight', { method:'POST', body: JSON.stringify({ weight_kg:kg, body_fat_pct:fat, note }) });
  toast('Weight logged!', 'success');
  await load();
  setTimeout(drawWeightChart, 200);
}
async function deleteWeight(id) {
  await api(`/api/weight/${id}`, { method:'DELETE' });
  toast('Entry deleted', 'info');
  await load();
}
function drawWeightChart() {
  const canvas = $('#chart-weight');
  if (!canvas) return;
  const history = (D.weight_history || []).slice(0, 20).reverse();
  if (history.length < 2) return;
  const W = canvas.offsetWidth || 300;
  canvas.width = W; canvas.height = 100;
  const ctx = canvas.getContext('2d');
  const pad = { l: 36, r: 8, t: 10, b: 22 };
  const cW = W - pad.l - pad.r, cH = 100 - pad.t - pad.b;
  const weights = history.map(x => x.weight_kg);
  const minW = Math.floor(Math.min(...weights) - 1);
  const maxW = Math.ceil(Math.max(...weights) + 1);
  const range = maxW - minW || 1;
  // Grid
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
  [minW, Math.round((minW+maxW)/2), maxW].forEach(v => {
    const y = pad.t + cH - ((v-minW)/range)*cH;
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W-pad.r, y); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.font = '9px Outfit'; ctx.textAlign = 'right';
    ctx.fillText(v, pad.l-3, y+3);
  });
  // Points
  const pts = history.map((x, i) => ({
    x: pad.l + (i / (history.length - 1)) * cW,
    y: pad.t + cH - ((x.weight_kg - minW) / range) * cH
  }));
  // Fill
  const grad = ctx.createLinearGradient(0, pad.t, 0, pad.t+cH);
  grad.addColorStop(0, 'rgba(255,255,255,0.15)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.beginPath(); ctx.moveTo(pts[0].x, pad.t+cH);
  pts.forEach(p => ctx.lineTo(p.x, p.y)); ctx.lineTo(pts[pts.length-1].x, pad.t+cH);
  ctx.fillStyle = grad; ctx.fill();
  // Line
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); pts.forEach((p,i) => i===0 ? ctx.moveTo(p.x,p.y) : ctx.lineTo(p.x,p.y)); ctx.stroke();
  // Dots
  pts.forEach(p => {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI*2); ctx.fill();
  });
  // X labels
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.font = '9px Outfit'; ctx.textAlign = 'center';
  history.forEach((x,i) => {
    if (i % 4 === 0) ctx.fillText(fmt(x.created_at), pad.l+(i/(history.length-1))*cW, 100-4);
  });
}

//  MOOD 
let selectedMood = 7;
function setMood(s) {
  selectedMood = s;
  $$('.mood-emoji-btn').forEach(b => b.classList.remove('selected'));
  const btn = $('#mood-btn-'+s);
  if (btn) btn.classList.add('selected');
}
function Mood() {
  const history = D.mood_history || [];
  const emojis  = ['😞','😔','😐','😑','🙂','😊','😄','😁','🤩','🔥'];
  const labels  = ['Awful','Bad','Meh','Low','Okay','Good','Great','Amazing','Epic','Perfect'];
  const avgScore = history.length
    ? +(history.slice(0,7).reduce((a,x)=>a+(x.score||0),0)/Math.min(history.length,7)).toFixed(1) : null;
  const todayMood = history.find(x => (x.created_at||'').slice(0,10) === today());

  let grid = '';
  for (let i=1; i<=10; i++) {
    grid += `<button id="mood-btn-${i}" class="mood-emoji-btn ${i===selectedMood?'selected':''}" onclick="setMood(${i})" title="${i}/10 - ${labels[i-1]}">
      <span class="mood-emoji-face">${emojis[i-1]}</span>
      <span class="mood-emoji-num">${i}</span>
    </button>`;
  }

  // Mood bar chart — last 7 days
  const last7 = history.slice(0,7).reverse();
  const moodBars = last7.map(x => {
    const pct = Math.round((x.score||0)/10*100);
    const emoji = emojis[(x.score||1)-1];
    return `<div class="mood-bar-col">
      <div class="mood-bar-fill" style="height:${pct}%;background:${moodColor(x.score)}"></div>
      <div class="mood-bar-label">${emoji}</div>
    </div>`;
  }).join('');

  const list = history.map(x => `
    <div class="list-row">
      <div class="list-icon yellow" style="font-size:20px">${emojis[(x.score||1)-1]}</div>
      <div class="list-body">
        <div class="list-title">${labels[(x.score||1)-1]} <span style="color:var(--t2);font-weight:500;font-size:12px">(${x.score}/10)</span></div>
        <div class="list-detail">${x.note || ''}</div>
      </div>
      <span class="list-right">${fmt(x.created_at)}</span>
    </div>`).join('') ||
    `<div class="empty-state"><div class="empty-icon"></div><div class="empty-text">No mood logged yet</div></div>`;

  return `
    <!-- Stats -->
    <div class="stats-row">
      <div class="stat-chip"><div class="stat-num" style="color:var(--amber)">${avgScore ?? '–'}</div><div class="stat-label">7-Day Avg</div></div>
      <div class="stat-chip"><div class="stat-num" style="color:var(--green)">${todayMood ? emojis[(todayMood.score||1)-1] : '–'}</div><div class="stat-label">Today</div></div>
      <div class="stat-chip"><div class="stat-num" style="color:var(--cyan)">${history.length}</div><div class="stat-label">Logged</div></div>
    </div>

    <!-- 7-day mood chart -->
    ${last7.length >= 2 ? `
    <div class="mood-chart-card">
      <div class="mood-chart-title">7-Day Mood</div>
      <div class="mood-bar-chart">${moodBars}</div>
    </div>` : ''}

    <!-- Emoji picker -->
    <div class="sec-label">How are you feeling?</div>
    <div class="app-card">
      <div class="app-card-body" style="padding-top:16px;padding-bottom:14px">
        <div class="mood-grid">${grid}</div>
        <div class="mood-selected-label" id="mood-sel-label">${labels[selectedMood-1]}</div>
        <input id="m-note" class="app-input" placeholder="What's making you feel this way?" style="margin-bottom:10px">
        <button class="btn btn-primary" onclick="logMood()">Log Mood ✓</button>
      </div>
    </div>

    <div class="sec-label">History</div>
    <div class="app-card"><div class="app-card-body">${list}</div></div>`;
}
function moodColor(score) {
  if (score >= 8) return 'var(--green)';
  if (score >= 6) return 'var(--amber)';
  if (score >= 4) return 'rgba(255,255,255,0.4)';
  return 'var(--red)';
}
async function logMood() {
  const note = $('#m-note').value.trim();
  await api('/api/mood', { method:'POST', body: JSON.stringify({ score:selectedMood, tags:[], note }) });
  toast(`Mood logged: ${selectedMood}/10`, 'success');
  await load();
}

//  GOALS 
const GOAL_CATS = ['fitness','body','nutrition','sleep','work','mindset','other'];
function Goals() {
  const goals = D.goals || [];
  const active   = goals.filter(g => !g.achieved);
  const achieved = goals.filter(g => g.achieved);

  function goalCard(g) {
    const pct = g.target_value ? clamp(Math.round((g.current_value / g.target_value) * 100), 0, 100) : 0;
    const catColors = { fitness:'var(--green)', body:'var(--orange)', nutrition:'var(--amber)',
      sleep:'var(--cyan)', work:'var(--purple)', mindset:'var(--purple)', other:'var(--t2)' };
    const catColor = catColors[g.category] || 'var(--t2)';
    return `
      <div class="goal-card ${g.achieved ? 'achieved' : ''}">
        <div class="goal-header">
          <div>
            <div class="goal-cat" style="color:${catColor}">${g.category || 'goal'}</div>
            <div class="goal-title">${esc(g.name)}</div>
          </div>
          <div style="text-align:right">
            ${g.achieved
              ? `<div class="goal-badge achieved-badge">✓ Done</div>`
              : `<div class="goal-badge">${pct}%</div>`}
            ${g.deadline ? `<div style="font-size:10px;color:var(--t3);margin-top:3px">${fmt(g.deadline)}</div>` : ''}
          </div>
        </div>
        <div class="goal-vals-row">
          <span>${g.current_value}<span style="color:var(--t2)"> / ${g.target_value} ${g.unit||''}</span></span>
          <div style="display:flex;gap:6px">
            <button class="goal-inc-btn" onclick="updateGoal(${g.id}, ${(g.current_value||0)+1})">+1</button>
            <button class="goal-inc-btn" onclick="goalSetValue(${g.id}, ${g.current_value}, ${g.target_value})">Set</button>
            ${!g.achieved ? `<button class="goal-inc-btn complete-btn" onclick="updateGoal(${g.id}, ${g.target_value}, true)">✓</button>` : ''}
            <button class="goal-inc-btn del-btn-sm" onclick="deleteGoal(${g.id})">✕</button>
          </div>
        </div>
        <div class="goal-track"><div class="goal-fill" style="width:${pct}%"></div></div>
      </div>`;
  }

  return `
    <!-- Summary -->
    <div class="stats-row">
      <div class="stat-chip"><div class="stat-num" style="color:var(--green)">${active.length}</div><div class="stat-label">Active</div></div>
      <div class="stat-chip"><div class="stat-num" style="color:var(--amber)">${achieved.length}</div><div class="stat-label">Achieved</div></div>
      <div class="stat-chip"><div class="stat-num" style="color:var(--cyan)">${goals.length}</div><div class="stat-label">Total</div></div>
    </div>

    <!-- Active goals -->
    ${active.length ? `<div class="sec-label">Active Goals</div>${active.map(goalCard).join('')}` :
      `<div class="empty-state" style="margin:20px 0"><div class="empty-text">No active goals. Create one below!</div></div>`}

    <!-- Achieved -->
    ${achieved.length ? `<div class="sec-label">Achieved 🏆</div>${achieved.map(goalCard).join('')}` : ''}

    <!-- Add Goal -->
    <div class="sec-label">New Goal</div>
    <div class="app-card">
      <div class="app-card-body" style="padding-top:14px;padding-bottom:14px">
        <input id="g-name" class="app-input" placeholder="Goal name (e.g., Bench 100kg)" style="margin-bottom:8px">
        <!-- Category chips -->
        <div class="goal-cat-chips">
          ${GOAL_CATS.map(c => `<button class="goal-cat-chip" id="gc-${c}" onclick="selectGoalCat('${c}')">${c}</button>`).join('')}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">
          <input id="g-target" class="app-input" type="number" step="0.1" placeholder="Target value">
          <input id="g-unit"   class="app-input" placeholder="Unit (kg, days…)">
          <input id="g-current" class="app-input" type="number" step="0.1" placeholder="Current value (0)">
          <input id="g-deadline" class="app-input" type="date" placeholder="Deadline (opt)">
        </div>
        <button class="btn btn-primary" onclick="addGoal()">Create Goal 🎯</button>
      </div>
    </div>`;
}
let _selectedGoalCat = 'fitness';
function selectGoalCat(cat) {
  _selectedGoalCat = cat;
  $$('.goal-cat-chip').forEach(b => b.classList.remove('active'));
  const b = $(`#gc-${cat}`); if (b) b.classList.add('active');
}
function goalSetValue(id, cur, target) {
  const val = parseFloat(prompt(`Set current value (was ${cur}):`, cur));
  if (!isNaN(val)) updateGoal(id, val, val >= target);
}
async function addGoal() {
  const name    = $('#g-name').value.trim();
  const target  = parseFloat($('#g-target').value);
  const unit    = $('#g-unit').value.trim();
  const current = parseFloat($('#g-current').value) || 0;
  const deadline = $('#g-deadline').value || null;
  if (!name || !target) { toast('Enter name and target!', 'warning'); return; }
  await api('/api/goals', { method:'POST', body: JSON.stringify({ name, target_value:target, current_value:current, unit, category:_selectedGoalCat, deadline }) });
  toast('Goal created!', 'success');
  await load();
}
async function updateGoal(id, val, achieve=false) {
  await api(`/api/goals/${id}`, { method:'PATCH', body: JSON.stringify({ current_value:val, achieved:achieve }) });
  if (achieve) toast('Goal achieved! 🏆', 'success');
  await load();
}
async function deleteGoal(id) {
  await api(`/api/goals/${id}`, { method:'DELETE' });
  toast('Goal deleted', 'info');
  await load();
}

//  PHOTOS 
let photoData = [];
async function fetchPhotos() {
  photoData = await api("/api/photos");
  if (tab === "Photos") render();
}
function Photos() {
  if (!photoData.length) fetchPhotos(); // async load
  
  let list = photoData.map(p => `
    <div class="photo-thumb" onclick="viewPhoto(${p.id})">
      <img src="${p.data}" onerror="this.style.display='none'">
      <div class="photo-meta">
        <div class="photo-date">${fmt(p.created_at)}</div>
        <button class="photo-del" onclick="event.stopPropagation(); deletePhoto(${p.id})"></button>
      </div>
    </div>
  `).join("") || `<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon"></div><div class="empty-text">No progress photos yet</div></div>`;

  return `
    <button class="photo-btn-big" onclick="document.getElementById('photo-upload-input').click()">
      <span style="font-size:22px"></span> Capture Progress Photo
    </button>
    
    <div class="photo-grid">${list}</div>
  `;
}
function handlePhotoUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (ev) => {
    const img = new Image();
    img.src = ev.target.result;
    img.onload = async () => {
      const canvas = document.createElement("canvas");
      const MAX = 800;
      let w = img.width, h = img.height;
      if (w > h && w > MAX) { h *= MAX/w; w = MAX; }
      else if (h > MAX) { w *= MAX/h; h = MAX; }
      canvas.width = w; canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      const data = canvas.toDataURL("image/jpeg", 0.7);
      
      const btn = document.querySelector(".photo-btn-big");
      if (btn) btn.textContent = "Uploading...";
      await api("/api/photos", { method:"POST", body: JSON.stringify({ data }) });
      await fetchPhotos();
    };
  };
  reader.readAsDataURL(file);
}
async function deletePhoto(id) {
  if (!confirm("Delete this photo?")) return;
  await api(`/api/photos/${id}`, { method:"DELETE" });
  await fetchPhotos();
}
function viewPhoto(id) {
  const p = photoData.find(x => x.id === id);
  if (p && p.data) {
    const w = window.open();
    w.document.write(`<img src="${p.data}" style="max-width:100%">`);
  }
}

//  MOBILE — Touch Ripple 
function addRipple(e) {
  const btn = e.currentTarget;
  const existing = btn.querySelector('.ripple');
  if (existing) existing.remove();
  const r = document.createElement('span');
  r.className = 'ripple';
  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 1.6;
  const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left - size / 2;
  const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top - size / 2;
  r.style.cssText = `width:${size}px;height:${size}px;left:${x}px;top:${y}px`;
  btn.appendChild(r);
  r.addEventListener('animationend', () => r.remove());
}
function initRipples() {
  document.querySelectorAll('.nav-item, .numkey, .btn, .water-btn, .hdr-btn, .app-card-action').forEach(el => {
    el.removeEventListener('touchstart', addRipple);
    el.addEventListener('touchstart', addRipple, { passive: true });
  });
}

//  MOBILE — Swipe Gestures (left/right to switch tabs) 
function initSwipeGesture() {
  const wrap = document.querySelector('.content-wrap');
  if (!wrap) return;
  let startX = 0, startY = 0, startTime = 0;
  wrap.addEventListener('touchstart', e => {
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    startTime = Date.now();
  }, { passive: true });
  wrap.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;
    const dt = Date.now() - startTime;
    // Only register fast horizontal swipes that aren't mostly vertical scrolls
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 350) {
      const idx = TAB_ORDER.indexOf(tab);
      if (dx < 0 && idx < TAB_ORDER.length - 1) {
        switchTab(TAB_ORDER[idx + 1], 'forward');
      } else if (dx > 0 && idx > 0) {
        switchTab(TAB_ORDER[idx - 1], 'back');
      }
      if (navigator.vibrate) navigator.vibrate(8);
    }
  }, { passive: true });
}

//  MOBILE — Pull to Refresh 
function initPullToRefresh() {
  const wrap = document.querySelector('.content-wrap');
  if (!wrap) return;
  let startY = 0, pulling = false;
  let indicator = document.createElement('div');
  indicator.className = 'pull-refresh-indicator';
  indicator.innerHTML = '<div class="pull-spinner"></div>';
  document.querySelector('.shell')?.prepend(indicator);

  wrap.addEventListener('touchstart', e => {
    if (wrap.scrollTop === 0) startY = e.touches[0].clientY;
  }, { passive: true });
  wrap.addEventListener('touchmove', e => {
    if (startY > 0) {
      const dy = e.touches[0].clientY - startY;
      if (dy > 0 && dy < 80) {
        indicator.style.height = dy * 0.6 + 'px';
        indicator.style.opacity = Math.min(1, dy / 50);
        pulling = dy > 50;
        indicator.classList.toggle('ready', pulling);
      }
    }
  }, { passive: true });
  wrap.addEventListener('touchend', async () => {
    if (pulling) {
      indicator.classList.add('loading');
      if (navigator.vibrate) navigator.vibrate([10, 50, 10]);
      await load();
    }
    indicator.style.height = '0';
    indicator.style.opacity = '0';
    indicator.classList.remove('ready', 'loading');
    startY = 0; pulling = false;
  }, { passive: true });
}

//  COLLAPSING HEADER ON SCROLL 
function initCollapsingHeader() {
  const wrap = document.querySelector('.content-wrap');
  const header = document.querySelector('.app-header');
  const sub = document.querySelector('#header-sub');
  if (!wrap || !header) return;
  let lastScroll = 0;
  wrap.addEventListener('scroll', () => {
    const y = wrap.scrollTop;
    // Collapse: shrink header slightly, hide sub text
    if (y > 60) {
      header.classList.add('hdr-compact');
    } else {
      header.classList.remove('hdr-compact');
    }
    // Hide on fast scroll down, show on scroll up
    if (y > lastScroll + 6 && y > 100) {
      header.classList.add('hdr-hidden');
    } else if (y < lastScroll - 4) {
      header.classList.remove('hdr-hidden');
    }
    lastScroll = y;
  }, { passive: true });
}

//  INIT 
window.addEventListener("DOMContentLoaded", () => {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").then(() => subscribePush());
  }
  setTimeout(() => {
    hideSplash();
    setTimeout(() => {
      boot().then(() => {
        initRipples();
        initSwipeGesture();
        initPullToRefresh();
        initCollapsingHeader();
        updateFab('Today');
        // Show welcome toast
        setTimeout(() => toast('Welcome back, Ajay 🔥', 'success', 2500), 600);
      });
    }, 400);
  }, 1800);
});
