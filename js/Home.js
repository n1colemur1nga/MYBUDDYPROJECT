document.addEventListener("DOMContentLoaded", async () => {
    const menuToggle = document.getElementById("menuToggle");
    const sidebar = document.getElementById("sidebar");

    if (menuToggle && sidebar) {
        menuToggle.addEventListener("click", () => {
            sidebar.classList.toggle("active");
        });

        document.addEventListener("click", (e) => {
            if (!sidebar.contains(e.target) && !menuToggle.contains(e.target)) {
                sidebar.classList.remove("active");
            }
        });
    }

    
    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
            if (window.supabaseClient) {
                await window.supabaseClient.auth.signOut();
            }
            window.location.href = "../login.html";
        });
    }

    
    const client = await waitForSupabase();
    if (!client) return;

    const { data: authData } = await client.auth.getUser();
    const user = authData?.user;

    if (!user) return;

    const { data: profile, error } = await client
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

    console.log("Profile check:", profile, error);

    if (profile && profile.role === "admin") {
        window.location.href = "../html/admin.html";
    }

});

function waitForSupabase() {
    return new Promise(resolve => {
        if (window.supabaseClient) {
            return resolve(window.supabaseClient);
        }
        let elapsed = 0;
        const interval = setInterval(() => {
            elapsed += 50;
            if (window.supabaseClient) {
                clearInterval(interval);
                resolve(window.supabaseClient);
            } else if (elapsed >= 8000) {
                clearInterval(interval);
                console.error("Supabase client never loaded.");
                resolve(null);
            }
        }, 50);
    });
}
