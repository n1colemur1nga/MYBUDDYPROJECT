console.log("🌙 sleep.js LOADED");

let user = null;
let sleepLogs = [];
document.addEventListener("DOMContentLoaded", async () => {

    const getSupabaseClient = () => {
        return new Promise((resolve) => {
            if (window.supabaseClient) {
                resolve(window.supabaseClient);
            } else {
                const interval = setInterval(() => {
                    if (window.supabaseClient) {
                        clearInterval(interval);
                        resolve(window.supabaseClient);
                    }
                }, 100);
            }
        });
    };

    const supabase = await getSupabaseClient();
    console.log("✅ Supabase ready");

    const { data, error } = await supabase.auth.getUser();

    if (error) {
        console.error("Auth error:", error);
        return;
    }

    user = data.user;

    if (!user) {
        alert("User not logged in");
        return;
    }

    setupInputs();
    setupLogButton(supabase);
    setupLogout(supabase);
    loadSleepLogs(supabase);
});
function setupInputs() {
    quality.addEventListener("input", () => {
        qualityValue.textContent = quality.value;
    });

    bedtime.addEventListener("change", updateTotal);
    wakeTime.addEventListener("change", updateTotal);
}
function calculateSleep(bed, wake) {

    let b = new Date(`1970-01-01T${bed}`);
    let w = new Date(`1970-01-01T${wake}`);

    if (w < b) w.setDate(w.getDate() + 1);

    let diff = (w - b) / 1000 / 60;

    return {
        hours: Math.floor(diff / 60),
        minutes: diff % 60,
        total: diff / 60
    };
}
function updateTotal() {

    if (!bedtime.value || !wakeTime.value) return;

    const sleep = calculateSleep(bedtime.value, wakeTime.value);

    totalSleep.textContent = `${sleep.hours}h ${sleep.minutes}m`;
}
function setupLogButton(supabase) {

    const btn = document.getElementById("logSleepBtn");

    btn.addEventListener("click", async () => {

        if (!bedtime.value || !wakeTime.value) {
            alert("Fill all fields");
            return;
        }

        const sleep = calculateSleep(bedtime.value, wakeTime.value);

        const { error } = await supabase.from("sleep_logs").insert([
            {
                user_id: user.id,
                bedtime: bedtime.value,
                wake_time: wakeTime.value,
                total_sleep: sleep.total,
                quality: quality.value,
                notes: notes.value
            }
        ]);

        if (error) {
            console.error(error);
            alert("Failed to save");
            return;
        }

        loadSleepLogs(supabase);
    });
}
async function loadSleepLogs(supabase) {

    const { data, error } = await supabase
        .from("sleep_logs")
        .select("*")
        .eq("user_id", user.id);

    if (error) {
        console.error(error);
        return;
    }

    sleepLogs = data || [];

    updateStats();
    updateInsights();
}
function updateStats() {

    let totalSleepHours = 0;
    let totalQuality = 0;

    sleepLogs.forEach(s => {
        totalSleepHours += s.total_sleep || 0;
        totalQuality += s.quality || 0;
    });

    sleepCount.textContent = sleepLogs.length;

    avgSleep.textContent =
        sleepLogs.length ? (totalSleepHours / sleepLogs.length).toFixed(1) + "h" : "0h";

    avgQuality.textContent =
        sleepLogs.length ? (totalQuality / sleepLogs.length).toFixed(1) : "0";
}
function updateInsights() {

    if (sleepLogs.length < 3) {
        sleepInsight.textContent = "Log more sleep data for insights.";
    }
    else if (sleepLogs.length < 7) {
        sleepInsight.textContent = "You're building a sleep routine.";
    }
    else {
        sleepInsight.textContent = "Great consistency in your sleep schedule!";
    }
}
function setupLogout(supabase) {
    const logoutBtn = document.getElementById("logoutBtn");

    if (!logoutBtn) return;

    logoutBtn.addEventListener("click", async () => {
        await supabase.auth.signOut();
        window.location.href = "../login.html";
    });
}