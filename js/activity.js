console.log("activity.js LOADED");

let user = null;
let selectedActivity = null;
let activities = [];
let performanceChart = null; 

const calorieMap = {
    Walking: 80,
    Running: 200,
    Gym: 250,
    Cycling: 180,
    Yoga: 60,
    Swimming: 220
};

document.addEventListener("DOMContentLoaded", async () => {

    const supabase = window.supabaseClient;
    if (!supabase) return console.error("Supabase not ready");

    const { data, error } = await supabase.auth.getUser();

    if (error) return console.error("Auth error:", error);

    user = data.user;
    if (!user) return alert("User not logged in");

    initChart();

    setupActivitySelection();
    setupLogButton(supabase);
    setupLogout(supabase);
    loadActivities(supabase);
});

function setupActivitySelection() {
    document.querySelectorAll(".act-btn").forEach(btn => {
        btn.onclick = () => {
            selectedActivity = btn.dataset.activity;
            document.querySelectorAll(".act-btn").forEach(b => b.classList.remove("selected"));
            btn.classList.add("selected");
        };
    });
}

function setupLogButton(supabase) {
    document.getElementById("logBtn").onclick = async () => {

        const durationInput = document.getElementById("manualDuration").value;

        if (!selectedActivity) return alert("Select activity");
        if (!durationInput) return alert("Enter duration");

        const duration = parseInt(durationInput);

        const calories = Math.round(
            (calorieMap[selectedActivity] || 50) * (duration / 10)
        );

        const { error } = await supabase.from("activities").insert([{
            user_id: user.id,
            activity_name: selectedActivity,
            duration,
            calories
        }]);

        if (error) return alert("Insert failed");

        document.getElementById("manualDuration").value = "";
        loadActivities(supabase);
    };
}

async function loadActivities(supabase) {
    const { data } = await supabase
        .from("activities")
        .select("*")
        .eq("user_id", user.id);

    activities = data || [];
    updateStats();
    updateInsights();
    updateChartData(); 
}

function updateStats() {
    let totalCalories = 0, totalDuration = 0;

    activities.forEach(a => {
        totalCalories += a.calories || 0;
        totalDuration += a.duration || 0;
    });

    document.getElementById("activitiesCount").textContent = activities.length;
    document.getElementById("calories").textContent = totalCalories;
    document.getElementById("duration").textContent = (totalDuration / 60).toFixed(1) + "h";
}

function updateInsights() {
    const el = document.getElementById("insightText");
    if (!el) return;

    if (activities.length < 3)
        el.textContent = "Start logging more activities!";
    else if (activities.length < 8)
        el.textContent = "You're building consistency 💪";
    else
        el.textContent = "Strong activity streak 🔥";
}

function setupLogout(supabase) {
    document.getElementById("logoutBtn").onclick = async () => {
        await supabase.auth.signOut();
        window.location.href = "../html/login.html";
    };
}


function initChart() {
    
    if (typeof Chart === 'undefined') {
        console.warn("Chart.js library is missing or hasn't loaded yet.");
        return;
    }

    const canvas = document.getElementById('performanceChart');
    if (!canvas) return console.error("Chart canvas not found");
    const ctx = canvas.getContext('2d');

    performanceChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: [], 
            datasets: [
                {
                    label: 'Minutes Active',
                    data: [],
                    backgroundColor: 'rgba(54, 162, 235, 0.6)',
                    borderColor: 'rgba(54, 162, 235, 1)',
                    borderWidth: 1,
                    yAxisID: 'y'
                },
                {
                    label: 'Calories Burned',
                    data: [],
                    backgroundColor: 'rgba(255, 159, 64, 0.6)',
                    borderColor: 'rgba(255, 159, 64, 1)',
                    borderWidth: 2,
                    type: 'line', 
                    tension: 0.3,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            scales: {
                y: {
                    type: 'linear',
                    position: 'left',
                    title: { display: true, text: 'Duration (Minutes)' },
                    beginAtZero: true
                },
                y1: {
                    type: 'linear',
                    position: 'right',
                    title: { display: true, text: 'Calories' },
                    grid: { drawOnChartArea: false }, 
                    beginAtZero: true
                }
            }
        }
    });
}

function updateChartData() {
    
    if (!performanceChart) return;

    const chartDataStructure = {
        'Mon': { duration: 0, calories: 0 },
        'Tue': { duration: 0, calories: 0 },
        'Wed': { duration: 0, calories: 0 },
        'Thu': { duration: 0, calories: 0 },
        'Fri': { duration: 0, calories: 0 },
        'Sat': { duration: 0, calories: 0 },
        'Sun': { duration: 0, calories: 0 }
    };

    activities.forEach(item => {
        if (item.created_at) { 
            const dateObj = new Date(item.created_at);
            const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'short' });
            if (chartDataStructure[dayName]) {
                chartDataStructure[dayName].duration += item.duration || 0;
                chartDataStructure[dayName].calories += item.calories || 0;
            }
        }
    });

    const daysOrdered = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    
    performanceChart.data.labels = daysOrdered;
    performanceChart.data.datasets[0].data = daysOrdered.map(d => chartDataStructure[d].duration); 
    performanceChart.data.datasets[1].data = daysOrdered.map(d => chartDataStructure[d].calories); 
    
    performanceChart.update();
}