console.log("mood.js LOADED");

let user = null;
let selectedMood = null;
let moods = [];

const moodScore = {
    Great: 10,
    Happy: 8,
    Neutral: 5,
    Sad: 3,
    Stressed: 2,
    Anxious: 1
};

document.addEventListener("DOMContentLoaded", async () => {

    const getSupabaseClient = () => {
        return new Promise((resolve) => {
            if (window.supabaseClient) resolve(window.supabaseClient);
            else {
                const i = setInterval(() => {
                    if (window.supabaseClient) {
                        clearInterval(i);
                        resolve(window.supabaseClient);
                    }
                }, 100);
            }
        });
    };

    const supabase = await getSupabaseClient();
    const { data } = await supabase.auth.getUser();

    user = data.user;
    if (!user) return alert("Not logged in");

    setupMoodSelection();
    setupLogMood(supabase);
    setupLogout(supabase);

    loadMoods(supabase);
});


function setupMoodSelection() {
    const buttons = document.querySelectorAll(".mood-btn");

    buttons.forEach(btn => {
        btn.onclick = () => {
            selectedMood = btn.dataset.mood;

            buttons.forEach(b => b.classList.remove("selected"));
            btn.classList.add("selected");
        };
    });
}


function setupLogMood(supabase) {

    document.getElementById("logMoodBtn").onclick = async () => {

        if (!selectedMood) return alert("Select a mood");

        await supabase.from("moods").insert([{
            user_id: user.id,
            mood: selectedMood,
            score: moodScore[selectedMood]
        }]);

        selectedMood = null;
        document.querySelectorAll(".mood-btn").forEach(b => b.classList.remove("selected"));

        loadMoods(supabase);
    };
}

function setupLogout(supabase) {
    document.getElementById("logoutBtn").onclick = async () => {
        await supabase.auth.signOut();
        window.location.href = "../login.html";
    };
}

async function loadMoods(supabase) {

    const { data } = await supabase
        .from("moods")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

    moods = data || [];
    renderHistory();
    runAIInsights();
    renderMoodTrendChart();
    renderMoodDistributionChart();

    function renderHistory() {
        const container = document.getElementById("historyLog");
        container.innerHTML = "";
        
        moods.forEach(m => {
            const div = document.createElement("div");
            div.className = "history-entry";

        const date = new Date(m.created_at);

        div.innerHTML = `
            <strong>${m.mood}</strong>
            <p>${date.toLocaleDateString()} - ${date.toLocaleTimeString()}</p>
        `;

        container.appendChild(div);
    });
}


function runAIInsights() {

    const el = document.getElementById("insightText");

    if (moods.length === 0) {
        el.textContent = "Start logging moods to unlock AI insights.";
        return;
    }

    const avg = moods.reduce((a,b)=>a+b.score,0)/moods.length;

    if (avg >= 8) {
        el.textContent = "🌟 You're in a very positive emotional state. Keep doing what works!";
    }
    else if (avg >= 5) {
        el.textContent = "🙂 You're stable, but there's room to improve your mood.";
    }
    else {
        el.textContent = "⚠️ Your mood has been low. Consider rest, support, or light activity.";
    }
}
}

function renderMoodTrendChart() {

    const canvas = document.getElementById("performanceChart");
    if (!canvas) return;

    const recentMoods = [...moods]
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
        .slice(-14);

    const labels = recentMoods.map(m =>
        new Date(m.created_at).toLocaleDateString()
    );

    const scores = recentMoods.map(m => m.score);

    if (window.moodTrendChart) {
        window.moodTrendChart.destroy();
    }

    window.moodTrendChart = new Chart(canvas, {
        type: "line",
        data: {
            labels,
            datasets: [{
                label: "Mood Score",
                data: scores,
                borderWidth: 3,
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            scales: {
                y: {
                    beginAtZero: true,
                    max: 10
                }
            }
        }
    });
}


function renderMoodDistributionChart() {

    const canvas = document.getElementById("moodDistributionChart");
    if (!canvas) return;

    const counts = {
        Great: 0,
        Happy: 0,
        Neutral: 0,
        Sad: 0,
        Stressed: 0,
        Anxious: 0
    };

    moods.forEach(m => {
        if (counts[m.mood] !== undefined) {
            counts[m.mood]++;
        }
    });

    if (window.moodDistributionChart) {
        window.moodDistributionChart.destroy();
    }

    window.moodDistributionChart = new Chart(canvas, {
        type: "pie",
        data: {
            labels: Object.keys(counts),
            datasets: [{
                data: Object.values(counts)
            }]
        },
        options: {
            responsive: true
        }
    });
}