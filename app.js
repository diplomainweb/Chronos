const WHATSAPP_NUMBER = "8801577011896";
const STORAGE_KEY = "chronos48_logs_v2";
const TEMPLATE_KEY = "chronos48_master_template_v2";
const COACH_NAME = "Fatihi Mehmed Khan";

let simulatedOffsetMins = 0;
let autoReportShownToday = false;
let currentDate = getLocalDateStr(new Date());
let lastActiveSlotIndex = -1;

// 1-Minute Rotating Crisp Wallpapers: Study, Discipline & Sword-and-Shield Battle
const MOTIVATION_THEMES = [
    {
        url: "https://images.unsplash.com/photo-1599719500956-d158a26ab3ee?auto=format&fit=crop&w=1920&q=85",
        quote: "Warrior's Creed: Raise your shield of discipline and conquer every obstacle."
    },
    {
        url: "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=1920&q=85",
        quote: "Deep Study: Sharpen your mind like a blade before stepping onto the battlefield."
    },
    {
        url: "https://images.unsplash.com/photo-1533106497176-45ae19e68ba2?auto=format&fit=crop&w=1920&q=85",
        quote: "Sword & Honor: Victory belongs to those who stand firm when others retreat."
    },
    {
        url: "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=1920&q=85",
        quote: "Iron Discipline: Consistency in small daily habits forged great conquerors."
    },
    {
        url: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1920&q=85",
        quote: "Fortress of Focus: Guard your time with steel resolve and relentless effort."
    },
    {
        url: "https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?auto=format&fit=crop&w=1920&q=85",
        quote: "Scholar & Strategist: Knowledge is your armor, discipline is your sword."
    }
];
let bgThemeIndex = 0;

function rotateMotivationalBackground() {
    const theme = MOTIVATION_THEMES[bgThemeIndex % MOTIVATION_THEMES.length];
    const bgEl = document.getElementById("dynamicBgLayer");
    const quoteEl = document.getElementById("motivationQuote");
    if (bgEl) bgEl.style.backgroundImage = `url('${theme.url}')`;
    if (quoteEl) quoteEl.textContent = `"${theme.quote}"`;
    bgThemeIndex++;
}

