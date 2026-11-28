const API_BASE = "http://localhost:5000/api";

const authSection = document.getElementById("authSection");
const dashboardSection = document.getElementById("dashboardSection");
const helloText = document.getElementById("helloText");
const loggedEmail = document.getElementById("loggedEmail");
const logoutBtn = document.getElementById("logoutBtn");

const pageTitle = document.getElementById("pageTitle");
const pageSubtitle = document.getElementById("pageSubtitle");
const tabRegister = document.getElementById("tabRegister");
const tabSignIn = document.getElementById("tabSignIn");

const registerBox = document.getElementById("registerBox");
const regNameInput = document.getElementById("regName");
const regEmailInput = document.getElementById("regEmail");
const sendOtpBtn = document.getElementById("sendOtpBtn");
const otpSection = document.getElementById("otpSection");
const otpBoxes = Array.from(document.querySelectorAll(".otp-box"));
const verifyOtpBtn = document.getElementById("verifyOtpBtn");

const signInForm = document.getElementById("signInForm");
const loginEmailInput = document.getElementById("loginEmail");
const loginPasswordInput = document.getElementById("loginPassword");
const msgBox = document.getElementById("msgBox");

function showMessage(text, type = "success") {
  msgBox.textContent = text;
  msgBox.className = `msg ${type}`;
}

function clearMessage() {
  msgBox.textContent = "";
  msgBox.className = "msg";
}

function switchToRegister() {
  tabRegister.classList.add("active");
  tabSignIn.classList.remove("active");
  registerBox.classList.remove("hidden");
  signInForm.classList.add("hidden");
  pageTitle.textContent = "New User Register";
  pageSubtitle.textContent =
    "Enter your name and @gilbarco.com email to receive 4-digit OTP";
  clearMessage();
}

function switchToSignIn(prefillEmail = "") {
  tabSignIn.classList.add("active");
  tabRegister.classList.remove("active");
  signInForm.classList.remove("hidden");
  registerBox.classList.add("hidden");
  pageTitle.textContent = "Sign In";
  pageSubtitle.textContent =
    "Sign in with your @gilbarco.com email and common password";
  if (prefillEmail) {
    loginEmailInput.value = prefillEmail;
  }
  loginPasswordInput.value = "";
}

tabRegister.addEventListener("click", switchToRegister);
tabSignIn.addEventListener("click", () => switchToSignIn());

// 4 OTP boxes auto-move forward & backspace
otpBoxes.forEach((box, idx) => {
  box.addEventListener("input", () => {
    box.value = box.value.replace(/\D/g, "").slice(0, 1);
    if (box.value && idx < otpBoxes.length - 1) {
      otpBoxes[idx + 1].focus();
    }
  });

  box.addEventListener("keydown", (e) => {
    if (e.key === "Backspace" && !box.value && idx > 0) {
      otpBoxes[idx - 1].focus();
    }
  });
});

function getOtpValue() {
  return otpBoxes.map((b) => b.value.trim()).join("");
}

function resetOtpBoxes() {
  otpBoxes.forEach((b) => (b.value = ""));
}

// Step 1: Send 4-digit OTP & show 4 OTP boxes
sendOtpBtn.addEventListener("click", async () => {
  clearMessage();
  const name = regNameInput.value.trim();
  const email = regEmailInput.value.trim();

  try {
    const res = await fetch(`${API_BASE}/send-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email }),
    });
    const data = await res.json();

    if (!res.ok) {
      showMessage(data.message || "Could not send OTP.", "error");
      return;
    }

    otpSection.classList.remove("hidden");
    resetOtpBoxes();
    otpBoxes[0].focus();

    const devInfo = data.devOtp ? ` (Dev OTP: ${data.devOtp})` : "";
    showMessage(`${data.message}${devInfo}`, "success");
  } catch (err) {
    showMessage("Cannot connect to backend server.", "error");
  }
});

// Step 2: Verify 4-digit OTP -> Save to MongoDB -> Switch to Sign In page
verifyOtpBtn.addEventListener("click", async () => {
  clearMessage();
  const name = regNameInput.value.trim();
  const email = regEmailInput.value.trim();
  const otp = getOtpValue();

  try {
    const res = await fetch(`${API_BASE}/verify-register-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, otp }),
    });
    const data = await res.json();

    if (!res.ok) {
      showMessage(data.message || "OTP verification failed.", "error");
      return;
    }

    const registeredEmail = data.user.email;
    regNameInput.value = "";
    regEmailInput.value = "";
    resetOtpBoxes();
    otpSection.classList.add("hidden");

    switchToSignIn(registeredEmail);
    showMessage(
      `${data.message} Now enter common password to sign in.`,
      "success"
    );
  } catch (err) {
    showMessage("Error verifying OTP.", "error");
  }
});

// Step 3: Sign In with email + common password -> Open Dashboard
signInForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMessage();

  const email = loginEmailInput.value.trim();
  const password = loginPasswordInput.value;

  try {
    const res = await fetch(`${API_BASE}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();

    if (!res.ok) {
      showMessage(data.message || "Sign in failed.", "error");
      return;
    }

    authSection.classList.add("hidden");
    dashboardSection.classList.remove("hidden");
    helloText.textContent = `Hello ${data.user.name}`;
    loggedEmail.textContent = data.user.email;
  } catch (err) {
    showMessage("Error signing in.", "error");
  }
});

logoutBtn.addEventListener("click", () => {
  dashboardSection.classList.add("hidden");
  authSection.classList.remove("hidden");
  switchToSignIn();
});