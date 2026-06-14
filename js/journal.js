console.log("journal.js LOADED");

let user = null;
let selectedMood = null;

const GROQ_EDGE_URL = "https://abtykvhdqqyvunultyvi.supabase.co/functions/v1/buddy-ai";

document.addEventListener("DOMContentLoaded", async () => {

    setDate();
    setupMenuToggle();
    setupMoodButtons();
    setupCharCount();
    setupSaveButton();
    setupAnalyseButton();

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

    setupLogout(supabase);
    loadPastEntries(supabase);

});

function setDate() {
    const el = document.getElementById("journalDate");
    if (!el) return;
    const now = new Date();
    el.textContent = now.toLocaleDateString("en-GB", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
    });
}

function setupMenuToggle() {
    const toggle = document.getElementById("menuToggle");
    const sidebar = document.getElementById("sidebar");
    if (!toggle || !sidebar) return;

    toggle.addEventListener("click", () => {
        sidebar.classList.toggle("active");
    });

    document.addEventListener("click", (e) => {
        if (!sidebar.contains(e.target) && !toggle.contains(e.target)) {
            sidebar.classList.remove("active");
        }
    });
}

function setupMoodButtons() {
    const buttons = document.querySelectorAll(".mood-btn");
    buttons.forEach(btn => {
        btn.addEventListener("click", () => {
            buttons.forEach(b => b.classList.remove("selected"));
            btn.classList.add("selected");
            selectedMood = btn.dataset.mood;
        });
    });
}

function setupCharCount() {
    const textarea = document.getElementById("journalText");
    const counter = document.getElementById("charCount");
    if (!textarea || !counter) return;

    textarea.addEventListener("input", () => {
        counter.textContent = textarea.value.length;
    });
}

function setupSaveButton() {
    const btn = document.getElementById("saveBtn");
    if (!btn) return;

    btn.addEventListener("click", async (e) => {
        addRipple(btn, e);
        await saveEntry();
    });
}

function addRipple(btn, e) {
    const rect = btn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;

    const ripple = document.createElement("span");
    ripple.classList.add("ripple");
    ripple.style.cssText = `width:${size}px;height:${size}px;left:${x}px;top:${y}px;`;
    btn.appendChild(ripple);

    setTimeout(() => ripple.remove(), 600);
}

async function saveEntry() {
    const text = document.getElementById("journalText").value.trim();
    const g1 = document.getElementById("g1").value.trim();
    const g2 = document.getElementById("g2").value.trim();
    const g3 = document.getElementById("g3").value.trim();

    if (!text && !g1 && !g2 && !g3) {
        showToast("Write something first before saving.");
        return;
    }

    const getSupabaseClient = () => window.supabaseClient;
    const supabase = getSupabaseClient();

    const { error } = await supabase.from("journal_entries").insert([{
        user_id: user.id,
        content: text,
        mood: selectedMood,
        gratitude_1: g1,
        gratitude_2: g2,
        gratitude_3: g3
    }]);

    if (error) {
        console.error("SAVE ERROR:", error);
        showToast("Something went wrong saving. Please try again.");
        return;
    }

    showToast("Entry saved ✓");
    loadPastEntries(supabase);
}

async function loadPastEntries(supabase) {
    const container = document.getElementById("entriesList");
    if (!container || !user) return;

    const { data, error } = await supabase
        .from("journal_entries")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10);

    if (error || !data || data.length === 0) {
        container.innerHTML = `<p class="entries-empty">No past entries yet. Save your first one above.</p>`;
        return;
    }

    container.innerHTML = data.map(entry => {
        const date = new Date(entry.created_at).toLocaleDateString("en-GB", {
            day: "numeric", month: "short", year: "numeric"
        });
        const preview = (entry.content || "No text written").slice(0, 60) + "...";
        const mood = entry.mood || "—";
        return `
            <div class="entry-item">
                <span class="entry-date">${date}</span>
                <span class="entry-preview">${preview}</span>
                <span class="entry-mood">${mood}</span>
            </div>
        `;
    }).join("");
}

function setupAnalyseButton() {
    const btn = document.getElementById("analyseBtn");
    if (!btn) return;

    btn.addEventListener("click", async () => {
        const text = document.getElementById("journalText").value.trim();
        const g1 = document.getElementById("g1").value.trim();
        const g2 = document.getElementById("g2").value.trim();
        const g3 = document.getElementById("g3").value.trim();
        const mood = selectedMood || "not specified";

        if (!text && !g1 && !g2 && !g3) {
            showToast("Write something first so Buddy has something to analyse.");
            return;
        }

        const insightEl = document.getElementById("buddyInsight");
        btn.disabled = true;
        btn.textContent = "Thinking...";
        insightEl.textContent = "Buddy is reading your entry...";

        const journalSummary = `
Journal entry:
"${text}"

Gratitude:
1. ${g1 || "(empty)"}
2. ${g2 || "(empty)"}
3. ${g3 || "(empty)"}

Mood today: ${mood}
        `.trim();

        try {
            const { data: sessionData } = await window.supabaseClient.auth.getSession();
            const session = sessionData.session;

            if (!session) {
                insightEl.textContent = "You need to be logged in for Buddy to analyse your journal.";
                return;
            }

            const response = await fetch(GROQ_EDGE_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${session.access_token}`
                },
                body: JSON.stringify({
                    message: `Please reflect on this journal entry and offer a thoughtful, caring insight. Be specific to what they wrote — not generic. Keep it to 2-3 sentences.\n\n${journalSummary}`,
                    mood: mood,
                    sleep: "—",
                    activity: "—",
                    user_id: user.id
                })
            });

            const raw = await response.json();
            insightEl.textContent = raw.reply || "Buddy couldn't generate a response right now.";

        } catch (err) {
            console.error("ANALYSE ERROR:", err);
            insightEl.textContent = "Buddy is offline right now. Try again shortly.";
        } finally {
            btn.disabled = false;
            btn.textContent = "Analyse ✦";
        }
    });
}

function setupLogout(supabase) {
    const btn = document.getElementById("logoutBtn");
    if (!btn) return;
    btn.addEventListener("click", async () => {
        await supabase.auth.signOut();
        window.location.href = "../login.html";
    });
}

function showToast(message) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 3000);
}