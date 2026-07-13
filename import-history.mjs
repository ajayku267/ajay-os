import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";

mkdirSync("data", { recursive: true });
const db = new DatabaseSync("data/ajay.db");

// Ensure tables exist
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
`);

const insertWorkout = db.prepare(
  "INSERT INTO workouts(created_at,exercise,muscle,sets,reps,weight,soreness) VALUES(?,?,?,?,?,?,?)"
);
const insertLog = db.prepare(
  "INSERT INTO logs(created_at,text,categories,metrics,summary,adjustment) VALUES(?,?,?,?,?,?)"
);
const insertMeal = db.prepare(
  "INSERT INTO meals(created_at,meal,protein,calories) VALUES(?,?,?,?)"
);
const insertWork = db.prepare(
  "INSERT INTO work_sessions(created_at,project,minutes,focus) VALUES(?,?,?,?)"
);

// ─── 1. CHEST + BICEPS — 2026-06-15 ──────────────────────────────────────────
const d1 = "2026-06-15T08:00:00";

const chestBicepsExercises = [
  { exercise: "Incline Dumbbell Press", muscle: "chest", sets: 4, reps: 8, weight: 15 },
  { exercise: "Flat Dumbbell Press",    muscle: "chest", sets: 3, reps: 10, weight: 15 },
  { exercise: "Decline Dumbbell Press", muscle: "chest", sets: 2, reps: 11, weight: 13.75 },
  { exercise: "Seated Chest Press",     muscle: "chest", sets: 3, reps: 10, weight: null },
  { exercise: "Cable Crossover",        muscle: "chest", sets: 2, reps: 12, weight: null },
  { exercise: "Seated Dumbbell Curl",   muscle: "biceps", sets: 2, reps: 12, weight: 10 },
  { exercise: "Hammer Curl",            muscle: "biceps", sets: 3, reps: 12, weight: 10 },
  { exercise: "Machine Curl",           muscle: "biceps", sets: 3, reps: 10, weight: null },
];
chestBicepsExercises.forEach(e =>
  insertWorkout.run(d1, e.exercise, e.muscle, e.sets, e.reps, e.weight, null)
);
insertLog.run(d1,
  "Chest + Biceps day. 1.2 km jogging cardio. Incline press, flat press, decline press, seated chest press, cable crossover, seated curls, hammer curls, machine curls.",
  JSON.stringify(["workout"]),
  JSON.stringify({ energy: 8 }),
  "Full chest + biceps session completed with 1.2 km jogging warmup.",
  "Track exact weights for each set next session."
);

// ─── 2. BACK + TRICEPS — 2026-06-16 ──────────────────────────────────────────
const d2 = "2026-06-16T08:00:00";

const backTricepsExercises = [
  { exercise: "Lat Pulldown",              muscle: "back",    sets: 3, reps: 10, weight: null },
  { exercise: "Seated Row",                muscle: "back",    sets: 3, reps: 10, weight: null },
  { exercise: "Reverse Pulldown",          muscle: "back",    sets: 3, reps: 10, weight: null },
  { exercise: "Rope Pushdown",             muscle: "triceps", sets: 3, reps: 12, weight: null },
  { exercise: "Reverse-Grip Pushdown",     muscle: "triceps", sets: 3, reps: 12, weight: null },
];
backTricepsExercises.forEach(e =>
  insertWorkout.run(d2, e.exercise, e.muscle, e.sets, e.reps, e.weight, null)
);
insertLog.run(d2,
  "Back + Triceps day. Lat pulldown, seated row, reverse pulldown, rope pushdown, reverse-grip pushdown.",
  JSON.stringify(["workout"]),
  JSON.stringify({ energy: 8 }),
  "Full back + triceps session completed.",
  "Add weight notes for all exercises."
);

// ─── 3. DETAILED CHEST + BICEPS (historical, no exact date) ──────────────────
const d3 = "2026-06-20T08:00:00";

const detailedChest = [
  { exercise: "Incline Dumbbell Press", muscle: "chest",  sets: 1, reps: 12, weight: 10  },
  { exercise: "Incline Dumbbell Press", muscle: "chest",  sets: 1, reps: 8,  weight: 12.5},
  { exercise: "Incline Dumbbell Press", muscle: "chest",  sets: 1, reps: 8,  weight: 15  },
  { exercise: "Incline Dumbbell Press", muscle: "chest",  sets: 1, reps: 8,  weight: 17.5},
  { exercise: "Flat Dumbbell Press",    muscle: "chest",  sets: 3, reps: 10, weight: 15  },
  { exercise: "Decline Dumbbell Press", muscle: "chest",  sets: 1, reps: 12, weight: 12.5},
  { exercise: "Decline Dumbbell Press", muscle: "chest",  sets: 1, reps: 10, weight: 15  },
  { exercise: "Sitting Cable Crossover",muscle: "chest",  sets: 2, reps: 12, weight: null},
  { exercise: "Seated Dumbbell Curl",   muscle: "biceps", sets: 2, reps: 12, weight: 10  },
  { exercise: "Standing Dumbbell Curl", muscle: "biceps", sets: 1, reps: 5,  weight: 15  },
  { exercise: "Standing Dumbbell Curl", muscle: "biceps", sets: 1, reps: 7,  weight: 12.5},
  { exercise: "Hammer Curl",            muscle: "biceps", sets: 3, reps: 12, weight: 10  },
  { exercise: "Concentration Curl",     muscle: "biceps", sets: 3, reps: 12, weight: 7.5 },
  { exercise: "Reverse Cable Curl",     muscle: "forearms",sets:2, reps: 12, weight: null},
  { exercise: "Reverse Forearm Barbell",muscle: "forearms",sets:2, reps: 12, weight: null},
];
detailedChest.forEach(e =>
  insertWorkout.run(d3, e.exercise, e.muscle, e.sets, e.reps, e.weight, null)
);
insertLog.run(d3,
  "Detailed chest + biceps session. Incline dumbbell press peaked at 17.5 kg each for 8 reps. Full bicep work including concentration curls and forearm work.",
  JSON.stringify(["workout"]),
  JSON.stringify({ energy: 9 }),
  "Strong session — incline press reached 17.5 kg each. Good bicep volume with forearm finisher.",
  "Push incline press toward 20 kg next session."
);

// ─── 4. SHOULDER + REAR DELT + TRAP (historical) ─────────────────────────────
const d4 = "2026-06-22T08:00:00";

const shoulderExercises = [
  { exercise: "Lateral Raises",        muscle: "shoulders", sets: 4, reps: 15,  weight: null },
  { exercise: "Rear Delt Fly Machine", muscle: "rear delts",sets: 1, reps: 15,  weight: 38   },
  { exercise: "Rear Delt Fly Machine", muscle: "rear delts",sets: 1, reps: 15,  weight: 46   },
  { exercise: "Rear Delt Fly Machine", muscle: "rear delts",sets: 1, reps: 12,  weight: 46   },
  { exercise: "Face Pull",             muscle: "rear delts",sets: 2, reps: 12,  weight: 30   },
  { exercise: "Face Pull",             muscle: "rear delts",sets: 1, reps: 12,  weight: 38   },
  { exercise: "Dumbbell Shrugs",       muscle: "traps",     sets: 1, reps: 12,  weight: 12.5 },
  { exercise: "Dumbbell Shrugs",       muscle: "traps",     sets: 2, reps: 12,  weight: 15   },
];
shoulderExercises.forEach(e =>
  insertWorkout.run(d4, e.exercise, e.muscle, e.sets, e.reps, e.weight, null)
);
insertLog.run(d4,
  "Shoulder, rear delt and trap session. Lateral raises, rear delt fly machine up to 46 kg, face pulls, dumbbell shrugs up to 15 kg each.",
  JSON.stringify(["workout"]),
  JSON.stringify({ energy: 8 }),
  "Solid shoulder session. Rear delt fly reached 46 kg. Traps hit with heavy shrugs.",
  "Add overhead press to shoulder days for front delt strength."
);

// ─── 5. HIGH-VOLUME LEG SESSION (recent, before 2026-07-12) ──────────────────
const d5 = "2026-07-10T08:00:00";

const legExercises = [
  { exercise: "Leg Press",        muscle: "quads/glutes", sets: 4, reps: 15, weight: 90,  soreness: 2 },
  { exercise: "Loaded Stair Steps",muscle: "legs",        sets: 2, reps: 10, weight: 20,  soreness: 2 },
  { exercise: "Countdown Squats", muscle: "quads",        sets: 1, reps: 120,weight: null, soreness: 2 },
];
legExercises.forEach(e =>
  insertWorkout.run(d5, e.exercise, e.muscle, e.sets, e.reps, e.weight, e.soreness)
);
insertLog.run(d5,
  "High volume leg day. Leg press 90 kg x60 total reps, loaded stair steps 20 kg each x20 steps, countdown squats 15 down to 1 (120 total reps). Mild thigh tightness next day — not severe.",
  JSON.stringify(["workout"]),
  JSON.stringify({ energy: 8, recovery: 7 }),
  "Massive leg volume session tolerated well. Only mild next-day thigh tightness — good recovery signal.",
  "Monitor soreness progression. Increase leg press load gradually."
);

// ─── 6. NUTRITION HISTORY ─────────────────────────────────────────────────────
const meals = [
  { date: "2026-06-15T09:00:00", meal: "Post-workout shake (milk + chana + cashew + almonds)", protein: 35, calories: 420 },
  { date: "2026-06-16T09:00:00", meal: "Post-workout shake (milk + chana + cashew + almonds)", protein: 35, calories: 420 },
  { date: "2026-06-17T08:00:00", meal: "Milk (2 litres)", protein: 64, calories: 1240 },
  { date: "2026-06-18T13:00:00", meal: "Paneer (raw/baked)", protein: 25, calories: 300 },
  { date: "2026-06-19T14:00:00", meal: "Curd and watermelon", protein: 8, calories: 180 },
  { date: "2026-06-20T13:00:00", meal: "Roti + boondi raita + mango shake", protein: 18, calories: 550 },
  { date: "2026-06-21T13:00:00", meal: "Roti + arbi ki sabji", protein: 10, calories: 380 },
  { date: "2026-06-22T14:00:00", meal: "Khichdi + daliya", protein: 14, calories: 420 },
];
meals.forEach(m => insertMeal.run(m.date, m.meal, m.protein, m.calories));

// ─── 7. WORK & GROWTH HISTORY ────────────────────────────────────────────────
const workSessions = [
  { date: "2026-06-15T20:00:00", project: "Faceless Instagram Content (20k+ reels)", minutes: 120, focus: 7 },
  { date: "2026-06-17T20:00:00", project: "Digistore24 Affiliate + Pinterest Monetization", minutes: 90, focus: 7 },
  { date: "2026-06-19T20:00:00", project: "Personal Budget Tracker App", minutes: 60, focus: 8 },
  { date: "2026-06-21T20:00:00", project: "Sharma Overseas Export-Import Website", minutes: 90, focus: 7 },
  { date: "2026-06-23T20:00:00", project: "Taxi/Rental Business Website", minutes: 75, focus: 7 },
  { date: "2026-06-25T20:00:00", project: "OTT Platform Concept", minutes: 60, focus: 6 },
  { date: "2026-07-01T20:00:00", project: "AJAY OS - Personal Performance OS", minutes: 180, focus: 9 },
  { date: "2026-07-10T20:00:00", project: "AJAY OS - Personal Performance OS", minutes: 120, focus: 9 },
];
workSessions.forEach(w => insertWork.run(w.date, w.project, w.minutes, w.focus));

// ─── 8. SLEEP/ROUTINE LOG ────────────────────────────────────────────────────
insertLog.run("2026-06-18T06:00:00",
  "Slept 10:30 PM to 4:30 AM. About 6 hours sleep. Surya Namaskar before gym. Morning gym session around 7:30-8:00 AM.",
  JSON.stringify(["sleep", "workout"]),
  JSON.stringify({ sleep: 6, energy: 7, recovery: 7 }),
  "6 hours sleep logged. Morning routine: Surya Namaskar + gym by 8 AM.",
  "Aim for 7-8 hours sleep for better recovery and muscle growth."
);

console.log("✅ AJAY OS history imported successfully!");
console.log("   → Workouts:", db.prepare("SELECT COUNT(*) as c FROM workouts").get().c);
console.log("   → Meals:   ", db.prepare("SELECT COUNT(*) as c FROM meals").get().c);
console.log("   → Work:    ", db.prepare("SELECT COUNT(*) as c FROM work_sessions").get().c);
console.log("   → Logs:    ", db.prepare("SELECT COUNT(*) as c FROM logs").get().c);
