console.log("AI DASHBOARD FULL SYSTEM LOADED");

let user = null;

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

    if (!user) {
        window.location.href = "../login.html";
        return;
    }

    document.getElementById("userEmail").textContent = user.email;

    setupLogout(supabase);
    loadAllData(supabase);
});


async function loadAllData(supabase) {

    const sessions = await supabase.from("study_sessions").select("*").eq("user_id", user.id);
    const moods = await supabase.from("moods").select("*").eq("user_id", user.id);
    const activities = await supabase.from("activities").select("*").eq("user_id", user.id);
    const tasks = await supabase.from("tasks").select("*").eq("user_id", user.id);

    processData(
        sessions.data || [],
        moods.data || [],
        activities.data || [],
        tasks.data || []
    );
}

function processData(sessions, moods, activities, tasks) {

    const totalStudy = sessions.reduce((a,b)=>a+b.duration,0);
    const avgMood = moods.length ? moods.reduce((a,b)=>a+b.score,0)/moods.length : 5;
    const completedTasks = tasks.filter(t=>t.completed).length;

    
    const score =
        Math.min(100,
            (totalStudy/60)*5 +
            avgMood*8 +
            completedTasks*4 +
            activities.length*2
        );

    document.getElementById("studyTime").textContent = (totalStudy/60).toFixed(1)+"h";
    document.getElementById("avgMood").textContent = avgMood.toFixed(1);
    document.getElementById("activitiesCount").textContent = activities.length;
    document.getElementById("productivityScore").textContent = Math.round(score);

    runAIInsights(score, avgMood, totalStudy);
    generatePrediction(score);
    drawChart(sessions);
}

function runAIInsights(score, mood, study) {

    const el = document.getElementById("aiInsight");

    if (score < 40) {
        el.textContent = "⚠️ Low productivity detected. Focus on small consistent actions.";
    }
    else if (score < 70) {
        el.textContent = "📈 You're improving. Stay consistent to level up.";
    }
    else {
        el.textContent = "🔥 Excellent performance! You're in peak mode.";
    }

    if (mood < 4 && study > 8) {
        el.textContent += " (Burnout risk detected)";
    }
}

function generatePrediction(score) {

    const el = document.getElementById("prediction");
    if (score < 20) {
        el.textContent = "🔮 Prediction: Tread carefully, you are walking on thin ice.";
    }

    if (score < 40) {
        el.textContent = "🔮 Prediction: If unchanged, performance may decline further.";
    }
    else if (score < 70) {
        el.textContent = "🔮 Prediction: You are on track for steady improvement.";
    }
    else {
        el.textContent = "🔮 Prediction: You will maintain high performance.";
    }
}

function drawChart(sessions) {

    const ctx = document.getElementById("performanceChart");

    const last7 = sessions.slice(-7);

    const labels = last7.map((_,i)=>"Day "+(i+1));
    const data = last7.map(s=>s.duration/60);

    new Chart(ctx, {
        type: "line",
        data: {
            labels,
            datasets: [{
                label: "Study Hours",
                data,
                tension: 0.3
            }]
        }
    });
}

function setupLogout(supabase) {
    document.getElementById("logoutBtn").onclick = async () => {
        await supabase.auth.signOut();
        window.location.href = "../login.html";
    };
}
document.addEventListener("DOMContentLoaded", () => {

    const menuToggle = document.getElementById("menuToggle");
    const sidebar = document.getElementById("sidebar");

    menuToggle.addEventListener("click", () => {
        sidebar.classList.toggle("active");
    });

});