function getLocalDateStr(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function getFactoryDefaultTasks() {
    return {
        0: "Sleep Time", 1: "Sleep Time", 2: "Sleep Time", 3: "Sleep Time", 4: "Sleep Time", 5: "Sleep Time",
        6: "Tahajjud", 7: "Meditation",
        8: "Study - 01", 9: "Study - 02", 10: "Study - 03", 11: "Study - 04",
        12: "Programing", 13: "Programing", 14: "Eng", 15: "Eng",
        16: "Break", 17: "Study - 05",
        18: "Flexible / Self-Paced", 19: "Flexible / Self-Paced", 20: "Flexible / Self-Paced",
        21: "Flexible / Self-Paced", 22: "Flexible / Self-Paced", 23: "Flexible / Self-Paced",
        24: "Flexible / Self-Paced", 25: "Flexible / Self-Paced", 26: "Flexible / Self-Paced",
        27: "Study - 06", 28: "Study - 07",
        29: "Flexible / Self-Paced", 30: "Flexible / Self-Paced", 31: "Flexible / Self-Paced",
        32: "Study - 08", 33: "Study - 09", 34: "Study - 10", 35: "Study - 11",
        36: "Study", 37: "Study - 12", 38: "Study - 13", 39: "Break",
        40: "Study - 14", 41: "Study - 15", 42: "Programing", 43: "Somabesh + Programing",
        44: "Sleep Time", 45: "Sleep Time", 46: "Sleep Time", 47: "Sleep Time"
    };
}

function isSessionSleep(session) {
    return session.task.trim().toLowerCase() === "sleep time";
}

function getMasterTemplate() {
    const factory = getFactoryDefaultTasks();
    const savedCustom = JSON.parse(localStorage.getItem(TEMPLATE_KEY) || "{}");
    return { ...factory, ...savedCustom };
}

function updateMasterTemplateTask(slotIndex, newTaskName) {
    const savedCustom = JSON.parse(localStorage.getItem(TEMPLATE_KEY) || "{}");
    savedCustom[slotIndex] = newTaskName;
    localStorage.setItem(TEMPLATE_KEY, JSON.stringify(savedCustom));
}

function buildSessionsFromTemplate() {
    const template = getMasterTemplate();
    const slots = [];
    for (let i = 0; i < 48; i++) {
        const startMins = i * 30;
        const endMins = startMins + 30;
        const taskName = template[i] || "Flexible / Self-Paced";
        const isSleep = taskName.trim().toLowerCase() === "sleep time";
        slots.push({
            index: i,
            startMins,
            endMins,
            label: `${formatMins12h(startMins)} - ${formatMins12h(endMins)}`,
            task: taskName,
            isSleep,
            completed: false,
            manualOverride: false,
            focusScore: "",
            distractionReason: ""
        });
    }
    return slots;
}

function formatMins12h(totalMins) {
    const wrapped = totalMins % 1440;
    const h24 = Math.floor(wrapped / 60);
    const m = wrapped % 60;
    const ampm = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm}`;
}

function timeStrToMins(timeStr) {
    if (!timeStr) return -1;
    const [h, m] = timeStr.split(":").map(Number);
    return h * 60 + m;
}

function getAllLogs() {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
}

function normalizeSessions(sessions) {
    return sessions.map(s => ({
        ...s,
        focusScore: s.focusScore !== undefined ? s.focusScore : "",
        distractionReason: s.distractionReason !== undefined ? s.distractionReason : ""
    }));
}

function defaultAnalysisObj() {
    return {
        sleepSchedule: "10:00 PM – 03:00 AM",
        morningEnergy: "",
        peakFocus: "",
        fatigueTime: "",
        goodHabits: "",
        breakTrigger: "",
        specialNote: "",
        manualFields: {}
    };
}

function computeAutoLifestyleAnalysis(dayData) {
    const sessions = dayData.sessions || [];
    const morningActive = sessions.slice(6, 24).filter(s => !isSessionSleep(s));
    const morningDone = morningActive.filter(s => s.completed).length;
    const morningCompletionRatio = morningActive.length ? (morningDone / morningActive.length) : 0;

    const morningFocusVals = sessions
        .slice(6, 24)
        .map(s => Number(s.focusScore))
        .filter(n => !Number.isNaN(n) && n >= 1 && n <= 10);

    let autoMorningEnergy = 5;
    if (morningFocusVals.length > 0) {
        const avgMF = morningFocusVals.reduce((a, b) => a + b, 0) / morningFocusVals.length;
        autoMorningEnergy = Math.min(10, Math.max(1, Math.round(avgMF * 0.7 + morningCompletionRatio * 10 * 0.3)));
    } else if (morningDone > 0) {
        autoMorningEnergy = Math.min(10, Math.max(1, Math.round(morningCompletionRatio * 10)));
    }

    const calcPeriodMetrics = (slice, name) => {
        const active = slice.filter(s => !isSessionSleep(s));
        const done = active.filter(s => s.completed).length;
        const ratio = active.length ? done / active.length : 0;
        const fScores = slice.map(s => Number(s.focusScore)).filter(n => !Number.isNaN(n) && n >= 1 && n <= 10);
        const avgF = fScores.length ? (fScores.reduce((a, b) => a + b, 0) / fScores.length) : (ratio * 8);
        const distractions = slice.filter(s => (s.distractionReason || "").trim().length > 0).length;
        return { name, score: avgF * 0.65 + ratio * 10 * 0.35, distractions };
    };

    const pMorning = calcPeriodMetrics(sessions.slice(6, 24), "Morning (03:00 AM – 12:00 PM)");
    const pAfternoon = calcPeriodMetrics(sessions.slice(24, 36), "Afternoon (12:00 PM – 06:00 PM)");
    const pNight = calcPeriodMetrics(sessions.slice(36, 48), "Night (06:00 PM – 12:00 AM)");

    const periods = [pMorning, pAfternoon, pNight];
    const bestPeriod = [...periods].sort((a, b) => b.score - a.score)[0];
    const worstPeriod = [...periods].sort((a, b) => a.score - b.score)[0];

    const autoPeakFocus = bestPeriod.score > 0 ? `${bestPeriod.name}` : "Morning (03:00 AM – 09:00 AM)";
    const autoFatigueTime = worstPeriod.distractions > 0 || worstPeriod.score < 5
        ? `${worstPeriod.name}`
        : "Afternoon (01:30 PM – 03:00 PM)";

    const completedTasks = sessions
        .filter(s => !isSessionSleep(s) && s.completed)
        .map(s => s.task.toLowerCase());

    const habits = [];
    if (completedTasks.some(t => t.includes("tahajjud"))) habits.push("Tahajjud");
    if (completedTasks.some(t => t.includes("meditation"))) habits.push("Meditation");
    if (completedTasks.some(t => t.includes("study"))) habits.push("Study");
    if (completedTasks.some(t => t.includes("eng"))) habits.push("Eng Practice");
    if (completedTasks.some(t => t.includes("program") || t.includes("pro"))) habits.push("Programing");
    const autoGoodHabits = habits.length ? habits.join(", ") : "Tracking active";

    const reasons = sessions
        .map(s => (s.distractionReason || "").trim())
        .filter(Boolean);
    const uniqueReasons = [...new Set(reasons)];
    const autoBreakTrigger = uniqueReasons.length ? uniqueReasons.slice(0, 3).join(" | ") : "None logged yet";

    return {
        morningEnergy: autoMorningEnergy,
        peakFocus: autoPeakFocus,
        fatigueTime: autoFatigueTime,
        goodHabits: autoGoodHabits,
        breakTrigger: autoBreakTrigger
    };
}

function applyAutoAnalysis(dayData, forceOverwrite = false) {
    if (!dayData.analysis) dayData.analysis = defaultAnalysisObj();
    if (!dayData.analysis.manualFields) dayData.analysis.manualFields = {};

    const computed = computeAutoLifestyleAnalysis(dayData);
    const fields = ["morningEnergy", "peakFocus", "fatigueTime", "goodHabits", "breakTrigger"];

    fields.forEach(key => {
        if (forceOverwrite) {
            dayData.analysis.manualFields[key] = false;
            dayData.analysis[key] = computed[key];
        } else if (!dayData.analysis.manualFields[key]) {
            dayData.analysis[key] = computed[key];
        }
    });
}

function getDayData(dateStr) {
    const logs = getAllLogs();
    if (!logs[dateStr]) {
        const fresh = {
            date: dateStr,
            sessions: buildSessionsFromTemplate(),
            prayers: { Fajr: "05:45", Dhuhr: "13:15", Asr: "16:15", Maghrib: "18:00", Isha: "19:30" },
            meals: { Breakfast: "08:00", Lunch: "13:15", Dinner: "19:45" },
            screenTime: 0,
            freeSlot: -1,
            analysis: defaultAnalysisObj()
        };
        applyAutoAnalysis(fresh, true);
        logs[dateStr] = fresh;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
    } else {
        logs[dateStr].sessions = normalizeSessions(logs[dateStr].sessions || buildSessionsFromTemplate());
        if (!logs[dateStr].analysis) logs[dateStr].analysis = defaultAnalysisObj();
        if (!logs[dateStr].analysis.manualFields) logs[dateStr].analysis.manualFields = {};
        applyAutoAnalysis(logs[dateStr], false);
    }
    return logs[dateStr];
}

async function saveDayData(dayData) {
    const logs = getAllLogs();
    logs[dayData.date] = dayData;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));

    const activeSessions = dayData.sessions.filter(s => !isSessionSleep(s));
    const completedCount = activeSessions.filter(s => s.completed).length;
    const missedCount = activeSessions.length - completedCount;

    const payload = {
        ...dayData,
        completedCount,
        missedCount
    };

    const syncBadge = document.getElementById("syncStatus");
    try {
        const res = await fetch("api.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (res.ok) {
            syncBadge.innerHTML = `<i class="fa-solid fa-database"></i> MySQL Synced`;
            syncBadge.style.color = "var(--success)";
        }
    } catch (e) {
        syncBadge.innerHTML = `<i class="fa-solid fa-hard-drive"></i> Local Saved`;
        syncBadge.style.color = "var(--warning)";
    }
}

async function syncFromMySQL() {
    try {
        const res = await fetch("api.php");
        if (!res.ok) return;
        const rows = await res.json();
        const logs = getAllLogs();
        rows.forEach(row => {
            const parsedSessions = normalizeSessions(JSON.parse(row.sessions_json));
            const existing = logs[row.log_date];
            const merged = {
                date: row.log_date,
                sessions: parsedSessions,
                prayers: JSON.parse(row.prayers_json),
                meals: JSON.parse(row.meals_json),
                screenTime: Number(row.screen_time_mins),
                freeSlot: Number(row.free_slot_index),
                analysis: (existing && existing.analysis) ? existing.analysis : defaultAnalysisObj()
            };
            applyAutoAnalysis(merged, false);
            logs[row.log_date] = merged;
        });
        localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
        renderAll();
    } catch (e) {
        console.warn("Running in local-first mode until api.php is reachable.");
    }
}

function getEffectiveNow() {
    const now = new Date();
    return new Date(now.getTime() + simulatedOffsetMins * 60000);
}

function getCurrentActiveSlotIndex(dayData) {
    const now = getEffectiveNow();
    const todayStr = getLocalDateStr(now);
    if (dayData.date !== todayStr) return -1;
    const currentMins = now.getHours() * 60 + now.getMinutes();
    return Math.floor(currentMins / 30);
}

function evaluateAutoCompletion(dayData) {
    const now = getEffectiveNow();
    const todayStr = getLocalDateStr(now);
    const currentMins = now.getHours() * 60 + now.getMinutes();

    let changed = false;
    dayData.sessions.forEach(s => {
        if (isSessionSleep(s)) return;
        const isPast = (dayData.date < todayStr) || (dayData.date === todayStr && currentMins >= s.endMins);
        if (isPast && !s.manualOverride && !s.completed) {
            s.completed = true;
            changed = true;
        }
    });

    if (changed) {
        applyAutoAnalysis(dayData, false);
        saveDayData(dayData);
    }

    if (dayData.date === todayStr && now.getHours() === 21 && now.getMinutes() === 45 && !autoReportShownToday) {
        autoReportShownToday = true;
        openReportModal("daily");
    }
}

function getBreaksForSession(session, dayData) {
    const badges = [];
    const checkBreak = (name, timeStr, icon) => {
        const start = timeStrToMins(timeStr);
        if (start < 0) return;
        const end = start + 15;
        if (start < session.endMins && end > session.startMins) {
            badges.push(`${icon} ${name} (15m Break)`);
        }
    };
    Object.entries(dayData.prayers).forEach(([k, v]) => checkBreak(k, v, "🕌"));
    Object.entries(dayData.meals).forEach(([k, v]) => checkBreak(k, v, "🍽️"));
    return badges;
}

function calculateAvgFocus(sessions) {
    const rated = sessions
        .map(s => Number(s.focusScore))
        .filter(n => !Number.isNaN(n) && n >= 1 && n <= 10);
    if (!rated.length) return { avg: 0, count: 0, total: 0 };
    const total = rated.reduce((acc, v) => acc + v, 0);
    return {
        avg: (total / rated.length).toFixed(1),
        count: rated.length,
        total
    };
}

function createSessionCard(s, dayData, activeSlotIdx) {
    const sleeping = isSessionSleep(s);
    const isFree = Number(dayData.freeSlot) === s.index;
    const isActiveNow = (s.index === activeSlotIdx);

    const card = document.createElement("div");
    card.className = `session-card ${sleeping ? "sleep" : (s.completed ? "completed" : "incomplete")} ${isFree ? "free-slot" : ""} ${isActiveNow ? "active-now" : ""}`;

    const breaks = getBreaksForSession(s, dayData);
    const breakHtml = breaks.map(b => `<span class="break-badge">${b}</span>`).join("");

    let pillHtml = "";
    if (isActiveNow) {
        pillHtml = `<span class="status-pill active-pill"><i class="fa-solid fa-circle-dot"></i> Active</span>`;
    } else if (sleeping) {
        pillHtml = `<span class="status-pill sleep-pill">😴 Sleep</span>`;
    } else if (s.completed) {
        pillHtml = `<span class="status-pill done">✓ Done</span>`;
    } else {
        pillHtml = `<span class="status-pill pending">Pending</span>`;
    }

    const safeFocus = (s.focusScore !== "" && s.focusScore !== undefined) ? s.focusScore : "";
    const safeReason = (s.distractionReason || "").replace(/"/g, "&quot;");

    card.innerHTML = `
        <div class="session-top">
            <span>#${s.index + 1} • ${s.label}</span>
            ${pillHtml}
        </div>
        <div class="session-task-row">
            ${sleeping ? "" : `<input type="checkbox" ${s.completed ? "checked" : ""} data-idx="${s.index}">`}
            <input type="text" class="task-input" value="${isFree ? "Free / Personal Choice" : s.task}" placeholder="Type task if awake..." data-idx="${s.index}">
        </div>
        <div class="session-focus-row">
            <div class="focus-score-box" title="Focus Score (1 to 10)">
                <i class="fa-solid fa-bullseye"></i>
                <input type="number" min="1" max="10" class="focus-score-input" value="${safeFocus}" placeholder="1-10" data-idx="${s.index}" data-field="focus">
            </div>
            <input type="text" class="distraction-input" value="${safeReason}" placeholder="Distraction reason (if focus dropped)..." data-idx="${s.index}" data-field="distraction">
        </div>
        ${breakHtml ? `<div class="break-badges">${breakHtml}</div>` : ""}
    `;
    return card;
}

function renderAnalysisInputs(dayData) {
    const an = dayData.analysis || defaultAnalysisObj();
    document.getElementById("sleepScheduleInput").value = an.sleepSchedule || "";
    document.getElementById("morningEnergyInput").value = an.morningEnergy !== undefined ? an.morningEnergy : "";
    document.getElementById("peakFocusInput").value = an.peakFocus || "";
    document.getElementById("fatigueTimeInput").value = an.fatigueTime || "";
    document.getElementById("goodHabitsInput").value = an.goodHabits || "";
    document.getElementById("breakTriggerInput").value = an.breakTrigger || "";
    document.getElementById("specialNoteInput").value = an.specialNote || "";
}

function renderAll() {
    const dayData = getDayData(currentDate);
    evaluateAutoCompletion(dayData);
    const activeSlotIdx = getCurrentActiveSlotIndex(dayData);
    lastActiveSlotIndex = activeSlotIdx;

    document.getElementById("datePicker").value = currentDate;
    document.getElementById("screenTimeInput").value = dayData.screenTime || 0;

    renderAnalysisInputs(dayData);

    document.querySelectorAll(".prayer-time").forEach(inp => {
        inp.value = dayData.prayers[inp.dataset.name] || "";
    });
    document.querySelectorAll(".meal-time").forEach(inp => {
        inp.value = dayData.meals[inp.dataset.name] || "";
    });

    const freeSelect = document.getElementById("freeSlotSelect");
    freeSelect.innerHTML = `<option value="-1">-- Select One 30m Free Session --</option>`;
    dayData.sessions.filter(s => !isSessionSleep(s)).forEach(s => {
        const opt = document.createElement("option");
        opt.value = s.index;
        opt.textContent = `#${s.index + 1} ${s.label} (${s.task})`;
        if (Number(dayData.freeSlot) === s.index) opt.selected = true;
        freeSelect.appendChild(opt);
    });

    const morningGrid = document.getElementById("morningGrid");
    const afternoonGrid = document.getElementById("afternoonGrid");
    const nightGrid = document.getElementById("nightGrid");

    morningGrid.innerHTML = "";
    afternoonGrid.innerHTML = "";
    nightGrid.innerHTML = "";

    dayData.sessions.forEach(s => {
        const card = createSessionCard(s, dayData, activeSlotIdx);
        if (s.index < 24) morningGrid.appendChild(card);
        else if (s.index < 36) afternoonGrid.appendChild(card);
        else nightGrid.appendChild(card);
    });

    const updatePartBadge = (slice, elemId) => {
        const activeSlice = slice.filter(s => !isSessionSleep(s));
        const doneSlice = activeSlice.filter(s => s.completed).length;
        document.getElementById(elemId).textContent = `${doneSlice}/${activeSlice.length} Done`;
    };
    updatePartBadge(dayData.sessions.slice(0, 24), "morningProgress");
    updatePartBadge(dayData.sessions.slice(24, 36), "afternoonProgress");
    updatePartBadge(dayData.sessions.slice(36, 48), "nightProgress");

    const active = dayData.sessions.filter(s => !isSessionSleep(s));
    const done = active.filter(s => s.completed).length;
    const missed = active.length - done;
    const pct = active.length ? Math.round((done / active.length) * 100) : 0;
    const focusInfo = calculateAvgFocus(dayData.sessions);

    document.getElementById("statCompleted").textContent = `${done} / ${active.length}`;
    document.getElementById("statMissed").textContent = missed;
    document.getElementById("statScore").textContent = `${pct}%`;
    document.getElementById("statFocus").textContent = focusInfo.count ? `${focusInfo.avg} / 10` : `0 / 10`;
    document.getElementById("scoreProgressBar").style.width = `${pct}%`;

    renderArchive();
}

