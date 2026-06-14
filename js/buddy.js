console.log(" BUDDY DASHBOARD + AI LOADED");

let user = null;

document.addEventListener("DOMContentLoaded", async () => {

    const getSupabaseClient = () => {

        return new Promise((resolve) => {

            if (window.supabaseClient) {
                resolve(window.supabaseClient);
            }

            else {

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

    const { data } = await supabase.auth.getUser();

    user = data.user;

    if (!user) {

        window.location.href = "../login.html";
        return;

    }

    const welcomeText = document.getElementById("welcomeText");

    if (welcomeText) {

        welcomeText.textContent =
            `Welcome back, ${user.email.split("@")[0]}!`;

    }

    await loadBuddyData(supabase);

    setupNavigation();
    setupChatSystem();
    setupLogout(supabase);

});

async function loadBuddyData(supabase) {

    try {

        const moodsRes =
            await supabase
                .from("moods")
                .select("*")
                .eq("user_id", user.id);

        const sleepRes =
            await supabase
                .from("sleep_logs")
                .select("*")
                .eq("user_id", user.id);

        const activityRes =
            await supabase
                .from("activities")
                .select("*")
                .eq("user_id", user.id);

        processBuddyData(
            moodsRes.data || [],
            sleepRes.data || [],
            activityRes.data || []
        );

    }

    catch (error) {

        console.error("DATA LOAD ERROR:", error);

    }

}

function processBuddyData(moods, sleepLogs, activities) {

    const avgMood = moods.length

        ? moods.reduce((a, b) =>
            a + (Number(b.score) || 0), 0
        ) / moods.length

        : 5;

    const avgSleep = sleepLogs.length

        ? sleepLogs.reduce((a, b) =>
            a + (Number(b.total_sleep) || 0), 0
        ) / sleepLogs.length

        : 0;

    const totalCalories =
        activities.reduce((a, b) =>
            a + (Number(b.calories) || 0), 0
        );

    setText("moodStat", avgMood.toFixed(1));
    setText("sleepStat", avgSleep.toFixed(1));
    setText("activityStat", totalCalories);

    generateInsight(avgMood, avgSleep, totalCalories);

}

function generateInsight(mood, sleep, activity) {

    const insight = document.getElementById("aiInsightText");

    if (!insight) return;

    let text = "🔥 You're doing well today.";

    if (sleep < 6) {

        text =
            "😴 Your sleep levels are low. Try resting earlier tonight.";

    }

    if (mood < 5) {

        text =
            "💙 Your mood seems lower than usual. Take things gently today.";

    }

    if (activity < 200) {

        text =
            "🏃 Try getting a little movement in today.";

    }

    if (sleep < 5 && mood < 4) {

        text =
            "⚠️ Low sleep and low mood detected. Prioritize recovery.";

    }

    insight.textContent = text;

}

function setupNavigation() {

    const pages = {

        logMood: "mood.html",
        logSleep: "sleep.html",
        logActivity: "activity.html"

    };

    Object.keys(pages).forEach(id => {

        const btn = document.getElementById(id);

        if (btn) {

            btn.onclick = () => {

                window.location.href = pages[id];

            };

        }

    });

}

function setupChatSystem() {

    const chatBox = document.getElementById("chatBox");

    const chatBtn =
        document.getElementById("chatBtn");

    const openChatBtn =
        document.getElementById("openChatBtn");

    const closeChat =
        document.getElementById("closeChat");

    const sendBtn =
        document.getElementById("sendBtn");

    const userInput =
        document.getElementById("userInput");

    function openChat() {

        if (!chatBox) return;

        console.log("CHAT OPENED");

        chatBox.classList.add("open");

    }

    function closeChatBox() {

        if (!chatBox) return;

        console.log("CHAT CLOSED");

        chatBox.classList.remove("open");

    }

    if (chatBtn) {

        chatBtn.onclick = openChat;

    }

    if (openChatBtn) {

        openChatBtn.onclick = openChat;

    }

    if (closeChat) {

        closeChat.onclick = closeChatBox;

    }

    if (sendBtn) {

        sendBtn.onclick = sendMessage;

    }

    if (userInput) {

        userInput.addEventListener("keypress", (e) => {

            if (e.key === "Enter") {

                sendMessage();

            }

        });

    }

}

async function sendMessage() {

    const input =
        document.getElementById("userInput");

    const messages =
        document.getElementById("messages");

    if (!input || !messages) return;

    const msg = input.value.trim();

    if (!msg) return;

    messages.innerHTML += `
        <p><b>You:</b> ${msg}</p>
    `;

    input.value = "";

    messages.scrollTop = messages.scrollHeight;

    const loadingId = "loading-" + Date.now();

    messages.innerHTML += `
        <p id="${loadingId}">
            <b>Buddy:</b> typing...
        </p>
    `;

    messages.scrollTop = messages.scrollHeight;

    const reply = await sendToAI(msg);

    const loadingEl =
        document.getElementById(loadingId);

    if (loadingEl) {

        loadingEl.remove();

    }

    messages.innerHTML += `
        <p><b>Buddy:</b> ${reply}</p>
    `;

    messages.scrollTop = messages.scrollHeight;

}

async function sendToAI(message) {

    try {

        const { data } =
            await window.supabaseClient.auth.getSession();

        const session = data.session;

        if (!session) {

            console.error("NO SESSION FOUND");
            return "No active session.";

        }

        const response = await fetch(

            "https://abtykvhdqqyvunultyvi.supabase.co/functions/v1/buddy-ai",

            {

                method: "POST",

                headers: {

                    "Content-Type": "application/json",

                    "Authorization":
                        `Bearer ${session.access_token}`

                },

                body: JSON.stringify({

                    message,

                    mood: getText("moodStat"),

                    sleep: getText("sleepStat"),

                    activity: getText("activityStat"),

                    user_id: user.id

                })

            }

        );

        const rawText = await response.text();

        console.log("RAW AI RESPONSE:", rawText);

        if (!response.ok) {

            console.error(
                "FUNCTION ERROR:",
                response.status,
                rawText
            );

            return `⚠️ ${response.status}: ${rawText}`;

        }

        let dataRes;

        try {

            dataRes = JSON.parse(rawText);

        }

        catch (jsonError) {

            console.error("JSON PARSE ERROR:", jsonError);
            return "Invalid response from server.";

        }

        return dataRes.reply || "🤖 No response from Buddy.";

    }

    catch (error) {

        console.error("AI ERROR:", error);
        return "🤖 Buddy AI is offline. Check your connection.";

    }

}

function setupLogout(supabase) {

    const logoutBtn =
        document.getElementById("logoutBtn");

    if (!logoutBtn) return;

    logoutBtn.onclick = async () => {

        await supabase.auth.signOut();

        window.location.href = "../login.html";

    };

}

function setText(id, value) {

    const el = document.getElementById(id);

    if (el) {

        el.textContent = value;

    }

}

function getText(id) {

    const el = document.getElementById(id);

    return el ? el.textContent : "0";

}
