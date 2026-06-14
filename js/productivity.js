console.log("SMART AI PRODUCTIVITY LOADED");

let user = null;
let sessions = [];
let tasks = [];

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

    setupSessionLogger(supabase);
    setupTasks(supabase);
    setupLogout(supabase);

    loadData(supabase);
});



async function loadData(supabase) {
    const s = await supabase.from("study_sessions").select("*").eq("user_id", user.id);
    const t = await supabase.from("tasks").select("*").eq("user_id", user.id);

    sessions = s.data || [];
    tasks = t.data || [];

    renderTasks(supabase);
    updateStats();
    runAIInsights();
}

function setupSessionLogger(supabase) {

    document.getElementById("logStudyBtn").onclick = async () => {

        const subject = document.getElementById("subject").value;
        const duration = +document.getElementById("duration").value;
        const focus = +document.getElementById("focus").value;

        if (!subject || !duration || !focus) return alert("Fill all fields");

        await supabase.from("study_sessions").insert([{
            user_id: user.id,
            subject,
            duration,
            focus_score: focus
        }]);

        loadData(supabase);
    };
}


function setupTasks(supabase) {

    document.getElementById("addTaskBtn").onclick = async () => {

        const task = document.getElementById("taskInput").value;
        if (!task) return;

        await supabase.from("tasks").insert([{
            user_id: user.id,
            task,
            completed: false
        }]);

        loadData(supabase);
    };
}

function renderTasks(supabase) {

    const list = document.getElementById("taskList");
    list.innerHTML = "";

    tasks.forEach(t => {

        const li = document.createElement("li");

        const text = document.createElement("span");
        text.textContent = t.task;
        if (t.completed) text.classList.add("done");

        const btn = document.createElement("button");
        btn.textContent = t.completed ? "Undo" : "Done";

        btn.onclick = async () => {
            await supabase.from("tasks")
                .update({ completed: !t.completed })
                .eq("id", t.id);

            loadData(supabase);
        };

        li.appendChild(text);
        li.appendChild(btn);
        list.appendChild(li);
    });
}


function updateStats() {

    let totalTime = 0;
    let totalFocus = 0;

    sessions.forEach(s => {
        totalTime += s.duration;
        totalFocus += s.focus_score;
    });

    document.getElementById("studyTime").textContent =
        (totalTime / 60).toFixed(1) + "h";

    document.getElementById("focusScore").textContent =
        sessions.length ? (totalFocus / sessions.length).toFixed(1) : 0;

    document.getElementById("sessions").textContent = sessions.length;

    const completed = tasks.filter(t => t.completed).length;
    document.getElementById("tasksDone").textContent = completed;
}


function runAIInsights() {

    const el = document.getElementById("insightText");

    if (sessions.length === 0) {
        el.textContent = "Start studying to unlock AI insights.";
        return;
    }
    const avgFocus = sessions.reduce((a,b)=>a+b.focus_score,0)/sessions.length;

    const totalHours = sessions.reduce((a,b)=>a+b.duration,0)/60;

  
    if (avgFocus < 5 && totalHours > 10) {
        el.textContent = "⚠️ You're studying a lot but focus is low. Take breaks to avoid burnout.";
    }
    
    else if (avgFocus >= 8) {
        el.textContent = "🔥 High focus detected! You're in peak productivity mode.";
    }
    
    else if (sessions.length >= 5) {
        el.textContent = "📈 You're building consistency. Keep the momentum going.";
    }
    else {
        el.textContent = "⚡ Try increasing your study sessions for better results.";
    }
}



function setupLogout(supabase) {
    document.getElementById("logoutBtn").onclick = async () => {
        await supabase.auth.signOut();
        window.location.href = "../login.html";
    };
}