const WHATSAPP_NUMBER = "8801577011896";
const STORAGE_KEY = "chronos48_logs_v1";

let simulatedOffsetMins = 0;
let autoReportShownToday = false;
let currentDate = new Date().toISOString().split("T")[0];

// Generate 48 half-hour slots (00:00 to 23:30)
function getDefaultSessions() {
    const slots = [];
    for (let i = 0; i < 48; i++) {
        const startMins = i * 30;
        const endMins = startMins + 30;
        const isSleep = (i >= 44 || i < 6); // 10:00 PM (44) to 03:00 AM (6)
        let task = "Flexible / Self-Paced";

        if (isSleep) task = "Sleep Time";
        else if (i === 8) task = "Tahajjud";             // 04:00 - 04:30 AM
        else if (i === 9) task = "Meditation";           // 04:30 - 05:00 AM
        else if (i === 10 || i === 11) task = "Pro";     // 05:00 - 06:00 AM
        else if (i === 12 || i === 13) task = "Study";   // 06:00 - 07:00 AM
        else if (i === 14 || i === 15) task = "Eng";     // 07:00 - 08:00 AM
        else if (i === 16 || i === 17) task = "Study";   // 08:00 - 09:00 AM
        else if (i === 27 || i === 28) task = "Study";   // 01:30 - 02:30 PM
        else if (i >= 32 && i <= 43) task = "Study";     // 04:00 - 10:00 PM

        slots.push({
            index: i,
            startMins,
            endMins,
            label: `${formatMins(startMins)} - ${formatMins(endMins)}`,
            task,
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
            sessions: getDefaultSessions(),
            prayers: { Fajr: "05:15", Dhuhr: "13:15", Asr: "16:30", Maghrib: "18:00", Isha: "20:00" },
            meals: { Breakfast: "09:00", Lunch: "14:30", Dinner: "21:00" },
            screenTime: 0,
            freeSlot: -1
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
    }
    return logs[dateStr];
}

// Save locally AND sync to MySQL via api.php
async function saveDayData(dayData) {
    const logs = getAllLogs();
    logs[dayData.date] = dayData;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));

    const activeSessions = dayData.sessions.filter(s => !s.isSleep);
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

// Load historical logs from MySQL on startup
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
        if (s.isSleep) return;
        const isPast = (dayData.date < todayStr) || (dayData.date === todayStr && currentMins >= s.endMins);
        if (isPast && !s.manualOverride && !s.completed) {
            s.completed = true;
            changed = true;
        }
    });

    if (changed) saveDayData(dayData);

    // Trigger 10:45 PM (22:45) Automated Daily Report
    if (dayData.date === todayStr && now.getHours() === 22 && now.getMinutes() === 45 && !autoReportShownToday) {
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

    const freeSelect = document.getElementById("freeSlotSelect");
    freeSelect.innerHTML = `<option value="-1">-- Select One 30m Free Session --</option>`;
    dayData.sessions.filter(s => !s.isSleep).forEach(s => {
        const opt = document.createElement("option");
        opt.value = s.index;
        opt.textContent = `${s.label} (${s.task})`;
        if (Number(dayData.freeSlot) === s.index) opt.selected = true;
        freeSelect.appendChild(opt);
    });

    const grid = document.getElementById("sessionsGrid");
    grid.innerHTML = "";
    dayData.sessions.forEach(s => {
        const isFree = Number(dayData.freeSlot) === s.index;
        const card = document.createElement("div");
        card.className = `session-card ${s.isSleep ? "sleep" : (s.completed ? "completed" : "incomplete")} ${isFree ? "free-slot" : ""}`;

        const breaks = getBreaksForSession(s, dayData);
        const breakHtml = breaks.map(b => `<span class="break-badge">${b}</span>`).join("");

        card.innerHTML = `
            <div class="session-top">
                <span>#${s.index + 1} • ${s.label}</span>
                <span>${s.isSleep ? "😴 Sleep" : (s.completed ? "✓ Done" : "Pending")}</span>
            </div>
            <div class="session-task-row">
                ${s.isSleep ? "" : `<input type="checkbox" ${s.completed ? "checked" : ""} data-idx="${s.index}">`}
                <input type="text" class="task-input" value="${isFree ? "Free / Personal Choice" : s.task}" ${s.isSleep ? "disabled" : ""} data-idx="${s.index}">
            </div>
            ${breakHtml ? `<div class="break-badges">${breakHtml}</div>` : ""}
        `;
        grid.appendChild(card);
    });

    const active = dayData.sessions.filter(s => !s.isSleep);
    const done = active.filter(s => s.completed).length;
    const missed = active.length - done;
    const pct = Math.round((done / active.length) * 100);

    document.getElementById("statCompleted").textContent = `${done} / ${active.length}`;
    document.getElementById("statMissed").textContent = missed;
    document.getElementById("statScore").textContent = `${pct}%`;

    renderArchive();
}