function renderArchive() {
    const logs = getAllLogs();
    const list = document.getElementById("archiveList");
    const dates = Object.keys(logs).sort().reverse();
    list.innerHTML = dates.map(d => {
        const item = logs[d];
        const active = item.sessions.filter(s => !isSessionSleep(s));
        const done = active.filter(s => s.completed).length;
        const pct = active.length ? Math.round((done / active.length) * 100) : 0;
        const focusInfo = calculateAvgFocus(item.sessions || []);
        const notePreview = (item.analysis && item.analysis.specialNote) ? ` • Note: ${item.analysis.specialNote}` : "";
        return `
            <div class="archive-item">
                <div>
                    <strong>${d}</strong> — Completed: ${done}/${active.length} (${pct}%) | Focus: ${focusInfo.avg}/10 | Screen: ${item.screenTime || 0}m${notePreview}
                </div>
                <button class="btn btn-sm btn-outline" onclick="loadDate('${d}')">Open Day</button>
            </div>
        `;
    }).join("");
}

window.loadDate = (dateStr) => {
    currentDate = dateStr;
    document.querySelector('[data-tab="trackerTab"]').click();
    renderAll();
};

window.openReportModal = (period = "daily") => {
    const logs = getAllLogs();
    const allDates = Object.keys(logs).sort().reverse();
    let targetDates = [currentDate];
    if (period === "weekly") targetDates = allDates.slice(0, 7);
    if (period === "monthly") targetDates = allDates.slice(0, 30);

    const breakdown = { Study: 0, Eng: 0, Programing: 0, Free: 0, Sleep: 0, Other: 0, Missed: 0 };
    let totalScreen = 0, totalCompleted = 0, totalActive = 0;
    let focusSum = 0, focusCount = 0;
    const distractionItems = [];

    targetDates.forEach(d => {
        const day = getDayData(d);
        totalScreen += Number(day.screenTime || 0);
        day.sessions.forEach(s => {
            const fVal = Number(s.focusScore);
            if (!Number.isNaN(fVal) && fVal >= 1 && fVal <= 10) {
                focusSum += fVal;
                focusCount++;
            }
            const reason = (s.distractionReason || "").trim();
            if (reason) {
                const fText = (!Number.isNaN(fVal) && fVal >= 1 && fVal <= 10) ? ` [Focus ${fVal}/10]` : "";
                const datePrefix = targetDates.length > 1 ? ` (${d})` : "";
                distractionItems.push(`#${s.index + 1} ${s.label} (${s.task})${fText}${datePrefix}: ${reason}`);
            }

            if (isSessionSleep(s)) { breakdown.Sleep += 0.5; return; }
            totalActive++;
            if (!s.completed) {
                breakdown.Missed += 0.5;
                return;
            }
            totalCompleted++;
            const t = s.task.toLowerCase();
            if (Number(day.freeSlot) === s.index || t.includes("free")) breakdown.Free += 0.5;
            else if (t.includes("study")) breakdown.Study += 0.5;
            else if (t.includes("eng")) breakdown.Eng += 0.5;
            else if (t.includes("program") || t.includes("pro")) breakdown.Programing += 0.5;
            else breakdown.Other += 0.5;
        });
    });

    const currentDay = getDayData(currentDate);
    const an = currentDay.analysis || defaultAnalysisObj();
    const rate = totalActive ? Math.round((totalCompleted / totalActive) * 100) : 0;
    const avgScreen = Math.round(totalScreen / targetDates.length);
    const avgFocus = focusCount ? (focusSum / focusCount).toFixed(1) : "0.0";

    // Build full 48-session lines for selected date (and multi-day if weekly/monthly)
    const all48Lines = [];
    targetDates.forEach(d => {
        const day = getDayData(d);
        if (targetDates.length > 1) {
            all48Lines.push(`--- Date: ${d} ---`);
        }
        day.sessions.forEach(s => {
            const sleeping = isSessionSleep(s);
            const isFree = Number(day.freeSlot) === s.index;
            const taskTitle = isFree ? "Free / Personal Choice" : s.task;
            const statusText = sleeping ? "Sleep" : (s.completed ? "Done" : "Pending");
            const fVal = Number(s.focusScore);
            const focusPart = (!Number.isNaN(fVal) && fVal >= 1 && fVal <= 10) ? ` | Focus: ${fVal}/10` : "";
            const reasonText = (s.distractionReason || "").trim();
            const reasonPart = reasonText ? ` | Distraction: ${reasonText}` : "";
            all48Lines.push(`#${s.index + 1} [${s.label}] ${taskTitle} -> ${statusText}${focusPart}${reasonPart}`);
        });
    });

    let weakAreas = [];
    if (rate < 80) weakAreas.push(`Completion rate is ${rate}% (${breakdown.Missed}h missed). Guard your Study & Programing blocks.`);
    if (focusCount > 0 && Number(avgFocus) < 7) weakAreas.push(`Average session focus is ${avgFocus}/10—remove distractions during 30m blocks.`);
    if (breakdown.Study < 5 * targetDates.length) weakAreas.push("Study hours fell below target.");
    if (avgScreen > 120) weakAreas.push(`Screen time is ${avgScreen} mins/day—cut distractions.`);
    if (weakAreas.length === 0) weakAreas.push("Strong execution and focus across Study, Eng, and Programing blocks!");

    const coachAdvice = `${weakAreas.join(" ")} Conquer the early morning block first tomorrow—true victory is built in daily discipline.`;
    const specialNoteText = (an.specialNote || "").trim();

    const distractionsHtml = distractionItems.length
        ? `<ul style="margin-top:0.35rem; padding-left:1.15rem;">${distractionItems.map(item => `<li>${item}</li>`).join("")}</ul>`
        : `<p style="margin-top:0.3rem; color:var(--muted);">No session distraction reasons logged.</p>`;

    const all48Html = `
        <div class="analysis-summary-box" style="max-height:240px; overflow-y:auto;">
            <strong><i class="fa-solid fa-list-ol"></i> Full 48 Sessions Report (${all48Lines.filter(l => !l.startsWith("---")).length} slots):</strong>
            <div style="margin-top:0.4rem; font-size:0.8rem; line-height:1.55;">
                ${all48Lines.map(line => `<div>${line}</div>`).join("")}
            </div>
        </div>
    `;

    document.getElementById("reportModalTitle").textContent = `${period.toUpperCase()} Report — 9:45 PM (${targetDates.length} Day${targetDates.length > 1 ? "s" : ""})`;
    document.getElementById("reportBody").innerHTML = `
        <div class="breakdown-grid">
            <div class="breakdown-box"><strong>Completion</strong><div>${rate}% (${totalCompleted}/${totalActive})</div></div>
            <div class="breakdown-box"><strong>Avg Focus</strong><div>${avgFocus} / 10 (${focusCount} slots)</div></div>
            <div class="breakdown-box"><strong>Study</strong><div>${breakdown.Study} hrs</div></div>
            <div class="breakdown-box"><strong>Eng</strong><div>${breakdown.Eng} hrs</div></div>
            <div class="breakdown-box"><strong>Programing</strong><div>${breakdown.Programing} hrs</div></div>
            <div class="breakdown-box"><strong>Free Time</strong><div>${breakdown.Free} hrs</div></div>
            <div class="breakdown-box"><strong>Actual Sleep</strong><div>${breakdown.Sleep} hrs</div></div>
            <div class="breakdown-box"><strong>Screen Time</strong><div>${totalScreen} mins</div></div>
            <div class="breakdown-box text-danger"><strong>Missed</strong><div>${breakdown.Missed} hrs</div></div>
        </div>

        ${all48Html}

        <div class="distraction-summary-box">
            <strong><i class="fa-solid fa-triangle-exclamation"></i> Distraction Reasons (30m Sessions):</strong>
            ${distractionsHtml}
        </div>

        <div class="analysis-summary-box">
            <strong><i class="fa-solid fa-clipboard-list"></i> Daily Lifestyle Analysis (${currentDate}):</strong><br>
            • Sleep Cycle: ${an.sleepSchedule || "Not set"} | Morning Energy: ${an.morningEnergy !== "" ? an.morningEnergy + "/10" : "Not set"}<br>
            • Peak Focus: ${an.peakFocus || "Not set"} | Fatigue Time: ${an.fatigueTime || "Not set"}<br>
            • Good Habits: ${an.goodHabits || "Not set"} | Break Trigger: ${an.breakTrigger || "Not set"}
        </div>

        <div class="special-note-display">
            <strong><i class="fa-solid fa-star"></i> Special Note:</strong>
            <p style="margin-top:0.3rem;">${specialNoteText ? specialNoteText : "No special note added today."}</p>
        </div>

        <div class="coach-box">
            <h3><i class="fa-solid fa-user-tie"></i> Coach ${COACH_NAME}</h3>
            <p>${coachAdvice}</p>
        </div>
    `;

    let waText = `*Chronos48 ${period.toUpperCase()} Report (9:45 PM — ${currentDate})*\n` +
        `• Score: ${rate}% (${totalCompleted}/${totalActive} sessions)\n` +
        `• Avg Focus: ${avgFocus}/10 (${focusCount} rated slots)\n` +
        `• Study: ${breakdown.Study}h | Eng: ${breakdown.Eng}h | Programing: ${breakdown.Programing}h\n` +
        `• Free: ${breakdown.Free}h | Actual Sleep: ${breakdown.Sleep}h | Missed: ${breakdown.Missed}h\n` +
        `• Screen Time: ${totalScreen} mins\n\n` +
        `*All 48 Sessions:*\n` +
        all48Lines.join("\n") + `\n`;

    if (distractionItems.length) {
        waText += `\n*Distraction Reasons:*\n` + distractionItems.map(dItem => `• ${dItem}`).join("\n") + `\n`;
    }

    waText += `\n*Lifestyle Analysis:*\n` +
        `• Sleep Schedule: ${an.sleepSchedule || "-"}\n` +
        `• Morning Energy: ${an.morningEnergy !== "" ? an.morningEnergy + "/10" : "-"}\n` +
        `• Peak Focus: ${an.peakFocus || "-"} | Fatigue: ${an.fatigueTime || "-"}\n` +
        `• Good Habits: ${an.goodHabits || "-"}\n` +
        `• Break Trigger: ${an.breakTrigger || "-"}\n`;

    if (specialNoteText) {
        waText += `\n*Special Note:* ${specialNoteText}\n`;
    }

    waText += `\n*Coach ${COACH_NAME}:* ${coachAdvice}`;

    document.getElementById("whatsappSendBtn").href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`;
    document.getElementById("copyReportBtn").onclick = () => navigator.clipboard.writeText(waText);
    document.getElementById("reportModal").classList.add("open");
};

// Event Listeners
document.addEventListener("DOMContentLoaded", () => {
    rotateMotivationalBackground();
    setInterval(rotateMotivationalBackground, 60000);

    syncFromMySQL();
    renderAll();

    setInterval(() => {
        const now = getEffectiveNow();
        document.getElementById("liveClock").textContent = now.toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: true
        });
        const dayData = getDayData(currentDate);
        evaluateAutoCompletion(dayData);
        const currentActiveIdx = getCurrentActiveSlotIndex(dayData);
        if (currentActiveIdx !== lastActiveSlotIndex) {
            renderAll();
        }
    }, 1000);

    document.getElementById("datePicker").addEventListener("change", (e) => {
        currentDate = e.target.value;
        renderAll();
    });

    document.getElementById("simulateBtn").addEventListener("click", () => {
        simulatedOffsetMins += 30;
        renderAll();
    });

    document.getElementById("previewReportBtn").addEventListener("click", () => openReportModal("daily"));
    document.getElementById("closeModalBtn").addEventListener("click", () => document.getElementById("reportModal").classList.remove("open"));

    document.getElementById("autoCalcAnalysisBtn").addEventListener("click", () => {
        const dayData = getDayData(currentDate);
        applyAutoAnalysis(dayData, true);
        renderAnalysisInputs(dayData);
        saveDayData(dayData);
    });

    const analysisMap = {
        sleepScheduleInput: "sleepSchedule",
        morningEnergyInput: "morningEnergy",
        peakFocusInput: "peakFocus",
        fatigueTimeInput: "fatigueTime",
        goodHabitsInput: "goodHabits",
        breakTriggerInput: "breakTrigger",
        specialNoteInput: "specialNote"
    };

    const autoOverridableKeys = new Set(["morningEnergy", "peakFocus", "fatigueTime", "goodHabits", "breakTrigger"]);

    Object.entries(analysisMap).forEach(([elemId, key]) => {
        const el = document.getElementById(elemId);
        el.addEventListener("input", () => {
            const dayData = getDayData(currentDate);
            if (!dayData.analysis) dayData.analysis = defaultAnalysisObj();
            if (!dayData.analysis.manualFields) dayData.analysis.manualFields = {};
            dayData.analysis[key] = el.value;
            if (autoOverridableKeys.has(key)) {
                dayData.analysis.manualFields[key] = el.value.trim() !== "";
                if (el.value.trim() === "") {
                    applyAutoAnalysis(dayData, false);
                }
            }
            saveDayData(dayData);
        });
    });

    document.getElementById("trackerTab").addEventListener("input", (e) => {
        const idxAttr = e.target.dataset.idx;
        const field = e.target.dataset.field;
        if (idxAttr === undefined || !field) return;

        const dayData = getDayData(currentDate);
        const idx = Number(idxAttr);
        const session = dayData.sessions[idx];
        if (!session) return;

        if (field === "focus") {
            let val = e.target.value;
            if (val !== "") {
                let num = Number(val);
                if (num < 1) num = 1;
                if (num > 10) num = 10;
                session.focusScore = num;
            } else {
                session.focusScore = "";
            }
            const focusInfo = calculateAvgFocus(dayData.sessions);
            document.getElementById("statFocus").textContent = focusInfo.count ? `${focusInfo.avg} / 10` : `0 / 10`;
        } else if (field === "distraction") {
            session.distractionReason = e.target.value;
        }

        applyAutoAnalysis(dayData, false);
        renderAnalysisInputs(dayData);
        saveDayData(dayData);
    });

    document.getElementById("trackerTab").addEventListener("change", (e) => {
        if (e.target.dataset.field === "focus" && e.target.value !== "") {
            let num = Math.min(10, Math.max(1, Number(e.target.value)));
            e.target.value = num;
            const dayData = getDayData(currentDate);
            dayData.sessions[Number(e.target.dataset.idx)].focusScore = num;
            applyAutoAnalysis(dayData, false);
            saveDayData(dayData);
            renderAll();
            return;
        }

        if (!e.target.dataset.idx || e.target.dataset.field) return;
        const dayData = getDayData(currentDate);
        const idx = Number(e.target.dataset.idx);
        const session = dayData.sessions[idx];

        if (e.target.type === "checkbox") {
            session.completed = e.target.checked;
            session.manualOverride = true;
        } else if (e.target.classList.contains("task-input")) {
            const newTask = e.target.value.trim() || "Sleep Time";
            const wasSleep = isSessionSleep(session);
            session.task = newTask;
            const nowSleep = isSessionSleep(session);
            session.isSleep = nowSleep;

            if (wasSleep && !nowSleep) {
                session.completed = true;
                session.manualOverride = true;
            } else if (!wasSleep && nowSleep) {
                session.completed = false;
                session.manualOverride = false;
            }

            if (!(idx >= 44 || idx < 6)) {
                updateMasterTemplateTask(idx, newTask);
            }
        }
        applyAutoAnalysis(dayData, false);
        saveDayData(dayData);
        renderAll();
    });

    document.querySelectorAll(".prayer-time").forEach(inp => {
        inp.addEventListener("change", () => {
            const dayData = getDayData(currentDate);
            dayData.prayers[inp.dataset.name] = inp.value;
            saveDayData(dayData);
            renderAll();
        });
    });

    document.querySelectorAll(".meal-time").forEach(inp => {
        inp.addEventListener("change", () => {
            const dayData = getDayData(currentDate);
            dayData.meals[inp.dataset.name] = inp.value;
            saveDayData(dayData);
            renderAll();
        });
    });

    document.getElementById("freeSlotSelect").addEventListener("change", (e) => {
        const dayData = getDayData(currentDate);
        dayData.freeSlot = Number(e.target.value);
        saveDayData(dayData);
        renderAll();
    });

    document.getElementById("screenTimeInput").addEventListener("input", (e) => {
        const dayData = getDayData(currentDate);
        dayData.screenTime = Number(e.target.value);
        saveDayData(dayData);
    });

    document.getElementById("resetDefaultBtn").addEventListener("click", () => {
        localStorage.removeItem(TEMPLATE_KEY);
        const dayData = getDayData(currentDate);
        dayData.sessions = buildSessionsFromTemplate();
        applyAutoAnalysis(dayData, true);
        saveDayData(dayData);
        renderAll();
    });

    document.getElementById("exportJsonBtn").addEventListener("click", () => {
        const blob = new Blob([localStorage.getItem(STORAGE_KEY) || "{}"], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `chronos48_backup_${currentDate}.json`;
        a.click();
    });

    document.querySelectorAll(".tab-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".tab-btn, .tab-content").forEach(el => el.classList.remove("active"));
            btn.classList.add("active");
            document.getElementById(btn.dataset.tab).classList.add("active");
        });
    });
});