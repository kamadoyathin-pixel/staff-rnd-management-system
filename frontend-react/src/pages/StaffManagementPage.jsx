import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import ParticleLoader from "../components/ParticleLoader";
import { apiFetch, getAuth } from "../api";
const DEPARTMENT = "Computer Science and Engineering (Cyber Security)";

export default function StaffManagementPage() {
  const navigate = useNavigate();
  const { token, user } = getAuth();

  const [staffList, setStaffList] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState("");
  const [form, setForm] = useState({
    facultyId: "",
    email: "",
    password: "",
    fullName: "",
    department: DEPARTMENT,
    designation: "",
    qualification: "",
    experience: ""
  });

  async function loadStaff() {
    setLoading(true);
    try {
      const data = await apiFetch("/staff");
      setStaffList(data.staff || []);
    } catch (err) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!token || !user || user.role !== "admin") {
      navigate("/home", { replace: true });
      return;
    }
    loadStaff();
  }, [navigate, token]);

  function openAdd() {
    setEditId("");
    setForm({
      facultyId: "",
      email: "",
      password: "",
      fullName: "",
      department: DEPARTMENT,
      designation: "",
      qualification: "",
      experience: ""
    });
    setShowModal(true);
  }

  function openEdit(s) {
    setEditId(s._id);
    setForm({
      facultyId: s.user?.facultyId || "",
      email: s.user?.email || "",
      password: "",
      fullName: s.fullName || "",
      department: s.department || "",
      designation: s.designation || "",
      qualification: s.qualification || "",
      experience: s.experience ?? 0
    });
    setShowModal(true);
  }

  async function toggleStatus(s, nextActive) {
    if (!window.confirm(`Are you sure you want to ${nextActive ? "activate" : "disable"} ${s.fullName}?`)) return;
    setMsg({ type: "", text: "" });
    try {
      const data = await apiFetch(`/staff/${encodeURIComponent(s._id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: nextActive })
      });
      setMsg({ type: "success", text: data.message });
      await loadStaff();
    } catch (err) {
      setMsg({ type: "error", text: err.message });
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setMsg({ type: "", text: "" });
    const payload = {
      facultyId: form.facultyId.trim(),
      email: form.email.trim(),
      fullName: form.fullName.trim(),
      department: form.department.trim(),
      designation: form.designation.trim(),
      qualification: form.qualification.trim(),
      experience: Number(form.experience)
    };
    if (!editId) payload.password = form.password;

    try {
      if (editId) {
        await apiFetch(`/staff/${encodeURIComponent(editId)}`, { method: "PUT", body: JSON.stringify(payload) });
        setMsg({ type: "success", text: "Staff updated successfully." });
      } else {
        await apiFetch("/staff", { method: "POST", body: JSON.stringify(payload) });
        setMsg({ type: "success", text: "Staff created successfully." });
      }
      setShowModal(false);
      await loadStaff();
    } catch (err) {
      alert(err.message);
    }
  }

  const filtered = staffList.filter((s) => {
    const active = Boolean(s.user?.isActive);
    if (statusFilter === "ACTIVE" && !active) return false;
    if (statusFilter === "INACTIVE" && active) return false;
    if (search.trim()) {
      const hay = `${s.user?.facultyId || ""} ${s.fullName || ""} ${s.user?.email || ""} ${s.department || ""}`.toLowerCase();
      if (!hay.includes(search.trim().toLowerCase())) return false;
    }
    return true;
  });

  return (
    <>
      <Navbar />
      <main className="page-shell">
        <section className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 18 }}>
            <div>
              <h1 style={{ margin: "0 0 4px", fontSize: 24 }}>Staff Management (Admin)</h1>
              <p style={{ margin: 0, color: "#64748b", fontSize: 13 }}>View, add, edit, and enable or disable faculty accounts.</p>
            </div>
            <button type="button" className="btn btn-blue" onClick={openAdd}>+ Add Staff</button>
          </div>

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
            <input type="text" placeholder="Search Faculty ID, Name, Email, or Dept..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ flex: 1, minWidth: 220, padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }}>
              <option value="ALL">All Accounts</option>
              <option value="ACTIVE">Active Only</option>
              <option value="INACTIVE">Disabled Only</option>
            </select>
          </div>

          {msg.text && <div className={`alert ${msg.type === "error" ? "alert-error" : "alert-success"}`}>{msg.text}</div>}

          {loading ? (
            <ParticleLoader message="Loading staff accounts..." />
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                <thead>
                  <tr style={{ background: "#f8fafc", textAlign: "left" }}>
                    <th style={{ padding: 10, borderBottom: "1px solid #e2e8f0" }}>Faculty ID</th>
                    <th style={{ padding: 10, borderBottom: "1px solid #e2e8f0" }}>Name</th>
                    <th style={{ padding: 10, borderBottom: "1px solid #e2e8f0" }}>Email</th>
                    <th style={{ padding: 10, borderBottom: "1px solid #e2e8f0" }}>Department</th>
                    <th style={{ padding: 10, borderBottom: "1px solid #e2e8f0" }}>Designation</th>
                    <th style={{ padding: 10, borderBottom: "1px solid #e2e8f0" }}>Status</th>
                    <th style={{ padding: 10, borderBottom: "1px solid #e2e8f0" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => {
                    const active = Boolean(s.user?.isActive);
                    const isAdminAcc = s.user?.role === "admin";
                    return (
                      <tr key={s._id}>
                        <td style={{ padding: 10, borderBottom: "1px solid #e2e8f0" }}>{s.user?.facultyId || "-"}</td>
                        <td style={{ padding: 10, borderBottom: "1px solid #e2e8f0" }}>{s.fullName}</td>
                        <td style={{ padding: 10, borderBottom: "1px solid #e2e8f0" }}>{s.user?.email || "-"}</td>
                        <td style={{ padding: 10, borderBottom: "1px solid #e2e8f0" }}>{s.department}</td>
                        <td style={{ padding: 10, borderBottom: "1px solid #e2e8f0" }}>{s.designation}</td>
                        <td style={{ padding: 10, borderBottom: "1px solid #e2e8f0" }}>
                          <span style={{ padding: "3px 9px", borderRadius: 12, fontSize: 12, fontWeight: 700, background: active ? "#dcfce7" : "#fee2e2", color: active ? "#166534" : "#b91c1c" }}>
                            {active ? "Active" : "Disabled"}
                          </span>
                        </td>
                        <td style={{ padding: 10, borderBottom: "1px solid #e2e8f0" }}>
                          <div style={{ display: "flex", gap: 8 }}>
                            <button type="button" className="btn btn-gray" style={{ padding: "5px 10px", fontSize: 12 }} onClick={() => openEdit(s)}>Edit</button>
                            {!isAdminAcc && (
                              <button
                                type="button"
                                className={`btn ${active ? "btn-danger" : "btn-green"}`}
                                style={{ padding: "5px 10px", fontSize: 12 }}
                                onClick={() => toggleStatus(s, !active)}
                              >
                                {active ? "Disable" : "Activate"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {showModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2000,
            padding: 16
          }}
        >
          <div
            className="card"
            style={{
              width: "min(640px, 100%)",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: 28
            }}
          >
            <div style={{ paddingBottom: 14, marginBottom: 18, borderBottom: "1px solid #e2e8f0" }}>
              <h2 style={{ margin: "0 0 4px", fontSize: 20, color: "#0f172a" }}>
                {editId ? "Edit Faculty / Staff" : "Add New Faculty / Staff"}
              </h2>
              <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
                {editId ? "Update faculty account and profile details." : "Create a new faculty account and profile."}
              </p>
            </div>

            <form
              onSubmit={handleSave}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: 16
              }}
            >
              <div>
                <label
                  htmlFor="staff-faculty-id"
                  style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 6, letterSpacing: "0.03em", textTransform: "uppercase" }}
                >
                  Faculty ID
                </label>
                <input
                  id="staff-faculty-id"
                  type="text"
                  placeholder="e.g. C1666"
                  value={form.facultyId}
                  onChange={(e) => setForm({ ...form, facultyId: e.target.value })}
                  required
                  style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 14 }}
                />
              </div>

              <div>
                <label
                  htmlFor="staff-email"
                  style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 6, letterSpacing: "0.03em", textTransform: "uppercase" }}
                >
                  Email Address
                </label>
                <input
                  id="staff-email"
                  type="email"
                  placeholder="e.g. faculty@kce.ac.in"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                  style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 14 }}
                />
              </div>

              {!editId && (
                <div style={{ gridColumn: "1 / -1" }}>
                  <label
                    htmlFor="staff-password"
                    style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 6, letterSpacing: "0.03em", textTransform: "uppercase" }}
                  >
                    Password
                  </label>
                  <input
                    id="staff-password"
                    type="password"
                    placeholder="Minimum 8 characters"
                    minLength={8}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    required
                    style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 14 }}
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="staff-full-name"
                  style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 6, letterSpacing: "0.03em", textTransform: "uppercase" }}
                >
                  Full Name
                </label>
                <input
                  id="staff-full-name"
                  type="text"
                  placeholder="Full Name"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  required
                  style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 14 }}
                />
              </div>

              <div>
                <label
                  htmlFor="staff-designation"
                  style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 6, letterSpacing: "0.03em", textTransform: "uppercase" }}
                >
                  Designation
                </label>
                <input
                  id="staff-designation"
                  type="text"
                  placeholder="e.g. Assistant Professor"
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  required
                  style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 14 }}
                />
              </div>

              <div>
                <label
                  htmlFor="staff-qualification"
                  style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 6, letterSpacing: "0.03em", textTransform: "uppercase" }}
                >
                  Qualification
                </label>
                <input
                  id="staff-qualification"
                  type="text"
                  placeholder="e.g. Ph.D., M.E."
                  value={form.qualification}
                  onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                  required
                  style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 14 }}
                />
              </div>

              <div>
                <label
                  htmlFor="staff-experience"
                  style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 6, letterSpacing: "0.03em", textTransform: "uppercase" }}
                >
                  Experience (Years)
                </label>
                <input
                  id="staff-experience"
                  type="number"
                  min="0"
                  step="0.5"
                  placeholder="e.g. 5"
                  value={form.experience}
                  onChange={(e) => setForm({ ...form, experience: e.target.value })}
                  required
                  style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 14 }}
                />
              </div>

              <div style={{ gridColumn: "1 / -1" }}>
                <label
                  htmlFor="staff-department"
                  style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 6, letterSpacing: "0.03em", textTransform: "uppercase" }}
                >
                  Department
                </label>
                <select
                  id="staff-department"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  required
                  style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", fontSize: 14 }}
                >
                  <option value={DEPARTMENT}>{DEPARTMENT}</option>
                </select>
              </div>

              <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end", gap: 10, paddingTop: 12, marginTop: 4, borderTop: "1px solid #e2e8f0" }}>
                <button type="button" className="btn btn-gray" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
