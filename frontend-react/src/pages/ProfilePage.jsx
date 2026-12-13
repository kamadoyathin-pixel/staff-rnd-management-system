import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import ParticleLoader from "../components/ParticleLoader";
import { API_BASE, apiFetch, clearAuth, getAuth } from "../api";

export default function ProfilePage() {
  const navigate = useNavigate();
  const { token, user } = getAuth();
  const isAdmin = user?.role === "admin";

  const [profile, setProfile] = useState(null);
  const [designation, setDesignation] = useState("");
  const [qualification, setQualification] = useState("");
  const [experience, setExperience] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoFile, setPhotoFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  async function loadPhoto() {
    try {
      const res = await fetch(`${API_BASE}/staff/profile/photo`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const blob = await res.blob();
        setPhotoUrl(URL.createObjectURL(blob));
      }
    } catch {}
  }

  useEffect(() => {
    if (!token || !user) {
      navigate("/login", { replace: true });
      return;
    }
    apiFetch("/staff/profile")
      .then((data) => {
        const p = data.profile;
        setProfile(p);
        setDesignation(p.designation || "");
        setQualification(p.qualification || "");
        setExperience(p.experience ?? "");
        if (p.hasProfilePhoto) loadPhoto();
      })
      .catch((err) => setMsg({ type: "error", text: err.message }))
      .finally(() => setLoading(false));
  }, [navigate, token]);

  async function handleSave(e) {
    e.preventDefault();
    setMsg({ type: "", text: "" });
    const expNum = Number(experience);
    if (!designation.trim() || !qualification.trim() || !Number.isFinite(expNum) || expNum < 0) {
      setMsg({ type: "error", text: "Please enter valid details." });
      return;
    }
    setSaving(true);
    try {
      await apiFetch("/staff/profile", {
        method: "PUT",
        body: JSON.stringify({
          designation: designation.trim(),
          qualification: qualification.trim(),
          experience: expNum
        })
      });
      setMsg({ type: "success", text: "Profile updated successfully." });
    } catch (err) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function handlePhotoUpload() {
    setMsg({ type: "", text: "" });
    if (!photoFile) {
      setMsg({ type: "error", text: "Please select an image file first." });
      return;
    }
    if (photoFile.size > 5 * 1024 * 1024) {
      setMsg({ type: "error", text: "Profile photo must not exceed 5 MB." });
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("photo", photoFile);
      await apiFetch("/staff/profile/photo", { method: "POST", body: fd });
      setPhotoFile(null);
      await loadPhoto();
      setMsg({ type: "success", text: "Profile photo updated successfully." });
    } catch (err) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setUploading(false);
    }
  }

  function handleLogout() {
    clearAuth();
    navigate("/login", { replace: true });
  }

  return (
    <>
      <Navbar />
      <main className="page-shell" style={{ width: "min(820px, calc(100% - 36px))" }}>
        <section className="card">
          {loading ? (
            <ParticleLoader message="Loading profile..." />
          ) : (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, paddingBottom: 16, marginBottom: 20, borderBottom: "1px solid #e2e8f0" }}>
                <div>
                  <h1 style={{ margin: "0 0 4px", fontSize: 24 }}>My Profile</h1>
                  <p style={{ margin: 0, color: "#64748b", fontSize: 13 }}>
                    Update your {isAdmin ? "responsibility" : "designation"}, qualification, experience, or profile photo.
                  </p>
                </div>
                <button type="button" className="btn btn-danger" onClick={handleLogout}>
                  Logout
                </button>
              </div>

              {msg.text && <div className={`alert ${msg.type === "error" ? "alert-error" : "alert-success"}`}>{msg.text}</div>}

              <div style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap", padding: 16, marginBottom: 22, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 14 }}>
                <div style={{ width: 112, height: 112, borderRadius: "50%", overflow: "hidden", border: "3px solid #f2c3b3", background: "#fff7f3", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {photoUrl ? (
                    <img src={photoUrl} alt="Profile" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#c27860" strokeWidth="1.6">
                      <circle cx="12" cy="8" r="4" />
                      <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
                    </svg>
                  )}
                </div>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>Profile Photo</h3>
                  <p style={{ margin: "0 0 10px", fontSize: 12, color: "#64748b" }}>JPG, PNG, or WebP (max 5 MB).</p>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    <input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={(e) => setPhotoFile(e.target.files[0] || null)} />
                    <button type="button" className="btn btn-blue" onClick={handlePhotoUpload} disabled={uploading}>
                      {uploading ? "Uploading..." : "Upload Photo"}
                    </button>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSave} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16 }}>
                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 5 }}>FACULTY ID</label>
                  <input type="text" value={profile?.facultyId || ""} readOnly style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1", background: "#f1f5f9" }} />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 5 }}>EMAIL</label>
                  <input type="text" value={profile?.email || ""} readOnly style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1", background: "#f1f5f9" }} />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 5 }}>FULL NAME</label>
                  <input type="text" value={profile?.fullName || ""} readOnly style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1", background: "#f1f5f9" }} />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 5 }}>DEPARTMENT</label>
                  <input type="text" value={profile?.department || ""} readOnly style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1", background: "#f1f5f9" }} />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 5 }}>
                    {isAdmin ? "RESPONSIBILITY (EDITABLE)" : "DESIGNATION (EDITABLE)"}
                  </label>
                  <input type="text" value={designation} onChange={(e) => setDesignation(e.target.value)} required style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 5 }}>QUALIFICATION (EDITABLE)</label>
                  <input type="text" value={qualification} onChange={(e) => setQualification(e.target.value)} required style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 5 }}>EXPERIENCE IN YEARS (EDITABLE)</label>
                  <input type="number" min="0" step="0.5" value={experience} onChange={(e) => setExperience(e.target.value)} required style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
                </div>
                <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </main>
    </>
  );
}
