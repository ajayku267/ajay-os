import express from "express";
import session from "express-session";
import dotenv from "dotenv";
import { DatabaseSync } from "node:sqlite";
import OpenAI from "openai";
import webpush from "web-push";
import { mkdirSync, writeFileSync, existsSync, unlinkSync } from "node:fs";
import { join } from "node:path";

dotenv.config();

// Ensure data directory exists
mkdirSync("data", { recursive: true });

const app = express();
const db = new DatabaseSync("data/ajay.db");
const PORT = process.env.PORT || 3000;

//  VAPID KEYS (Web Push) 
const VAPID_PUBLIC  = process.env.VAPID_PUBLIC_KEY  || "";
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY || "";
const VAPID_EMAIL   = process.env.VAPID_EMAIL       || "mailto:ajay@ajayos.app";

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails(VAPID_EMAIL, VAPID_PUBLIC, VAPID_PRIVATE);
}

//  AI (Groq via OpenAI-compatible API) 
const ai = process.env.GROQ_API_KEY
  ? new OpenAI({
      apiKey: process.env.GROQ_API_KEY,
      baseURL: "https://api.groq.com/openai/v1"
    })
  : null;

const MODEL = "llama-3.3-70b-versatile";

const SYSTEM_PROMPT = `You are AJAY OS  the personal AI for Ajay Kumar.

PROFILE:
- Height: 183 cm | Weight: ~80 kg | Level: Beginner | Gym: 6 days/week
- Goals: overall fitness, fat loss, muscle building, lean aesthetic body
- Diet: vegetarian | Allergy: BANANA (never suggest or log banana)

PERFORMANCE BASELINES (do not invent beyond these):
- Incline dumbbell press: 17.5 kg each  8 reps (peak recorded)
- Flat dumbbell press: 15 kg each  10 reps  3 sets
- Hammer curl: 10 kg each  12 reps  3 sets
- Concentration curl: 7.5 kg each  12 reps  3 sets
- Rear delt fly machine: 46 kg  15 reps
- Face pull: 38 kg  12 reps
- Leg press: 90 kg  60 total reps
- Countdown squats 151: 120 total reps

RECOVERY: After high-volume leg session  only mild thigh tightness, not severe. Shoulder pain previously reported; now resolved.

ROUTINE: Morning gym 7:308 AM. Cardio: jogging, Surya Namaskar. Sleep baseline: ~6 hours (10:30 PM4:30 AM).

NUTRITION CONTEXT: Protein target 120160 g/day (user-reported, not verified). Common foods: milk, post-workout shake (milk+chana+cashew+almond), paneer, curd, roti, daliya, khichdi. Never log banana.

WORK: Active on content creation (20k+ reels), affiliate (Digistore24), and web projects (AJAY OS, budget tracker, Sharma Overseas, taxi site).

TASK: Analyze Ajay's log entry. Return ONLY valid JSON, no markdown, no code fences:
{
  "categories": ["workout|food|sleep|work|mind"],
  "metrics": {"energy": 1-10, "focus": 1-10, "recovery": 1-10, "sleep": 1-10},
  "summary": "concise 1-2 sentence insight",
  "adjustment": "one specific next action",
  "workout": {"exercise": "", "muscle": "", "sets": null, "reps": null, "weight": null, "soreness": null},
  "meal": {"meal": "", "protein": null, "calories": null},
  "work": {"project": "", "minutes": null, "focus": null}
}
Omit uncertain metric keys. Use null for any value not clearly stated. Never diagnose. Never invent data.`;

// Helper: call Groq
async function ask(systemContent, userContent) {
  const r = await ai.chat.completions.create({
    model: MODEL,
    messages: [
      { role: "system", content: systemContent },
      { role: "user", content: userContent }
    ]
  });
  return r.choices[0].message.content;
}