function renderArchive() {
    const logs = getAllLogs();
    const list = document.getElementById("archiveList");
    const dates = Object.keys(logs).sort().reverse();
    list.innerHTML = dates.map(d => {
        const item = logs[d];
        const active = item.sessions.filter(s => !s.isSleep);
        const done = active.filter(s => s.completed).length;
        return `
            <div class="archive-item">
                <div>
                    <strong>${d}</strong> — Completed: ${done}/${active.length} (${Math.round((done / active.length) * 100)}%) | Screen Time: ${item.screenTime || 0}m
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

    const breakdown = { Study: 0, Eng: 0, Pro: 0, Free: 0, Sleep: 0, Other: 0, Missed: 0 };
    let totalScreen = 0, totalCompleted = 0, totalActive = 0;

    targetDates.forEach(d => {
        const day = getDayData(d);
        totalScreen += Number(day.screenTime || 0);
        day.sessions.forEach(s => {
            if (s.isSleep) { breakdown.Sleep += 0.5; return; }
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
            else if (t.includes("pro")) breakdown.Pro += 0.5;
            else breakdown.Other += 0.5;
        });
    });

    const rate = totalActive ? Math.round((totalCompleted / totalActive) * 100) : 0;
    const avgScreen = Math.round(totalScreen / targetDates.length);

    let weakAreas = [];
    if (rate < 80) weakAreas.push(`Completion rate is ${rate}% (${breakdown.Missed}h missed). Protect your evening Study blocks.`);
    if (breakdown.Study < 4 * targetDates.length) weakAreas.push("Daily Study hours fell below target.");
    if (avgScreen > 120) weakAreas.push(`Average Screen Time is high (${avgScreen} mins/day). Cap non-work scrolling.`);
    if (weakAreas.length === 0) weakAreas.push("Outstanding consistency across Study, Eng, and Pro blocks!");

    const coachAdvice = `Mentor Guidance: ${weakAreas.join(" ")} Focus on winning the 04:00 AM – 09:00 AM morning block first tomorrow.`;

    document.getElementById("reportModalTitle").textContent = `${period.toUpperCase()} Report (${targetDates.length} Day${targetDates.length > 1 ? "s" : ""})`;
    document.getElementById("reportBody").innerHTML = `
        <div class="breakdown-grid">
            <div class="breakdown-box"><strong>Completion</strong><div>${rate}% (${totalCompleted}/${totalActive})</div></div>
            <div class="breakdown-box"><strong>Study</strong><div>${breakdown.Study} hrs</div></div>
            <div class="breakdown-box"><strong>Eng</strong><div>${breakdown.Eng} hrs</div></div>
            <div class="breakdown-box"><strong>Pro</strong><div>${breakdown.Pro} hrs</div></div>
            <div class="breakdown-box"><strong>Free Time</strong><div>${breakdown.Free} hrs</div></div>
            <div class="breakdown-box"><strong>Breaks</strong><div>${targetDates.length * 2} hrs (8×15m)</div></div>
            <div class="breakdown-box"><strong>Sleep</strong><div>${breakdown.Sleep} hrs</div></div>
            <div class="breakdown-box"><strong>Screen Time</strong><div>${totalScreen} mins</div></div>
            <div class="breakdown-box text-danger"><strong>Missed</strong><div>${breakdown.Missed} hrs</div></div>
        </div>
        <div class="coach-box">
            <h3><i class="fa-solid fa-robot"></i> Personal AI Coach</h3>
            <p>${coachAdvice}</p>
        </div>
    `;

    const waText = `*Chronos48 ${period.toUpperCase()} Report (${currentDate})*\n` +
        `• Score: ${rate}% (${totalCompleted}/${totalActive} sessions)\n` +
        `• Study: ${breakdown.Study}h | Eng: ${breakdown.Eng}h | Pro: ${breakdown.Pro}h\n` +
        `• Free: ${breakdown.Free}h | Sleep: ${breakdown.Sleep}h | Missed: ${breakdown.Missed}h\n` +
        `• Screen Time: ${totalScreen} mins\n\n` +
        `*AI Coach:* ${coachAdvice}`;

    document.getElementById("whatsappSendBtn").href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`;
    document.getElementById("copyReportBtn").onclick = () => navigator.clipboard.writeText(waText);
    document.getElementById("reportModal").classList.add("open");
};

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

    document.getElementById("sessionsGrid").addEventListener("change", (e) => {
        const dayData = getDayData(currentDate);
        const idx = Number(e.target.dataset.idx);
        if (e.target.type === "checkbox") {
            dayData.sessions[idx].completed = e.target.checked;
            dayData.sessions[idx].manualOverride = true;
        } else if (e.target.classList.contains("task-input")) {
            dayData.sessions[idx].task = e.target.value;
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
        const dayData = getDayData(currentDate);
        dayData.sessions = getDefaultSessions();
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