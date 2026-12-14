import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Chart as ChartJS, ArcElement, Tooltip } from "chart.js";
import { Doughnut } from "react-chartjs-2";
import Navbar from "../components/Navbar";
import ParticleLoader from "../components/ParticleLoader";
import { API_BASE, apiFetch, getAuth } from "../api";

ChartJS.register(ArcElement, Tooltip);

const CATEGORIES = [
  { key: "Journal", slug: "journal", label: "Journal" },
  { key: "Conference", slug: "conference", label: "Conference" },
  { key: "Book Publication", slug: "book", label: "Book" },
  { key: "Book Chapter", slug: "book-chapter", label: "Book Chapter" },
  { key: "Patent", slug: "patent", label: "Patent" }
];

export default function HomePage() {
  const navigate = useNavigate();
  const { token, user } = getAuth();
  const isAdmin = user?.role === "admin";

  const [profile, setProfile] = useState(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token || !user) {
      navigate("/login", { replace: true });
      return;
    }

    let cancelled = false;

    async function load() {
      try {
        // Item 7: Admin home graph shows all staff records in the department
        const recordsEndpoint = isAdmin ? "/staff/research/all" : "/staff/research";
        const [profData, recData] = await Promise.all([
          apiFetch("/staff/profile"),
          apiFetch(recordsEndpoint)
        ]);

        if (cancelled) return;
        const p = profData.profile;
        setProfile(p);

        const nextCounts = {};
        CATEGORIES.forEach((c) => {
          nextCounts[c.key] = { submitted: 0, accepted: 0, published: 0 };
        });

        const recs = recData.records || [];
        console.log("ADMIN DEPARTMENT:", p?.department);
        console.log("TOTAL RECORDS FROM BACKEND:", recs.length);

        console.table(
          recs.map((r) => ({
            title: r.titleOfPaper,
            category: r.category,
            status: r.status,
            staffDepartment: r.staff?.department,
            adminDepartment: p?.department,
            departmentMatch:
              String(r.staff?.department || "").trim().toLowerCase() ===
              String(p?.department || "").trim().toLowerCase()
          }))
        );
        recs.forEach((r) => {
          if (isAdmin && p?.department && r.staff?.department && r.staff.department !== p.department) {
            return;
          }
          const bucket = nextCounts[r.category];
          if (!bucket) return;
          const st = String(r.status || "").toLowerCase();
          if (st === "submitted" || st === "accepted" || st === "published") {
            bucket[st]++;
          }
        });
        setCounts(nextCounts);

        if (p?.hasProfilePhoto) {
          fetch(`${API_BASE}/staff/profile/photo`, {
            headers: { Authorization: `Bearer ${token}` }
          })
            .then((res) => (res.ok ? res.blob() : null))
            .then((blob) => {
              if (blob && !cancelled) setPhotoUrl(URL.createObjectURL(blob));
            })
            .catch(() => {});
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [isAdmin, navigate, token]);

  return (
    <>
      <Navbar />
      <main className="page-shell">
        {loading ? (
          <div className="card">
            <ParticleLoader message="Loading your dashboard..." />
          </div>
        ) : error ? (
          <div className="alert alert-error">{error}</div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(250px, 0.78fr) minmax(0, 2fr)", gap: 22, alignItems: "start" }}>
            {/* Faculty Profile Card */}
            <section className="card">
              <h2 style={{ margin: "0 0 10px", fontSize: 20 }}>Faculty Profile</h2>
              <hr style={{ border: "none", borderTop: "1px solid #e2e8f0", marginBottom: 16 }} />

              <div
                style={{
                  width: 112,
                  height: 112,
                  margin: "0 auto 18px",
                  borderRadius: "50%",
                  overflow: "hidden",
                  border: "3px solid #f2c3b3",
                  background: "#fff7f3",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}
              >
                {photoUrl ? (
                  <img src={photoUrl} alt="Profile" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#c27860" strokeWidth="1.6">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
                  </svg>
                )}
              </div>

              <div style={{ display: "grid", gap: 14 }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Faculty ID</div>
                  <div style={{ fontWeight: 600 }}>{profile?.facultyId || "-"}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Faculty Name</div>
                  <div style={{ fontWeight: 600 }}>{profile?.fullName || "-"}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                    {isAdmin ? "Responsibility" : "Designation"}
                  </div>
                  <div style={{ fontWeight: 600 }}>{profile?.designation || "-"}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Department</div>
                  <div style={{ fontWeight: 600 }}>{profile?.department || "-"}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Qualification</div>
                  <div style={{ fontWeight: 600 }}>{profile?.qualification || "-"}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Experience</div>
                  <div style={{ fontWeight: 600 }}>{profile?.experience ?? "-"} Years</div>
                </div>
              </div>
            </section>

            {/* Research Overview */}
            <section className="card">
              <div style={{ marginBottom: 18 }}>
                <h2 style={{ margin: "0 0 4px", fontSize: 22 }}>
                  {isAdmin ? "Department Research Overview" : "Research Overview"}
                </h2>
                <p style={{ margin: 0, color: "#64748b", fontSize: 13 }}>
                  {isAdmin
                    ? `Showing all staff research records in ${profile?.department || "the department"}.`
                    : "Manage your research publications and achievements."}
                </p>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 16 }}>
                {CATEGORIES.map((cat) => {
                  const c = counts[cat.key] || { submitted: 0, accepted: 0, published: 0 };
                  const total = c.submitted + c.accepted + c.published;

                  const chartData = {
                    labels: total === 0 ? ["No Records"] : ["Submitted", "Accepted", "Published"],
                    datasets: [
                      {
                        data: total === 0 ? [1] : [c.submitted, c.accepted, c.published],
                        backgroundColor: total === 0 ? ["#e2e8f0"] : ["#F59E0B", "#3B82F6", "#22C55E"],
                        borderWidth: 0,
                        borderRadius: total === 0 ? 0 : 6,
                        spacing: total === 0 ? 0 : 3
                      }
                    ]
                  };

                  const chartOptions = {
                    responsive: true,
                    maintainAspectRatio: false,
                    rotation: -90,
                    circumference: 180,
                    cutout: "70%",
                    plugins: { legend: { display: false }, tooltip: { enabled: total > 0 } }
                  };

                  return (
                    <div
                      key={cat.key}
                      style={{
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: 14,
                        padding: 16,
                        display: "flex",
                        flexDirection: "column"
                      }}
                    >
                      <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>{cat.label}</h3>
                      <div style={{ color: "#2563eb", fontSize: 26, fontWeight: 700, lineHeight: 1.1 }}>{total}</div>
                      <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", marginBottom: 8 }}>
                        Total Records
                      </div>

                      <div style={{ width: "min(100%, 165px)", height: 92, margin: "4px auto 12px" }}>
                        <Doughnut data={chartData} options={chartOptions} />
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, marginBottom: 14, textAlign: "center", fontSize: 11 }}>
                        <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderTop: "3px solid #F59E0B", borderRadius: 8, padding: "5px 2px" }}>
                          <div>Submitted</div>
                          <b>{c.submitted}</b>
                        </div>
                        <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderTop: "3px solid #3B82F6", borderRadius: 8, padding: "5px 2px" }}>
                          <div>Accepted</div>
                          <b>{c.accepted}</b>
                        </div>
                        <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderTop: "3px solid #22C55E", borderRadius: 8, padding: "5px 2px" }}>
                          <div>Published</div>
                          <b>{c.published}</b>
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: 8, marginTop: "auto" }}>
                        <button
                          type="button"
                          className="btn btn-blue"
                          style={{ flex: 1 }}
                          onClick={() => navigate(`/insert/${cat.slug}`)}
                        >
                          + Add
                        </button>
                        <button
                          type="button"
                          className="btn btn-gray"
                          style={{ flex: 1 }}
                          onClick={() => navigate(`/edit?category=${encodeURIComponent(cat.key)}`)}
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </main>
    </>
  );
}
