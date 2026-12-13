import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE } from "../api";

export default function LoginPage() {
  const navigate = useNavigate();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const [showForgot, setShowForgot] = useState(false);
  const [fpFacultyId, setFpFacultyId] = useState("");
  const [fpEmail, setFpEmail] = useState("");
  const [fpNewPassword, setFpNewPassword] = useState("");
  const [fpConfirm, setFpConfirm] = useState("");
  const [fpError, setFpError] = useState("");
  const [fpLoading, setFpLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!loginId.trim() || !password) {
      setError("Please enter your login ID and password.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loginId: loginId.trim(), password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Login failed.");
      sessionStorage.setItem("token", data.token);
      sessionStorage.setItem("user", JSON.stringify(data.user));
      navigate("/home", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleForgot(e) {
    e.preventDefault();
    setFpError("");
    if (fpNewPassword.length < 8) {
      setFpError("New password must be at least 8 characters.");
      return;
    }
    if (fpNewPassword !== fpConfirm) {
      setFpError("Passwords do not match.");
      return;
    }
    setFpLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          facultyId: fpFacultyId.trim(),
          email: fpEmail.trim(),
          newPassword: fpNewPassword
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Unable to reset password.");
      setShowForgot(false);
      setSuccess(data.message);
      setFpFacultyId("");
      setFpEmail("");
      setFpNewPassword("");
      setFpConfirm("");
    } catch (err) {
      setFpError(err.message);
    } finally {
      setFpLoading(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div className="card" style={{ width: "min(420px, 100%)", padding: 30, textAlign: "center" }}>
        <img src="/kce_clg_logo.png" alt="KCE" style={{ width: 84, height: 84, objectFit: "contain", marginBottom: 10 }} />
        <h2 style={{ margin: "0 0 20px" }}>R&amp;D Portal Login</h2>

        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        <form onSubmit={handleLogin} style={{ textAlign: "left", display: "grid", gap: 14 }}>
          <div>
            <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 5 }}>Email / UID</label>
            <input
              type="text"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              placeholder="Enter Email / UID"
              required
              style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 5 }}>Password</label>
            <div style={{ position: "relative" }}>
              <input
                type={showPwd ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your Password"
                minLength={8}
                required
                style={{ width: "100%", padding: "10px 38px 10px 10px", borderRadius: 8, border: "1px solid #cbd5e1" }}
              />
              <span
                onClick={() => setShowPwd(!showPwd)}
                style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", cursor: "pointer" }}
              >
                {showPwd ? "🙈" : "👁"}
              </span>
            </div>
          </div>

          <div style={{ textAlign: "right" }}>
            <a
              href="#forgot"
              onClick={(e) => {
                e.preventDefault();
                setFpError("");
                setShowForgot(true);
              }}
              style={{ color: "#e9753b", fontSize: 13, textDecoration: "none", fontWeight: 600 }}
            >
              Forgot Password?
            </a>
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: "100%", padding: 11 }}>
            {loading ? "Logging in..." : "LOGIN"}
          </button>
        </form>
      </div>

      {showForgot && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 2000, padding: 16 }}>
          <div className="card" style={{ width: "min(420px, 100%)", padding: 24 }}>
            <h3 style={{ margin: "0 0 6px" }}>Reset Password</h3>
            <p style={{ margin: "0 0 16px", fontSize: 13, color: "#64748b" }}>Verify your Faculty ID and Email to set a new password.</p>
            {fpError && <div className="alert alert-error">{fpError}</div>}
            <form onSubmit={handleForgot} style={{ display: "grid", gap: 12 }}>
              <input type="text" placeholder="Faculty ID" value={fpFacultyId} onChange={(e) => setFpFacultyId(e.target.value)} required style={{ padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
              <input type="email" placeholder="Registered Email" value={fpEmail} onChange={(e) => setFpEmail(e.target.value)} required style={{ padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
              <input type="password" placeholder="New Password (min 8 chars)" minLength={8} value={fpNewPassword} onChange={(e) => setFpNewPassword(e.target.value)} required style={{ padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
              <input type="password" placeholder="Confirm New Password" minLength={8} value={fpConfirm} onChange={(e) => setFpConfirm(e.target.value)} required style={{ padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
                <button type="button" className="btn btn-gray" onClick={() => setShowForgot(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={fpLoading}>{fpLoading ? "Resetting..." : "Reset Password"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
