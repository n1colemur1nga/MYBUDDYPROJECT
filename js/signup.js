console.log("signup.js LOADED");

document.addEventListener("DOMContentLoaded", () => {

    const supabase = window.supabaseClient;

    if (!supabase) {
        console.error("Supabase not ready");
        return;
    }

    const form = document.getElementById("signupForm");

    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const email = document.getElementById("email").value;
        const password = document.getElementById("password").value;

        const { error } = await supabase.auth.signUp({
            email,
            password
        });

        if (error) {
            alert("Error: " + error.message);
        } else {
            alert("Signup successful! Check your email if confirmation is enabled.");
            window.location.href = "login.html";
        }
    });
});