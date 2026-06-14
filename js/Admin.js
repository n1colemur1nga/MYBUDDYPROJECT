console.log("myBUDDY ADMIN LOADED");
let supabaseAdmin = null;
let adminUser = null;
let allUsers = [];
let allMessages = [];


document.addEventListener("DOMContentLoaded", async () => {

    supabaseAdmin = await waitForSupabase();

    const { data } = await supabaseAdmin.auth.getUser();
    adminUser = data.user;

    if (!adminUser) {
        redirectToLogin();
        return;
    }

    const { data: profile, error } = await supabaseAdmin
        .from("profiles")
        .select("role")
        .eq("id", adminUser.id)
        .single();

    if (error || !profile || profile.role !== "admin") {
        document.getElementById("gate").innerHTML = `
            <p class="error-msg">⛔ Access denied. Admin only.</p>
            <p class="back-note">Contact your system administrator.</p>`;
        return;
    }

    document.getElementById("gate").style.display = "none";
    document.getElementById("adminShell").classList.add("visible");
    document.getElementById("adminEmail").textContent = adminUser.email;

    setupNav();
    setupLogout();
    setupModal();

    await Promise.all([
        loadOverview(),
        loadUsers(),
        loadMessages(),
        loadInsights()
    ]);
});

function setupNav() {
    document.querySelectorAll(".nav-link").forEach(btn => {
        btn.addEventListener("click", () => {
            const target = btn.dataset.section;
            document.querySelectorAll(".nav-link").forEach(b => b.classList.remove("active"));
            document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));
            btn.classList.add("active");
            document.getElementById("section-" + target).classList.add("active");
        });
    });
}

function setupLogout() {
    document.getElementById("logoutBtn").onclick = async () => {
        await supabaseAdmin.auth.signOut();
        window.location.href = "../login.html";
    };
}

async function loadOverview() {
    const [
        { data: profiles },
        { data: moods },
        { data: sleepLogs },
        { data: messages },
        { data: activities }
    ] = await Promise.all([
        supabaseAdmin.from("profiles").select("id, role, email, created_at"),
        supabaseAdmin.from("moods").select("score"),
        supabaseAdmin.from("sleep_logs").select("total_sleep"),
        supabaseAdmin.from("buddy_messages").select("id"),
        supabaseAdmin.from("activities").select("id")
    ]);

    const totalUsers = profiles?.length || 0;

    const avgMood = moods?.length
        ? (moods.reduce((a, b) => a + Number(b.score || 0), 0) / moods.length).toFixed(1)
        : "—";

    const avgSleep = sleepLogs?.length
        ? (sleepLogs.reduce((a, b) => a + Number(b.total_sleep || 0), 0) / sleepLogs.length).toFixed(1)
        : "—";

    setText("statTotalUsers", totalUsers);
    setText("statAvgMood", avgMood);
    setText("statAvgSleep", avgSleep);
    setText("statMessages", messages?.length || 0);
    setText("statActivities", activities?.length || 0);
    setText("statMoodEntries", moods?.length || 0);

    const recent = [...(profiles || [])]
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, 5);

    setText("recentSignupCount", recent.length + " shown");

    const tbody = document.getElementById("recentUsersTable");

    if (!recent.length) {
        tbody.innerHTML = emptyRow(4, "No users found");
        return;
    }

    tbody.innerHTML = recent.map(u => `
        <tr>
            <td>${u.email || "<em>—</em>"}</td>
            <td class="mono">${truncate(u.id, 18)}</td>
            <td>${formatDate(u.created_at)}</td>
            <td>
                <span class="pill ${u.role === "admin" ? "pill-purple" : "pill-gray"}">
                    ${u.role || "user"}
                </span>
            </td>
        </tr>
    `).join("");
}

async function loadUsers() {
    const [
        { data: profiles },
        { data: moods },
        { data: sleepLogs }
    ] = await Promise.all([
        supabaseAdmin.from("profiles").select("id, email, role, created_at"),
        supabaseAdmin.from("moods").select("user_id"),
        supabaseAdmin.from("sleep_logs").select("user_id")
    ]);

    allUsers = (profiles || []).map(u => ({
        ...u,
        moodCount:  (moods || []).filter(m => m.user_id === u.id).length,
        sleepCount: (sleepLogs || []).filter(s => s.user_id === u.id).length
    }));

    setText("userCount", allUsers.length + " users");
    renderUsersTable(allUsers);

    document.getElementById("userSearch").addEventListener("input", (e) => {
        const q = e.target.value.toLowerCase();
        const filtered = allUsers.filter(u =>
            (u.email || "").toLowerCase().includes(q) ||
            (u.id    || "").toLowerCase().includes(q)
        );
        renderUsersTable(filtered);
    });
}

function renderUsersTable(users) {
    const tbody = document.getElementById("usersTable");

    if (!users.length) {
        tbody.innerHTML = emptyRow(6, "No users found");
        return;
    }

    tbody.innerHTML = users.map(u => `
        <tr>
            <td>${u.email || "<em>—</em>"}</td>
            <td class="mono">${truncate(u.id, 16)}</td>
            <td>
                <span class="pill ${u.role === "admin" ? "pill-purple" : "pill-gray"}">
                    ${u.role || "user"}
                </span>
            </td>
            <td>${u.moodCount}</td>
            <td>${u.sleepCount}</td>
            <td>
                <button class="btn-sm" onclick="viewUserChat('${u.id}', '${escapeAttr(u.email)}')">
                    View chats
                </button>
                ${u.role !== "admin" ? `
                <button class="btn-sm danger ml-6" onclick="promoteUser('${u.id}')">
                    Make admin
                </button>` : ""}
            </td>
        </tr>
    `).join("");
}

