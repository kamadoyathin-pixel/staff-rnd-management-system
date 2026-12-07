
const password = document.getElementById("login-password");
const toggle = document.getElementById("togglePassword");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");

// Password visibility toggle
toggle.addEventListener("click", function () {
    if (password.type === "password") {
        password.type = "text";
        toggle.textContent = "🙈";
    } else {
        password.type = "password";
        toggle.textContent = "👁";
    }
});

// Login form submission
loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const loginId = document.getElementById("login-ID").value.trim();
    const enteredPassword = password.value;
    const loginButton = loginForm.querySelector('button[type="submit"]');

    loginMessage.textContent = "";

    if (!loginId || !enteredPassword) {
        loginMessage.textContent = "Please enter your login ID and password.";
        return;
    }

    loginButton.disabled = true;
    loginButton.textContent = "Logging in...";

    try {
        const response = await fetch("http://localhost:3000/api/auth/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                loginId: loginId,
                password: enteredPassword
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Login failed.");
        }

        if (!data.token || !data.user ||
            !["admin", "staff"].includes(data.user.role)) {
            throw new Error("Invalid login response.");
        }

        // Clear previous session
        sessionStorage.removeItem("token");
        sessionStorage.removeItem("user");

        // Store authentication details
        sessionStorage.setItem("token", data.token);
        sessionStorage.setItem("user", JSON.stringify(data.user));

        // Both roles currently use the shared home page
        window.location.href =
            "/staff-rnd-management-system/frontend/homepage/home.html";

    } catch (error) {
        loginMessage.textContent = error.message;
    } finally {
        loginButton.disabled = false;
        loginButton.textContent = "LOGIN";
    }
});

// Forgot password modal & API integration
const forgotPasswordLink = document.getElementById("forgotPasswordLink");
const forgotDialog = document.getElementById("forgotDialog");
const forgotForm = document.getElementById("forgotForm");
const forgotMessage = document.getElementById("forgotMessage");
const cancelForgotBtn = document.getElementById("cancelForgotBtn");
const resetPasswordBtn = document.getElementById("resetPasswordBtn");

if (forgotPasswordLink && forgotDialog) {
    forgotPasswordLink.addEventListener("click", (event) => {
        event.preventDefault();
        forgotForm.reset();
        forgotMessage.textContent = "";
        forgotMessage.style.color = "";
        forgotDialog.showModal();
    });

    cancelForgotBtn.addEventListener("click", () => {
        forgotDialog.close();
    });

    forgotForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        forgotMessage.textContent = "";

        const facultyId = document.getElementById("fpFacultyId").value.trim();
        const email = document.getElementById("fpEmail").value.trim();
        const newPassword = document.getElementById("fpNewPassword").value;
        const confirmPassword = document.getElementById("fpConfirmPassword").value;

        if (!facultyId || !email || !newPassword) {
            forgotMessage.style.color = "#b91c1c";
            forgotMessage.textContent = "Please fill in all fields.";
            return;
        }

        if (newPassword.length < 8) {
            forgotMessage.style.color = "#b91c1c";
            forgotMessage.textContent = "New password must be at least 8 characters.";
            return;
        }

        if (newPassword !== confirmPassword) {
            forgotMessage.style.color = "#b91c1c";
            forgotMessage.textContent = "Passwords do not match.";
            return;
        }

        resetPasswordBtn.disabled = true;
        resetPasswordBtn.textContent = "Resetting...";

        try {
            const response = await fetch("http://localhost:3000/api/auth/forgot-password", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ facultyId, email, newPassword })
            });

            const rawText = await response.text();
            let data = {};
            try {
                data = rawText ? JSON.parse(rawText) : {};
            } catch {
                throw new Error(
                    response.status === 404
                        ? "Forgot password API not found on server. Please restart the backend server."
                        : "Server returned an invalid response."
                );
            }

            if (!response.ok) {
                throw new Error(data.message || "Unable to reset password.");
            }

            forgotDialog.close();
            loginMessage.style.color = "#166534";
            loginMessage.textContent = data.message;
        } catch (error) {
            forgotMessage.style.color = "#b91c1c";
            forgotMessage.textContent = error.message;
        } finally {
            resetPasswordBtn.disabled = false;
            resetPasswordBtn.textContent = "Reset Password";
        }
    });
}
