console.log("login.js LOADED");

document.addEventListener("DOMContentLoaded", () => {

    const supabase = window.supabaseClient;

    if (!supabase) {
        console.error("Supabase not ready");
        return;
    }

    const form = document.getElementById("loginForm");

    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const email = document.getElementById("email").value;
        const password = document.getElementById("password").value;

        const { error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            alert("Login failed: " + error.message);
        } else {
            alert("Login successful!");
            window.location.href = "Home.html";
        }
    });
});