async function promoteUser(userId) {
    if (!confirm("Promote this user to admin?")) return;

    const { error } = await supabaseAdmin
        .from("profiles")
        .update({ role: "admin" })
        .eq("id", userId);

    if (error) {
        alert("Failed to promote user: " + error.message);
    } else {
        alert("User promoted to admin.");
        await loadUsers();
        await loadOverview();
    }
}

async function loadMessages() {
    const { data: messages } = await supabaseAdmin
        .from("buddy_messages")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);

    allMessages = messages || [];

    setText("msgCount", allMessages.length + " messages");
    renderMessagesTable(allMessages);

    document.getElementById("msgSearch").addEventListener("input", (e) => {
        const q = e.target.value.toLowerCase();
        const filtered = allMessages.filter(m =>
            (m.user_id || "").toLowerCase().includes(q)
        );
        renderMessagesTable(filtered);
    });
}

function renderMessagesTable(msgs) {
    const tbody = document.getElementById("messagesTable");

    if (!msgs.length) {
        tbody.innerHTML = emptyRow(7, "No messages found");
        return;
    }

    tbody.innerHTML = msgs.map(m => `
        <tr>
            <td class="mono">${truncate(m.user_id, 14)}</td>
            <td>
                <span class="pill ${m.role === "assistant" ? "pill-green" : "pill-purple"}">
                    ${m.role === "assistant" ? "🤖 Buddy" : "👤 User"}
                </span>
            </td>
            <td class="td-preview">${escapeHtml(truncate(m.message || "", 60))}</td>
            <td>${m.mood_snapshot || "—"}</td>
            <td>${m.sleep_snapshot || "—"}</td>
            <td class="td-date">${formatDate(m.created_at)}</td>
            <td>
                <button class="btn-sm" onclick="viewUserChat('${m.user_id}', '${m.user_id}')">
                    Thread
                </button>
            </td>
        </tr>
    `).join("");
}

async function loadInsights() {
    const { data: insights } = await supabaseAdmin
        .from("buddy_insights")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);

    const list = insights || [];

    setText("insightTotal", list.length);

    const avgScore = list.length
        ? (list.reduce((a, b) => a + Number(b.score || 0), 0) / list.length).toFixed(1)
        : "—";
    setText("insightAvgScore", avgScore);

    const feed = document.getElementById("insightFeed");

    if (!list.length) {
        feed.innerHTML = "<p class='loading-text'>No insights recorded yet.</p>";
        return;
    }

    feed.innerHTML = list.map(i => `
        <div class="insight-item">
            <div class="insight-meta">
                ${truncate(i.user_id, 20)} &middot; score ${i.score ?? "—"} &middot; ${formatDate(i.created_at)}
            </div>
            ${escapeHtml(i.insight || "")}
        </div>
    `).join("");
}


function setupModal() {
    document.getElementById("closeModal").onclick = closeModal;
    document.getElementById("chatModal").addEventListener("click", (e) => {
        if (e.target === e.currentTarget) closeModal();
    });
}

function closeModal() {
    document.getElementById("chatModal").classList.remove("open");
}

async function viewUserChat(userId, label) {
    document.getElementById("modalUserLabel").textContent = label || userId;
    document.getElementById("chatLog").innerHTML = "<p class='loading-text'>Loading...</p>";
    document.getElementById("chatModal").classList.add("open");

    const { data: msgs } = await supabaseAdmin
        .from("buddy_messages")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: true });

    const log = document.getElementById("chatLog");

    if (!msgs || !msgs.length) {
        log.innerHTML = "<p class='loading-text'>No messages for this user.</p>";
        return;
    }

    log.innerHTML = msgs.map(m => `
        <div class="chat-msg ${m.role === "assistant" ? "assistant" : "user"}">
            ${escapeHtml(m.message || "")}
            <div class="msg-meta">
                ${m.role === "assistant" ? "🤖 Buddy" : "👤 User"}
                &middot; ${formatDate(m.created_at)}
                ${m.mood_snapshot  ? " &middot; mood "  + m.mood_snapshot  : ""}
                ${m.sleep_snapshot ? " &middot; sleep " + m.sleep_snapshot : ""}
            </div>
        </div>
    `).join("");

    log.scrollTop = log.scrollHeight;
}


function waitForSupabase() {
    return new Promise(resolve => {
        if (window.supabaseClient) return resolve(window.supabaseClient);
        const i = setInterval(() => {
            if (window.supabaseClient) {
                clearInterval(i);
                resolve(window.supabaseClient);
            }
        }, 100);
    });
}

function redirectToLogin() {
    window.location.href = "../login.html";
}

function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}

function formatDate(dateStr) {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("en-GB", {
        day: "2-digit", month: "short", year: "numeric"
    });
}

function truncate(str, n) {
    if (!str) return "—";
    return str.length > n ? str.slice(0, n) + "…" : str;
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function escapeAttr(str) {
    return String(str || "").replace(/'/g, "\\'");
}

function emptyRow(cols, msg) {
    return `<tr class="empty-row"><td colspan="${cols}">${msg}</td></tr>`;
}
