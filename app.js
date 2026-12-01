const WHATSAPP_NUMBER = "8801577011896";
const STORAGE_KEY = "chronos48_logs_v2";
const TEMPLATE_KEY = "chronos48_master_template_v2";

let simulatedOffsetMins = 0;
let autoReportShownToday = false;
let currentDate = new Date().toISOString().split("T")[0];

// Exact Schedule matching your screenshot (#1 to #48)
function getFactoryDefaultTasks() {
    const tasks = {
        0: "Sleep Time",
        1: "Sleep Time",
        2: "Sleep Time",
        3: "Sleep Time",
        4: "Sleep Time",
        5: "Sleep Time",
        6: "Tahajjud",
        7: "Meditation",
        8: "Study - 01",
        9: "Study - 02",
        10: "Study - 03",
        11: "Study - 04",
        12: "Programing",
        13: "Programing",
        14: "Eng",
        15: "Eng",
        16: "Break",
        17: "Study - 05",
        18: "Flexible / Self-Paced",
        19: "Flexible / Self-Paced",
        20: "Flexible / Self-Paced",
        21: "Flexible / Self-Paced",
        22: "Flexible / Self-Paced",
        23: "Flexible / Self-Paced",
        24: "Flexible / Self-Paced",
        25: "Flexible / Self-Paced",
        26: "Flexible / Self-Paced",
        27: "Study - 06",
        28: "Study - 07",
        29: "Flexible / Self-Paced",
        30: "Flexible / Self-Paced",
        31: "Flexible / Self-Paced",
        32: "Study - 08",
        33: "Study - 09",
        34: "Study - 10",
        35: "Study - 11",
        36: "Study",
        37: "Study - 12",
        38: "Study - 13",
        39: "Break",
        40: "Study - 14",
        41: "Study - 15",
        42: "Programing",
        43: "Somabesh + Programing",
        44: "Sleep Time",
        45: "Sleep Time",
        46: "Sleep Time",
        47: "Sleep Time"
    };
    return tasks;
}

// Helper: check whether a session is currently acting as Sleep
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
            label: `${formatMins(startMins)} - ${formatMins(endMins)}`,
            task: taskName,
            isSleep,
            completed: false,
            manualOverride: false
        });
    }
    return slots;
}

