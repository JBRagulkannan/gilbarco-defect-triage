import React, { useRef, useState } from "react";
import "./login.css";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:5000/api";

export default function Login({ onLoginSuccess }) {
  // Default-aa ippo 'signin' mode-la open aagum
  const [mode, setMode] = useState("signin"); // "signin" | "register"
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [outlookPassword, setOutlookPassword] = useState("");
  const [signInPassword, setSignInPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [otpSent, setOtpSent] = useState(false);
  const [otpDigits, setOtpDigits] = useState(["", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const otpRefs = [useRef(null), useRef(null), useRef(null), useRef(null)];

  const resetMessagesAndOtp = (nextMode) => {
    setMode(nextMode);
    setOtpSent(false);
    setOtpDigits(["", "", "", ""]);
    setMessage(null);
    setShowPassword(false);
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const res = await fetch(`${API_BASE}/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password: outlookPassword,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setMessage({
          text: data.message || "Failed to send OTP.",
          type: "error",
        });
        return;
      }

      setOtpSent(true);
      setOtpDigits(["", "", "", ""]);
      setMessage({
        text: data.message || "4-digit OTP sent to your email! ✨",
        type: "success",
      });
      setTimeout(() => otpRefs[0].current?.focus(), 60);
    } catch (err) {
      setMessage({
        text: "Cannot reach backend server.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index, value) => {
    const cleanVal = value.replace(/\D/g, "").slice(-1);
    const updated = [...otpDigits];
    updated[index] = cleanVal;
    setOtpDigits(updated);

    if (cleanVal && index < 3) {
      otpRefs[index + 1].current?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs[index - 1].current?.focus();
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const fullOtp = otpDigits.join("");
    if (fullOtp.length !== 4) {
      setMessage({
        text: "Please enter all 4 digits of the OTP.",
        type: "error",
      });
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      const res = await fetch(`${API_BASE}/verify-register-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          otp: fullOtp,
          password: outlookPassword,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setMessage({
          text: data.message || "OTP verification failed.",
          type: "error",
        });
        return;
      }

      setOutlookPassword("");
      setOtpDigits(["", "", "", ""]);
      setOtpSent(false);
      setMode("signin");
      setSignInPassword("");
      setMessage({
        text: data.message || "Registration successful! Ready to sign in 🎉",
        type: "success",
      });
    } catch (err) {
      setMessage({
        text: "Error verifying OTP.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSignIn = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const res = await fetch(`${API_BASE}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password: signInPassword,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setMessage({
          text: data.message || "Sign in failed.",
          type: "error",
        });
        return;
      }

      const loggedUser = data.user || {
        name: email.trim().split("@")[0],
        email: email.trim().toLowerCase(),
        role: "user",
      };

      try {
        localStorage.setItem("gilbarco_user", JSON.stringify(loggedUser));
      } catch {
        // ignore storage errors
      }

      if (typeof onLoginSuccess === "function") {
        onLoginSuccess(loggedUser);
      } else {
        window.location.reload();
      }
    } catch (err) {
      setMessage({
        text: "Cannot connect to server.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      {/* Vibrant Animated Background Blobs */}
      <div className="bg-shape shape-1"></div>
      <div className="bg-shape shape-2"></div>
      <div className="bg-shape shape-3"></div>

      <div className="login-card animate-pop-in">
        <div className="brand-header">
          <div className="brand-icon">✨</div>
          <span className="login-brand">GILBARCO PORTAL</span>
        </div>

        <h1 className="login-title">
          {mode === "signin" ? "Welcome Back! 👋" : "Create Account 🚀"}
        </h1>
        <p className="login-subtitle">
          {mode === "signin"
            ? "Sign in with your @gilbarco.com credentials to continue"
            : "Join the Defect Triage workspace with instant OTP verification"}
        </p>

        {/* Animated Sliding Toggle Pill */}
        <div className="mode-switch">
          <div
            className={`mode-slider ${
              mode === "register" ? "slide-right" : "slide-left"
            }`}
          />
          <button
            type="button"
            className={`mode-btn ${mode === "signin" ? "active" : ""}`}
            onClick={() => resetMessagesAndOtp("signin")}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`mode-btn ${mode === "register" ? "active" : ""}`}
            onClick={() => resetMessagesAndOtp("register")}
          >
            Register
          </button>
        </div>

        <div key={`${mode}-${otpSent}`} className="form-animate-wrapper">
          {mode === "signin" ? (
            <form className="auth-form" onSubmit={handleSignIn}>
              <div className="form-group">
                <label>Email Address</label>
                <div className="input-wrapper">
                  <span className="input-icon">✉️</span>
                  <input
                    type="email"
                    placeholder="name@gilbarco.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Password</label>
                <div className="input-wrapper">
                  <span className="input-icon">🔒</span>
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={signInPassword}
                    onChange={(e) => setSignInPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="eye-toggle-btn"
                    onClick={() => setShowPassword(!showPassword)}
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? "🙈" : "👁️"}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="primary-btn"
                disabled={loading}
              >
                <span>{loading ? "Signing In..." : "Sign In"}</span>
                {!loading && <span className="btn-arrow">→</span>}
              </button>

              <p className="switch-hint">
                New to the portal?{" "}
                <span onClick={() => resetMessagesAndOtp("register")}>
                  Create an account
                </span>
              </p>
            </form>
          ) : !otpSent ? (
            <form className="auth-form" onSubmit={handleSendOtp}>
              <div className="form-group">
                <label>Full Name</label>
                <div className="input-wrapper">
                  <span className="input-icon">👤</span>
                  <input
                    type="text"
                    placeholder="Enter your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Work Email Address</label>
                <div className="input-wrapper">
                  <span className="input-icon">✉️</span>
                  <input
                    type="email"
                    placeholder="name@gilbarco.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Create Password</label>
                <div className="input-wrapper">
                  <span className="input-icon">🔑</span>
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Set your password"
                    value={outlookPassword}
                    onChange={(e) => setOutlookPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="eye-toggle-btn"
                    onClick={() => setShowPassword(!showPassword)}
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? "🙈" : "👁️"}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="primary-btn"
                disabled={loading}
              >
                <span>{loading ? "Sending OTP..." : "Send Verification OTP"}</span>
                {!loading && <span className="btn-arrow">✨</span>}
              </button>

              <p className="switch-hint">
                Already have an account?{" "}
                <span onClick={() => resetMessagesAndOtp("signin")}>
                  Sign In here
                </span>
              </p>
            </form>
          ) : (
            <form className="auth-form" onSubmit={handleVerifyOtp}>
              <div className="form-group">
                <label className="otp-label">
                  Enter 4-Digit OTP sent to <strong>{email}</strong>
                </label>
                <div className="otp-container">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={otpRefs[idx]}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      className="otp-box"
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      required
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="primary-btn"
                disabled={loading}
              >
                <span>
                  {loading ? "Verifying..." : "Verify & Complete Registration"}
                </span>
                {!loading && <span className="btn-arrow">🎉</span>}
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={() => setOtpSent(false)}
                disabled={loading}
              >
                ← Back to Edit Details
              </button>
            </form>
          )}
        </div>

        {message && (
          <div className={`auth-message ${message.type} animate-shake`}>
            {message.text}
          </div>
        )}
      </div>
    </div>
  );
}