//  DATABASE SETUP 
db.exec(`
  CREATE TABLE IF NOT EXISTS logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    text TEXT NOT NULL,
    categories TEXT DEFAULT '[]',
    metrics TEXT DEFAULT '{}',
    summary TEXT DEFAULT '',
    adjustment TEXT DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS workouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    exercise TEXT,
    muscle TEXT,
    sets INTEGER,
    reps INTEGER,
    weight REAL,
    soreness INTEGER
  );
  CREATE TABLE IF NOT EXISTS meals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    meal TEXT,
    protein REAL,
    calories REAL
  );
  CREATE TABLE IF NOT EXISTS work_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    project TEXT,
    minutes INTEGER,
    focus INTEGER
  );
  CREATE TABLE IF NOT EXISTS cardio (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    type TEXT,
    distance_km REAL,
    duration_min INTEGER,
    calories INTEGER
  );
  CREATE TABLE IF NOT EXISTS water_intake (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    date TEXT NOT NULL,
    amount_ml INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS sleep_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    date TEXT NOT NULL,
    bedtime TEXT,
    wake_time TEXT,
    duration_hours REAL,
    quality INTEGER
  );
  CREATE TABLE IF NOT EXISTS habits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    date TEXT NOT NULL,
    gym INTEGER DEFAULT 0,
    protein INTEGER DEFAULT 0,
    sleep INTEGER DEFAULT 0,
    water INTEGER DEFAULT 0,
    work INTEGER DEFAULT 0,
    cardio INTEGER DEFAULT 0
  );

  -- NEW TABLES --

  CREATE TABLE IF NOT EXISTS weight_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    date TEXT NOT NULL,
    weight_kg REAL NOT NULL,
    body_fat_pct REAL,
    note TEXT
  );
  CREATE TABLE IF NOT EXISTS mood_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    date TEXT NOT NULL,
    score INTEGER NOT NULL,
    tags TEXT DEFAULT '[]',
    note TEXT
  );
  CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    name TEXT NOT NULL,
    category TEXT DEFAULT 'body',
    target_value REAL,
    current_value REAL DEFAULT 0,
    unit TEXT,
    deadline TEXT,
    achieved INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS photos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    note TEXT,
    data TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS push_subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    subscription TEXT NOT NULL UNIQUE
  );
`);

//  MIDDLEWARE 
app.use(express.json({ limit: "10mb" })); // large for base64 photos
app.use(session({
  secret: process.env.SESSION_SECRET || "dev-only-change-me",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", maxAge: 1000 * 60 * 60 * 24 * 30 }
}));
app.use(express.static("public"));

// Auth middleware
const auth = (req, res, next) => req.session.ok ? next() : res.status(401).json({ error: "Locked" });

// Helper: query rows
const rows = (table, n = 100) =>
  db.prepare(`SELECT * FROM ${table} ORDER BY created_at DESC LIMIT ?`).all(n);

//  AUTH ROUTES 
app.post("/api/login", (req, res) => {
  if (String(req.body.pin) === String(process.env.AJAY_OS_PIN || "2107")) {
    req.session.ok = true;
    return res.json({ ok: true });
  }
  res.status(401).json({ error: "Wrong PIN" });
});

app.get("/api/me", (req, res) => res.json({ authenticated: !!req.session.ok }));

//  DASHBOARD 
app.get("/api/dashboard", auth, (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const water  = db.prepare("SELECT * FROM water_intake WHERE date = ?").get(today);
  const habit  = db.prepare("SELECT * FROM habits WHERE date = ?").get(today);
  const weight = db.prepare("SELECT * FROM weight_logs WHERE date = ? ORDER BY created_at DESC LIMIT 1").get(today);
  const mood   = db.prepare("SELECT * FROM mood_logs WHERE date = ? ORDER BY created_at DESC LIMIT 1").get(today);

  res.json({
    logs:    rows("logs", 60).map(x => ({
      ...x,
      categories: JSON.parse(x.categories),
      metrics:    JSON.parse(x.metrics)
    })),
    workouts: rows("workouts"),
    meals:    rows("meals"),
    work:     rows("work_sessions"),
    cardio:   rows("cardio", 50),
    sleep:    rows("sleep_logs", 30),
    weight_history: db.prepare("SELECT * FROM weight_logs ORDER BY created_at DESC LIMIT 60").all(),
    mood_history:   db.prepare("SELECT * FROM mood_logs ORDER BY created_at DESC LIMIT 30").all(),
    goals:          db.prepare("SELECT * FROM goals ORDER BY created_at DESC").all(),
    water_today:    water?.amount_ml || 0,
    weight_today:   weight || null,
    mood_today:     mood   || null,
    habits_today:   habit  || { gym:0, protein:0, sleep:0, water:0, work:0, cardio:0 },
    habits_history: db.prepare("SELECT * FROM habits ORDER BY date DESC LIMIT 30").all()
  });
});

//  GENERIC EDIT 
app.patch("/api/edit/:table/:id", auth, (req, res) => {
  const allowed = ["logs", "workouts", "meals", "work_sessions", "cardio", "sleep_logs", "weight_logs", "mood_logs", "goals"];
  const table = req.params.table;
  if (!allowed.includes(table)) return res.status(400).json({error: "Invalid table"});
  
  const keys = Object.keys(req.body);
  if (keys.length === 0) return res.json({ok: true});
  
  const setStr = keys.map(k => `${k} = ?`).join(", ");
  const values = Object.values(req.body);
  try {
    db.prepare(`UPDATE ${table} SET ${setStr} WHERE id = ?`).run(...values, req.params.id);
    res.json({ok: true});
  } catch(e) {
    res.status(500).json({error: e.message});
  }
});