function formatMins(totalMins) {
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

function getDayData(dateStr) {
    const logs = getAllLogs();
    if (!logs[dateStr]) {
        logs[dateStr] = {
            date: dateStr,
            sessions: buildSessionsFromTemplate(),
            prayers: { Fajr: "05:45", Dhuhr: "13:15", Asr: "16:15", Maghrib: "18:00", Isha: "19:30" },
            meals: { Breakfast: "08:00", Lunch: "13:15", Dinner: "19:45" },
            screenTime: 0,
            freeSlot: -1
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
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
            logs[row.log_date] = {
                date: row.log_date,
                sessions: JSON.parse(row.sessions_json),
                prayers: JSON.parse(row.prayers_json),
                meals: JSON.parse(row.meals_json),
                screenTime: Number(row.screen_time_mins),
                freeSlot: Number(row.free_slot_index)
            };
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

function evaluateAutoCompletion(dayData) {
    const now = getEffectiveNow();
    const todayStr = now.toISOString().split("T")[0];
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

    if (changed) saveDayData(dayData);

    // Trigger 9:45 PM (21:45) Automated Daily Report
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

function createSessionCard(s, dayData) {
    const sleeping = isSessionSleep(s);
    const isFree = Number(dayData.freeSlot) === s.index;
    const card = document.createElement("div");
    card.className = `session-card ${sleeping ? "sleep" : (s.completed ? "completed" : "incomplete")} ${isFree ? "free-slot" : ""}`;

    const breaks = getBreaksForSession(s, dayData);
    const breakHtml = breaks.map(b => `<span class="break-badge">${b}</span>`).join("");

    const pillHtml = sleeping
        ? `<span class="status-pill sleep-pill">😴 Sleep (Edit if awake)</span>`
        : (s.completed
            ? `<span class="status-pill done">✓ Done</span>`
            : `<span class="status-pill pending">Pending</span>`);

    // Task input is now ALWAYS editable even on Sleep slots so user can record awake tasks
    card.innerHTML = `
        <div class="session-top">
            <span>#${s.index + 1} • ${s.label}</span>
            ${pillHtml}
        </div>
        <div class="session-task-row">
            ${sleeping ? "" : `<input type="checkbox" ${s.completed ? "checked" : ""} data-idx="${s.index}">`}
            <input type="text" class="task-input" value="${isFree ? "Free / Personal Choice" : s.task}" placeholder="Type task if awake..." data-idx="${s.index}">
        </div>
        ${breakHtml ? `<div class="break-badges">${breakHtml}</div>` : ""}
    `;
    return card;
}

function renderAll() {
    const dayData = getDayData(currentDate);
    evaluateAutoCompletion(dayData);

    document.getElementById("datePicker").value = currentDate;
    document.getElementById("screenTimeInput").value = dayData.screenTime || 0;

    document.querySelectorAll(".prayer-time").forEach(inp => {
        inp.value = dayData.prayers[inp.dataset.name] || "";
    });
    document.querySelectorAll(".meal-time").forEach(inp => {
        inp.value = dayData.meals[inp.dataset.name] || "";
    });

    // Populate Free Slot dropdown (all non-sleeping slots)
    const freeSelect = document.getElementById("freeSlotSelect");
    freeSelect.innerHTML = `<option value="-1">-- Select One 30m Free Session --</option>`;
    dayData.sessions.filter(s => !isSessionSleep(s)).forEach(s => {
        const opt = document.createElement("option");
        opt.value = s.index;
        opt.textContent = `#${s.index + 1} ${s.label} (${s.task})`;
        if (Number(dayData.freeSlot) === s.index) opt.selected = true;
        freeSelect.appendChild(opt);
    });

    // Render Morning (0-23), Afternoon (24-35), and Night (36-47) Grids
    const morningGrid = document.getElementById("morningGrid");
    const afternoonGrid = document.getElementById("afternoonGrid");
    const nightGrid = document.getElementById("nightGrid");

    morningGrid.innerHTML = "";
    afternoonGrid.innerHTML = "";
    nightGrid.innerHTML = "";

    dayData.sessions.forEach(s => {
        const card = createSessionCard(s, dayData);
        if (s.index < 24) morningGrid.appendChild(card);
        else if (s.index < 36) afternoonGrid.appendChild(card);
        else nightGrid.appendChild(card);
    });

    // Part Progress Badges
    const updatePartBadge = (slice, elemId) => {
        const activeSlice = slice.filter(s => !isSessionSleep(s));
        const doneSlice = activeSlice.filter(s => s.completed).length;
        document.getElementById(elemId).textContent = `${doneSlice}/${activeSlice.length} Done`;
    };
    updatePartBadge(dayData.sessions.slice(0, 24), "morningProgress");
    updatePartBadge(dayData.sessions.slice(24, 36), "afternoonProgress");
    updatePartBadge(dayData.sessions.slice(36, 48), "nightProgress");

    // Update Summary Stats & Progress Bar
    const active = dayData.sessions.filter(s => !isSessionSleep(s));
    const done = active.filter(s => s.completed).length;
    const missed = active.length - done;
    const pct = active.length ? Math.round((done / active.length) * 100) : 0;

    document.getElementById("statCompleted").textContent = `${done} / ${active.length}`;
    document.getElementById("statMissed").textContent = missed;
    document.getElementById("statScore").textContent = `${pct}%`;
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
        return `
            <div class="archive-item">
                <div>
                    <strong>${d}</strong> — Completed: ${done}/${active.length} (${pct}%) | Screen Time: ${item.screenTime || 0}m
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

// Generate Daily (9:45 PM), Weekly, or Monthly Report & AI Coach Advice
window.openReportModal = (period = "daily") => {
    const logs = getAllLogs();
    const allDates = Object.keys(logs).sort().reverse();
    let targetDates = [currentDate];
    if (period === "weekly") targetDates = allDates.slice(0, 7);
    if (period === "monthly") targetDates = allDates.slice(0, 30);

    const breakdown = { Study: 0, Eng: 0, Programing: 0, Free: 0, Sleep: 0, Other: 0, Missed: 0 };
    let totalScreen = 0, totalCompleted = 0, totalActive = 0;

    targetDates.forEach(d => {
        const day = getDayData(d);
        totalScreen += Number(day.screenTime || 0);
        day.sessions.forEach(s => {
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

    const rate = totalActive ? Math.round((totalCompleted / totalActive) * 100) : 0;
    const avgScreen = Math.round(totalScreen / targetDates.length);

    let weakAreas = [];
    if (rate < 80) weakAreas.push(`Completion rate is ${rate}% (${breakdown.Missed}h missed). Protect your evening Study blocks.`);
    if (breakdown.Study < 5 * targetDates.length) weakAreas.push("Daily Study hours fell below your 15-session target.");
    if (breakdown.Sleep < 4.5 * targetDates.length) weakAreas.push(`You slept only ${breakdown.Sleep}h—ensure adequate rest so focus stays sharp.`);
    if (avgScreen > 120) weakAreas.push(`Average Screen Time is high (${avgScreen} mins/day). Cap non-work scrolling.`);
    if (weakAreas.length === 0) weakAreas.push("Outstanding consistency across Study, Eng, and Programing blocks!");

    const coachAdvice = `Mentor Guidance: ${weakAreas.join(" ")} Win the 03:00 AM – 09:00 AM Tahajjud, Study & Programing block first tomorrow.`;

    document.getElementById("reportModalTitle").textContent = `${period.toUpperCase()} Report — 9:45 PM (${targetDates.length} Day${targetDates.length > 1 ? "s" : ""})`;
    document.getElementById("reportBody").innerHTML = `
        <div class="breakdown-grid">
            <div class="breakdown-box"><strong>Completion</strong><div>${rate}% (${totalCompleted}/${totalActive})</div></div>
            <div class="breakdown-box"><strong>Study</strong><div>${breakdown.Study} hrs</div></div>
            <div class="breakdown-box"><strong>Eng</strong><div>${breakdown.Eng} hrs</div></div>
            <div class="breakdown-box"><strong>Programing</strong><div>${breakdown.Programing} hrs</div></div>
            <div class="breakdown-box"><strong>Free Time</strong><div>${breakdown.Free} hrs</div></div>
            <div class="breakdown-box"><strong>Other / Spiritual</strong><div>${breakdown.Other} hrs</div></div>
            <div class="breakdown-box"><strong>Actual Sleep</strong><div>${breakdown.Sleep} hrs</div></div>
            <div class="breakdown-box"><strong>Screen Time</strong><div>${totalScreen} mins</div></div>
            <div class="breakdown-box text-danger"><strong>Missed</strong><div>${breakdown.Missed} hrs</div></div>
        </div>
        <div class="coach-box">
            <h3><i class="fa-solid fa-robot"></i> Personal AI Coach</h3>
            <p>${coachAdvice}</p>
        </div>
    `;

    const waText = `*Chronos48 ${period.toUpperCase()} Report (9:45 PM — ${currentDate})*\n` +
        `• Score: ${rate}% (${totalCompleted}/${totalActive} sessions)\n` +
        `• Study: ${breakdown.Study}h | Eng: ${breakdown.Eng}h | Programing: ${breakdown.Programing}h\n` +
        `• Free: ${breakdown.Free}h | Actual Sleep: ${breakdown.Sleep}h | Missed: ${breakdown.Missed}h\n` +
        `• Screen Time: ${totalScreen} mins\n\n` +
        `*AI Coach:* ${coachAdvice}`;

    document.getElementById("whatsappSendBtn").href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`;
    document.getElementById("copyReportBtn").onclick = () => navigator.clipboard.writeText(waText);
    document.getElementById("reportModal").classList.add("open");
};

// Event Listeners
document.addEventListener("DOMContentLoaded", () => {
    syncFromMySQL();
    renderAll();

    setInterval(() => {
        const now = getEffectiveNow();
        document.getElementById("liveClock").textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
        evaluateAutoCompletion(getDayData(currentDate));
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

    // Delegate checkbox & task edits across Morning, Afternoon, and Night grids
    document.getElementById("trackerTab").addEventListener("change", (e) => {
        if (!e.target.dataset.idx) return;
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

            // If user changed a Sleep slot into an awake task, auto-check it as active/done
            if (wasSleep && !nowSleep) {
                session.completed = true;
                session.manualOverride = true;
            } else if (!wasSleep && nowSleep) {
                session.completed = false;
                session.manualOverride = false;
            }

            // Persist customization for future days (unless it's a one-night awake override on sleep slots)
            if (!(idx >= 44 || idx < 6)) {
                updateMasterTemplateTask(idx, newTask);
            }
        }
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