//  LOG ROUTES 
app.delete("/api/log/:id", auth, (req, res) => {
  db.prepare("DELETE FROM logs WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

app.delete("/api/workout/:id", auth, (req, res) => {
  db.prepare("DELETE FROM workouts WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

//  CARDIO 
app.post("/api/cardio", auth, (req, res) => {
  const { type, distance_km, duration_min, calories } = req.body;
  const info = db.prepare("INSERT INTO cardio(type,distance_km,duration_min,calories) VALUES(?,?,?,?)")
    .run(type, distance_km||null, duration_min||null, calories||null);
  res.json({ id: info.lastInsertRowid, ok: true });
});

//  SLEEP 
app.post("/api/sleep", auth, (req, res) => {
  const { bedtime, wake_time, duration_hours, quality } = req.body;
  const date = new Date().toISOString().slice(0, 10);
  const info = db.prepare("INSERT INTO sleep_logs(date,bedtime,wake_time,duration_hours,quality) VALUES(?,?,?,?,?)")
    .run(date, bedtime||null, wake_time||null, duration_hours||null, quality||null);
  res.json({ id: info.lastInsertRowid, ok: true });
});

//  WATER 
app.post("/api/water", auth, (req, res) => {
  const date = new Date().toISOString().slice(0, 10);
  const amount = Number(req.body.amount_ml) || 250;
  const existing = db.prepare("SELECT * FROM water_intake WHERE date = ?").get(date);
  if (existing) {
    db.prepare("UPDATE water_intake SET amount_ml = amount_ml + ? WHERE date = ?").run(amount, date);
  } else {
    db.prepare("INSERT INTO water_intake(date, amount_ml) VALUES(?,?)").run(date, amount);
  }
  const updated = db.prepare("SELECT * FROM water_intake WHERE date = ?").get(date);
  res.json({ total_ml: updated.amount_ml, ok: true });
});

app.delete("/api/water", auth, (req, res) => {
  const date = new Date().toISOString().slice(0, 10);
  db.prepare("UPDATE water_intake SET amount_ml = 0 WHERE date = ?").run(date);
  res.json({ ok: true });
});

//  HABITS 
app.post("/api/habits", auth, (req, res) => {
  const date = new Date().toISOString().slice(0, 10);
  const { gym, protein, sleep, water, work, cardio } = req.body;
  const existing = db.prepare("SELECT * FROM habits WHERE date = ?").get(date);
  if (existing) {
    db.prepare("UPDATE habits SET gym=?,protein=?,sleep=?,water=?,work=?,cardio=? WHERE date=?")
      .run(gym?1:0, protein?1:0, sleep?1:0, water?1:0, work?1:0, cardio?1:0, date);
  } else {
    db.prepare("INSERT INTO habits(date,gym,protein,sleep,water,work,cardio) VALUES(?,?,?,?,?,?,?)")
      .run(date, gym?1:0, protein?1:0, sleep?1:0, water?1:0, work?1:0, cardio?1:0);
  }
  res.json({ ok: true });
});

//  WEIGHT 
app.post("/api/weight", auth, (req, res) => {
  const { weight_kg, body_fat_pct, note } = req.body;
  if (!weight_kg) return res.status(400).json({ error: "weight_kg required" });
  const date = new Date().toISOString().slice(0, 10);
  const info = db.prepare("INSERT INTO weight_logs(date,weight_kg,body_fat_pct,note) VALUES(?,?,?,?)")
    .run(date, weight_kg, body_fat_pct||null, note||null);
  res.json({ id: info.lastInsertRowid, ok: true });
});

app.get("/api/weight", auth, (req, res) => {
  const data = db.prepare("SELECT * FROM weight_logs ORDER BY created_at DESC LIMIT 60").all();
  res.json(data);
});

app.delete("/api/weight/:id", auth, (req, res) => {
  db.prepare("DELETE FROM weight_logs WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

//  MOOD 
app.post("/api/mood", auth, (req, res) => {
  const { score, tags, note } = req.body;
  if (!score) return res.status(400).json({ error: "score required" });
  const date = new Date().toISOString().slice(0, 10);
  const info = db.prepare("INSERT INTO mood_logs(date,score,tags,note) VALUES(?,?,?,?)")
    .run(date, score, JSON.stringify(tags||[]), note||null);
  res.json({ id: info.lastInsertRowid, ok: true });
});

app.get("/api/mood", auth, (req, res) => {
  const data = db.prepare("SELECT * FROM mood_logs ORDER BY created_at DESC LIMIT 30").all()
    .map(x => ({ ...x, tags: JSON.parse(x.tags||"[]") }));
  res.json(data);
});

//  GOALS 
app.get("/api/goals", auth, (req, res) => {
  res.json(db.prepare("SELECT * FROM goals ORDER BY created_at DESC").all());
});

app.post("/api/goals", auth, (req, res) => {
  const { name, category, target_value, current_value, unit, deadline } = req.body;
  if (!name) return res.status(400).json({ error: "name required" });
  const info = db.prepare(
    "INSERT INTO goals(name,category,target_value,current_value,unit,deadline) VALUES(?,?,?,?,?,?)"
  ).run(name, category||"body", target_value||null, current_value||0, unit||null, deadline||null);
  res.json({ id: info.lastInsertRowid, ok: true });
});

app.patch("/api/goals/:id", auth, (req, res) => {
  const { current_value, achieved } = req.body;
  const now = new Date().toISOString();
  db.prepare("UPDATE goals SET current_value=?, achieved=?, updated_at=? WHERE id=?")
    .run(current_value, achieved?1:0, now, req.params.id);
  res.json({ ok: true });
});

app.delete("/api/goals/:id", auth, (req, res) => {
  db.prepare("DELETE FROM goals WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

//  PHOTOS 
app.post("/api/photos", auth, (req, res) => {
  const { data, note } = req.body;
  if (!data) return res.status(400).json({ error: "image data required" });
  const info = db.prepare("INSERT INTO photos(data,note) VALUES(?,?)")
    .run(data, note||null);
  res.json({ id: info.lastInsertRowid, ok: true });
});

app.get("/api/photos", auth, (req, res) => {
  const photos = db.prepare("SELECT id, created_at, note FROM photos ORDER BY created_at DESC LIMIT 50").all();
  res.json(photos);
});

app.get("/api/photos/:id", auth, (req, res) => {
  const photo = db.prepare("SELECT * FROM photos WHERE id = ?").get(req.params.id);
  if (!photo) return res.status(404).json({ error: "Not found" });
  res.json(photo);
});

app.delete("/api/photos/:id", auth, (req, res) => {
  db.prepare("DELETE FROM photos WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

//  PUSH NOTIFICATIONS 
app.get("/api/push/vapid-public-key", auth, (req, res) => {
  res.json({ key: VAPID_PUBLIC || null });
});

app.post("/api/push/subscribe", auth, (req, res) => {
  const sub = JSON.stringify(req.body);
  try {
    db.prepare("INSERT OR IGNORE INTO push_subscriptions(subscription) VALUES(?)").run(sub);
  } catch(e) { /* already exists */ }
  res.json({ ok: true });
});

app.post("/api/push/send", auth, async (req, res) => {
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) {
    return res.status(503).json({ error: "VAPID keys not configured" });
  }
  const { title, body, icon } = req.body;
  const subs = db.prepare("SELECT subscription FROM push_subscriptions").all();
  const payload = JSON.stringify({ title: title || "AJAY OS", body: body || "Check in!", icon: icon || "/icon.svg" });
  const results = await Promise.allSettled(
    subs.map(s => webpush.sendNotification(JSON.parse(s.subscription), payload))
  );
  const sent = results.filter(r => r.status === "fulfilled").length;
  res.json({ sent, total: subs.length, ok: true });
});

//  CHARTS 
app.get("/api/charts", auth, (req, res) => {
  const metrics = db.prepare(`
    SELECT DATE(created_at) as date,
      AVG(CAST(json_extract(metrics,'$.energy') AS REAL)) as energy,
      AVG(CAST(json_extract(metrics,'$.sleep') AS REAL)) as sleep,
      AVG(CAST(json_extract(metrics,'$.focus') AS REAL)) as focus,
      AVG(CAST(json_extract(metrics,'$.recovery') AS REAL)) as recovery,
      COUNT(*) as log_count
    FROM logs
    WHERE created_at >= DATE('now','-14 days')
    GROUP BY DATE(created_at)
    ORDER BY date ASC
  `).all();
  const protein = db.prepare(`
    SELECT DATE(created_at) as date, SUM(protein) as total_protein
    FROM meals WHERE created_at >= DATE('now','-14 days')
    GROUP BY DATE(created_at) ORDER BY date ASC
  `).all();
  const workoutVol = db.prepare(`
    SELECT DATE(created_at) as date, COUNT(*) as exercises
    FROM workouts WHERE created_at >= DATE('now','-30 days')
    GROUP BY DATE(created_at) ORDER BY date ASC
  `).all();
  const weightTrend = db.prepare(`
    SELECT date, AVG(weight_kg) as weight_kg
    FROM weight_logs WHERE created_at >= DATE('now','-30 days')
    GROUP BY date ORDER BY date ASC
  `).all();
  const moodTrend = db.prepare(`
    SELECT date, AVG(score) as score
    FROM mood_logs WHERE created_at >= DATE('now','-14 days')
    GROUP BY date ORDER BY date ASC
  `).all();
  const sleepTrend = db.prepare(`
    SELECT date, AVG(duration_hours) as duration_hours, AVG(quality) as quality
    FROM sleep_logs WHERE created_at >= DATE('now','-14 days')
    GROUP BY date ORDER BY date ASC
  `).all();
  res.json({ metrics, protein, workoutVol, weightTrend, moodTrend, sleepTrend });
});

//  AI LOG 
app.post("/api/log", auth, async (req, res) => {
  let text = String(req.body.text || "").trim();
  if (!text) return res.status(400).json({ error: "Text required" });

  let a = {
    categories: [],
    metrics: {},
    summary: "Saved. AI offline  add GROQ_API_KEY to .env.",
    adjustment: "Keep logging consistently."
  };

  if (ai) {
    try {
      const raw = await ask(SYSTEM_PROMPT, text);
      a = JSON.parse(raw.trim());
    } catch (e) {
      console.error("Groq parse error:", e.message);
    }
  }

  let info = db.prepare(
    "INSERT INTO logs(text,categories,metrics,summary,adjustment) VALUES(?,?,?,?,?)"
  ).run(text, JSON.stringify(a.categories || []), JSON.stringify(a.metrics || {}), a.summary || "", a.adjustment || "");

  if (a.workout?.exercise)
    db.prepare("INSERT INTO workouts(exercise,muscle,sets,reps,weight,soreness) VALUES(?,?,?,?,?,?)")
      .run(a.workout.exercise, a.workout.muscle, a.workout.sets, a.workout.reps, a.workout.weight, a.workout.soreness);

  if (a.meal?.meal)
    db.prepare("INSERT INTO meals(meal,protein,calories) VALUES(?,?,?)")
      .run(a.meal.meal, a.meal.protein, a.meal.calories);

  if (a.work?.project)
    db.prepare("INSERT INTO work_sessions(project,minutes,focus) VALUES(?,?,?)")
      .run(a.work.project, a.work.minutes, a.work.focus);

  res.json({ id: info.lastInsertRowid, ...a });
});

//  LOCAL BRAIN 
function localBrain(question, data) {
  const q = (question || "").toLowerCase();
  const { logs, workouts, meals, work } = data;

  const avg = (arr, key) => {
    const v = arr.map(x => x[key]).filter(Number.isFinite);
    return v.length ? +(v.reduce((a,b)=>a+b,0)/v.length).toFixed(1) : null;
  };
  const metricAvg = (key) => {
    const v = logs.map(x=>{ try{ return JSON.parse(x.metrics||'{}')[key]; }catch{return null;} }).filter(Number.isFinite);
    return v.length ? +(v.reduce((a,b)=>a+b,0)/v.length).toFixed(1) : null;
  };
  const totalProtein  = Math.round(meals.reduce((a,x)=>a+(x.protein||0),0));
  const totalCalories = Math.round(meals.reduce((a,x)=>a+(x.calories||0),0));
  const totalWorkMins = work.reduce((a,x)=>a+(x.minutes||0),0);
  const avgFocus      = avg(work.filter(x=>x.focus), 'focus');
  const energy        = metricAvg('energy');
  const sleep         = metricAvg('sleep');
  const recovery      = metricAvg('recovery');
  const focus         = metricAvg('focus');
  const topExercise   = workouts.length ? workouts.reduce((a,b)=>(b.weight||0)>(a.weight||0)?b:a, workouts[0]) : null;

  if (q.includes('weight') || q.includes('bmi') || q.includes('body')) {
    const wl = data.weight_history || [];
    if (!wl.length) return " No weight logged yet. Use the Weight tab to log daily.";
    const latest = wl[0];
    const bmi = (latest.weight_kg / (1.83 * 1.83)).toFixed(1);
    const trend = wl.length >= 2 ? (wl[0].weight_kg - wl[wl.length-1].weight_kg).toFixed(1) : null;
    return [
      ` Latest weight: ${latest.weight_kg} kg (BMI: ${bmi})`,
      latest.body_fat_pct ? `\n Body fat: ${latest.body_fat_pct}%` : "",
      trend !== null ? `\n ${Number(trend) < 0 ? " Lost" : " Gained"} ${Math.abs(trend)} kg over ${wl.length} logs` : "",
      `\n Your goal: lean physique. Target BMI ~2123 (goal weight: ~7077 kg at 183 cm).`
    ].filter(Boolean).join(" ");
  }

  if (q.includes('mood') || q.includes('feel') || q.includes('emotion') || q.includes('mental')) {
    const ml = data.mood_history || [];
    if (!ml.length) return " No mood logged yet. Use the Mood tab to track daily.";
    const avgMood = +(ml.reduce((a,x)=>a+x.score,0)/ml.length).toFixed(1);
    const latest = ml[0];
    return [
      ` Average mood: ${avgMood}/10 across ${ml.length} entries.`,
      `\n Latest: ${latest.score}/10 on ${latest.date}`,
      avgMood >= 7 ? "\n You're in a strong mental state. Keep the momentum!" : "\n Mood has been lower than ideal  check sleep quality and recovery.",
    ].join(" ");
  }

  if (q.includes('goal')) {
    const gl = data.goals_list || [];
    if (!gl.length) return " No goals set yet. Use the Goals tab to define your targets.";
    const achieved = gl.filter(g=>g.achieved).length;
    return [
      ` You have ${gl.length} goals  ${achieved} achieved.`,
      ...gl.slice(0,3).map(g => `\n ${g.name}: ${g.current_value}/${g.target_value} ${g.unit||""} (${Math.round((g.current_value/g.target_value)*100)}%)`)
    ].join(" ");
  }

  if (q.includes('energy')) return [
    energy ? ` Your average energy score is ${energy}/10 across ${logs.length} logged entries.` : " No energy data logged yet.",
    energy >= 7 ? "That's solid. Keep your morning routine consistent." : energy ? "Energy is lower than ideal. Check your sleep and nutrition." : "",
    sleep ? `\n Average sleep logged: ${sleep}/10. ${sleep < 7 ? "Better sleep will directly raise energy." : "Sleep looks good."}` : ""
  ].filter(Boolean).join(' ');

  if (q.includes('sleep')) return [
    sleep ? ` Average sleep score: ${sleep}/10 from ${logs.length} logs.` : " No sleep data logged yet.",
    sleep && sleep < 7 ? "Your sleep baseline was ~6 hours (10:30 PM4:30 AM). Aim for 7.5+ hours for better muscle recovery." : "Sleep looks sufficient."
  ].join(' ');

  if (q.includes('recovery')) return [
    recovery ? ` Average recovery score: ${recovery}/10.` : " No recovery scores logged yet.",
    "After your high-volume leg session, you reported only mild thigh tightness  a good recovery baseline.",
    "Keep logging soreness after workouts to track this pattern."
  ].join(' ');

  if (q.includes('protein') || q.includes('nutrition') || q.includes('eat') || q.includes('food')) return [
    ` Total protein logged: ${totalProtein}g across ${meals.length} meals.`,
    totalProtein < 120 ? `Your target is 120160 g/day. You're below that  add more paneer, curd, or milk+chana shakes.` : `You're in a good protein range.`,
    totalCalories ? `\nTotal calories logged: ${totalCalories} kcal.` : "",
    "\n Remember: banana is excluded from your diet."
  ].filter(Boolean).join(' ');

  if (q.includes('workout') || q.includes('exercise') || q.includes('lift') || q.includes('gym')) return [
    ` You have ${workouts.length} exercises logged.`,
    topExercise ? `\nHeaviest logged: ${topExercise.exercise} at ${topExercise.weight} kg.` : "",
    "\n Key baselines: Incline DB press 17.5 kg  8, Leg press 90 kg  60 reps, Flat DB press 15 kg  10  3.",
    "\nNext step: progressively overload  add 12 reps or 2.5 kg every 12 weeks."
  ].filter(Boolean).join(' ');

  if (q.includes('work') || q.includes('project') || q.includes('focus') || q.includes('career')) return [
    ` ${work.length} work sessions logged  ${Math.round(totalWorkMins/60)} total hours.`,
    avgFocus ? `\nAverage focus: ${avgFocus}/10.` : "",
    `\nProjects: AJAY OS, Sharma Overseas, content creation (20k+ reels), Digistore24 affiliate.`,
    `\nTop pattern: block a 2-hour deep work window daily for maximum output.`
  ].filter(Boolean).join(' ');

  if (q.includes('back') || q.includes('hold') || q.includes('problem') || q.includes('weak')) return [
    " Based on your logged data:",
    sleep && sleep < 7 ? `\n Sleep: ${sleep}/10 avg  sub-optimal sleep is the #1 limiter.` : "",
    energy && energy < 7 ? `\n Energy: ${energy}/10 avg  low energy reduces workout quality.` : "",
    totalProtein < 120 ? `\n Protein: ${totalProtein}g logged  likely below your 120160g target.` : "",
    `\n\n Single priority: Fix sleep first. Everything else improves downstream.`
  ].filter(Boolean).join(' ');

  if (q.includes('week') || q.includes('review') || q.includes('report') || q.includes('summary') || !q) {
    return localWeekly(data);
  }

  return [
    ` Here's a quick snapshot of your data:`,
    `\n Logs: ${logs.length} entries | Workouts: ${workouts.length} | Meals: ${meals.length} | Work: ${work.length} sessions`,
    energy ? `\n Avg energy: ${energy}/10` : "",
    sleep  ? `\n Avg sleep: ${sleep}/10` : "",
    totalProtein ? `\n Total protein: ${totalProtein}g` : "",
    `\n\nTip: Ask "how is my mood?", "what's my weight trend?", "am I hitting goals?"`
  ].filter(Boolean).join(' ');
}

function localWeekly(data) {
  const { logs, workouts, meals, work } = data;
  const metricAvg = (key) => {
    const v = logs.map(x=>{ try{ return JSON.parse(x.metrics||'{}')[key]; }catch{return null;} }).filter(Number.isFinite);
    return v.length ? +(v.reduce((a,b)=>a+b,0)/v.length).toFixed(1) : null;
  };
  const energy   = metricAvg('energy');
  const sleep    = metricAvg('sleep');
  const recovery = metricAvg('recovery');
  const focus    = metricAvg('focus');
  const totalProtein  = Math.round(meals.reduce((a,x)=>a+(x.protein||0),0));
  const totalWorkMins = work.reduce((a,x)=>a+(x.minutes||0),0);
  const muscles = [...new Set(workouts.map(x=>x.muscle).filter(Boolean))];
  const wl = data.weight_history || [];
  const ml = data.mood_history   || [];
  const avgMood = ml.length ? +(ml.reduce((a,x)=>a+x.score,0)/ml.length).toFixed(1) : null;

  return ` AJAY OS  LOCAL WEEKLY REPORT
${''.repeat(36)}

 BODY
 ${workouts.length} exercises logged | Muscles: ${muscles.join(', ') || 'none logged'}
 Recovery avg: ${recovery ? recovery+'/10' : 'not logged'}
${wl.length ? ` Latest weight: ${wl[0].weight_kg} kg | BMI: ${(wl[0].weight_kg/3.3489).toFixed(1)}` : ' Weight: not logged'}
 Shoulder pain: previously resolved 

 MOOD
 Avg mood: ${avgMood ? avgMood+'/10' : 'not logged'} across ${ml.length} entries

 NUTRITION
 Total protein logged: ${totalProtein}g (target 120160g/day)
 ${totalProtein < 120 ? ' Likely under protein target. Add more dairy/legumes.' : ' Protein intake looks adequate.'}
 Reminder: No banana 

 SLEEP & ENERGY
 Avg energy: ${energy ? energy+'/10' : 'not logged'} | Avg sleep: ${sleep ? sleep+'/10' : 'not logged'}
 Baseline: ~6 hours/night  aim for 7.5h for better recovery

 WORK
 ${work.length} sessions | ${Math.round(totalWorkMins/60)} total hours
 Focus avg: ${focus ? focus+'/10' : 'not logged'}
 Active projects: AJAY OS, content, affiliate

 STRONGEST PATTERN
${energy && energy < 7 ? ' Low energy correlates with shorter sleep nights.' : ' Consistent morning gym routine is your biggest strength.'}

 ONE PRIORITY FOR NEXT WEEK
${totalProtein < 120 ? ' Hit protein target: have post-workout shake (milk+chana+cashew+almond) every day.' : sleep && sleep < 7 ? ' Improve sleep: aim for 10 PM  5:30 AM (7.5h) for 7 days straight.' : ' Increase progressive overload: add 2.5 kg to your heaviest lifts this week.'}

[Local analysis  no API used]`;
}

//  BRAIN ROUTE 
app.post("/api/brain", auth, async (req, res) => {
  const data = {
    logs:           rows("logs", 90).map(x => ({ ...x, metrics: x.metrics })),
    workouts:       rows("workouts", 90),
    meals:          rows("meals", 90),
    work:           rows("work_sessions", 90),
    weight_history: db.prepare("SELECT * FROM weight_logs ORDER BY created_at DESC LIMIT 30").all(),
    mood_history:   db.prepare("SELECT * FROM mood_logs ORDER BY created_at DESC LIMIT 30").all(),
    goals_list:     db.prepare("SELECT * FROM goals ORDER BY created_at DESC").all()
  };
  const question = req.body.question || "";

  if (ai) {
    try {
      const answer = await ask(
        "You are AJAY OS. Analyze only supplied personal history including weight, mood, and goals. State evidence strength, avoid diagnosis, identify the strongest useful pattern and give one next action.",
        `DATA:${JSON.stringify(data)}\nQUESTION:${question || "Give my weekly review"}`
      );
      return res.json({ answer, source: "groq" });
    } catch (e) {
      console.error("Groq brain error  falling back to local brain:", e.message);
    }
  }

  const answer = localBrain(question, data);
  res.json({ answer, source: "local" });
});

//  EXPORT DATA 
app.get("/api/export", auth, (req, res) => {
  const data = {
    logs: db.prepare("SELECT * FROM logs").all(),
    workouts: db.prepare("SELECT * FROM workouts").all(),
    meals: db.prepare("SELECT * FROM meals").all(),
    work: db.prepare("SELECT * FROM work_sessions").all(),
    cardio: db.prepare("SELECT * FROM cardio").all(),
    sleep: db.prepare("SELECT * FROM sleep_logs").all(),
    water: db.prepare("SELECT * FROM water_intake").all(),
    habits: db.prepare("SELECT * FROM habits").all(),
    weight: db.prepare("SELECT * FROM weight_logs").all(),
    mood: db.prepare("SELECT * FROM mood_logs").all(),
    goals: db.prepare("SELECT * FROM goals").all()
  };
  res.setHeader("Content-disposition", "attachment; filename=ajayos-backup.json");
  res.setHeader("Content-type", "application/json");
  res.send(JSON.stringify(data, null, 2));
});

//  AI WORKOUT SUGGESTION 
app.get("/api/workout-suggestion", auth, async (req, res) => {
  const workouts = db.prepare("SELECT * FROM workouts ORDER BY created_at DESC LIMIT 50").all();
  
  if (ai) {
    try {
      const suggestion = await ask(
        "You are Ajay's personal trainer. Look at his recent workouts. Suggest ONE short, specific workout routine for today based on what muscles are rested. Be concise, no fluff, just the exercises and sets/reps.",
        JSON.stringify(workouts)
      );
      return res.json({ suggestion, source: "groq" });
    } catch (e) {
      console.error("Groq workout suggestion error:", e.message);
    }
  }
  
  res.json({ suggestion: "AI unavailable. Try pushing yourself with a full-body circuit today!", source: "local" });
});

//  WEEKLY REPORT 
app.get("/api/weekly", auth, async (req, res) => {
  const data = {
    logs:           rows("logs", 30),
    workouts:       rows("workouts", 30),
    meals:          rows("meals", 30),
    work:           rows("work_sessions", 30),
    weight_history: db.prepare("SELECT * FROM weight_logs ORDER BY created_at DESC LIMIT 14").all(),
    mood_history:   db.prepare("SELECT * FROM mood_logs ORDER BY created_at DESC LIMIT 14").all(),
    goals_list:     db.prepare("SELECT * FROM goals ORDER BY created_at DESC").all()
  };

  if (ai) {
    try {
      const report = await ask(
        "Create a concise weekly personal performance report for Ajay. Cover body/weight, mood, nutrition, sleep/energy, work, goals, strongest pattern, and exactly one priority for next week. Clearly say when evidence is insufficient.",
        JSON.stringify(data)
      );
      return res.json({ report, source: "groq" });
    } catch (e) {
      console.error("Groq weekly error  falling back to local:", e.message);
    }
  }

  res.json({ report: localWeekly(data), source: "local" });
});

//  DAILY WORKOUT PUSH REMINDER (7:30 AM) 
setInterval(() => {
  if (!VAPID_PUBLIC) return;
  const now = new Date();
  // Fire exactly at 7:30 AM
  if (now.getHours() === 7 && now.getMinutes() === 30) {
    const payload = JSON.stringify({ title: "AJAY OS", body: "Time for your morning workout! Let's get to the gym! 🏋️", icon: "/icon.svg" });
    const subs = db.prepare("SELECT subscription FROM push_subscriptions").all();
    subs.forEach(s => webpush.sendNotification(JSON.parse(s.subscription), payload).catch(()=>null));
  }
}, 60000);

app.listen(PORT, () => console.log(`AJAY OS v6: http://localhost:${PORT}`));