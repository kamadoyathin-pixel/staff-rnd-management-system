import { useCallback, useEffect, useRef, useState } from "react";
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

const ADMIN_CATEGORIES = [
  { key: "Journal", slug: "journal", label: "Journal" },
  { key: "Conference", slug: "conference", label: "Conference" },
  {
    key: "Book/Book Chapter",
    slug: "book-chapter",
    label: "Book/Book Chapter",
    mergeKeys: ["Book Publication", "Book Chapter"]
  },
  { key: "Patent", slug: "patent", label: "Patent" }
];

const POLL_INTERVAL_MS = 10000;

function createEmptyCounts() {
  const empty = {};
  CATEGORIES.forEach((c) => {
    empty[c.key] = { submitted: 0, accepted: 0, published: 0 };
  });
  return empty;
}

function buildStaffCounts(records) {
  const nextCounts = createEmptyCounts();
  records.forEach((r) => {
    const bucket = nextCounts[r.category];
    if (!bucket) return;
    const st = String(r.status || "").toLowerCase();
    if (st === "submitted" || st === "accepted" || st === "published") {
      bucket[st]++;
    }
  });
  return nextCounts;
}

function buildAdminCounts(categoryMap) {
  const nextCounts = {};
  ADMIN_CATEGORIES.forEach((c) => {
    const keys = c.mergeKeys || [c.key];
    nextCounts[c.key] = keys.reduce(
      (acc, k) => {
        const entry = categoryMap?.[k];
        if (entry) {
          acc.submitted += Number(entry.submitted) || 0;
          acc.accepted += Number(entry.accepted) || 0;
          acc.published += Number(entry.published) || 0;
        }
        return acc;
      },
      { submitted: 0, accepted: 0, published: 0 }
    );
  });
  return nextCounts;
}

export default function HomePage() {
  const navigate = useNavigate();
  const { token, user } = getAuth();
  const isAdmin = user?.role === "admin";

  const [profile, setProfile] = useState(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [counts, setCounts] = useState({});
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshError, setRefreshError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refreshAdminAnalytics = useCallback(async () => {
    if (!isAdmin || !token || inFlightRef.current) return;
    inFlightRef.current = true;
    if (mountedRef.current) setRefreshing(true);

    try {
      const analyticsData = await apiFetch("/staff/research/analytics");
      if (!mountedRef.current) return;
      setCounts(buildAdminCounts(analyticsData.categories));
      setAnalytics({
        overall: analyticsData.overall || {
          totalStaff: 0,
          totalRecords: 0,
          submitted: 0,
          accepted: 0,
          published: 0
        },
        generatedAt: analyticsData.generatedAt || ""
      });
      setRefreshError("");
    } catch (err) {
      if (mountedRef.current) {
        setRefreshError(err.message || "Unable to refresh analytics.");
      }
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) setRefreshing(false);
    }
  }, [isAdmin, token]);

  useEffect(() => {
    if (!token || !user) {
      navigate("/login", { replace: true });
      return;
    }

    let cancelled = false;
    let createdObjectUrl = "";

    async function load() {
      inFlightRef.current = true;
      try {
        const dataEndpoint = isAdmin ? "/staff/research/analytics" : "/staff/research";
        const [profData, resData] = await Promise.all([
          apiFetch("/staff/profile"),
          apiFetch(dataEndpoint)
        ]);

        if (cancelled) return;
        const p = profData.profile;
        setProfile(p);

        if (isAdmin) {
          setCounts(buildAdminCounts(resData.categories));
          setAnalytics({
            overall: resData.overall || {
              totalStaff: 0,
              totalRecords: 0,
              submitted: 0,
              accepted: 0,
              published: 0
            },
            generatedAt: resData.generatedAt || ""
          });
          setRefreshError("");
        } else {
          setCounts(buildStaffCounts(resData.records || []));
        }

        if (p?.hasProfilePhoto) {
          fetch(`${API_BASE}/staff/profile/photo`, {
            headers: { Authorization: `Bearer ${token}` }
          })
            .then((res) => (res.ok ? res.blob() : null))
            .then((blob) => {
              if (blob && !cancelled) {
                createdObjectUrl = URL.createObjectURL(blob);
                setPhotoUrl(createdObjectUrl);
              }
            })
            .catch(() => {});
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        inFlightRef.current = false;
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [isAdmin, navigate, token]);

  useEffect(() => {
    if (!isAdmin || !token || !user) return;

    const intervalId = setInterval(() => {
      refreshAdminAnalytics();
    }, POLL_INTERVAL_MS);

    return () => {
      clearInterval(intervalId);
    };
  }, [isAdmin, token, refreshAdminAnalytics]);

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
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Department</div>
                  <div style={{ fontWeight: 600 }}>{profile?.department || "-"}</div>
                </div>
                {!isAdmin && (
                  <>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                        Designation
                      </div>
                      <div style={{ fontWeight: 600 }}>{profile?.designation || "-"}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Qualification</div>
                      <div style={{ fontWeight: 600 }}>{profile?.qualification || "-"}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Experience</div>
                      <div style={{ fontWeight: 600 }}>{profile?.experience ?? "-"} Years</div>
                    </div>
                  </>
                )}
              </div>
            </section>

            {/* Research Overview */}
            <section className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12, marginBottom: 18 }}>
                <div>
                  <h2 style={{ margin: "0 0 4px", fontSize: 22 }}>
                    {isAdmin ? "Department Research Overview" : "Research Overview"}
                  </h2>
                  {!isAdmin && (
                    <p style={{ margin: 0, color: "#64748b", fontSize: 13 }}>
                      Manage your research publications and achievements.
                    </p>
                  )}
                </div>

                {isAdmin && (
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <span style={{ fontSize: 12, color: "#64748b" }}>
                      {analytics?.generatedAt
                        ? `Updated ${new Date(analytics.generatedAt).toLocaleTimeString()} · Auto-refresh 10s`
                        : "Auto-refresh 10s"}
                    </span>
                    <button
                      type="button"
                      className="btn btn-gray"
                      style={{ padding: "6px 12px", fontSize: 12 }}
                      onClick={refreshAdminAnalytics}
                      disabled={refreshing}
                    >
                      {refreshing ? "Refreshing..." : "Refresh"}
                    </button>
                  </div>
                )}
              </div>

              {isAdmin && refreshError && (
                <div className="alert alert-error">{refreshError}</div>
              )}

              {isAdmin && analytics && (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 12, marginBottom: 18 }}>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: "12px 14px" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Total Staff</div>
                      <div style={{ fontSize: 22, fontWeight: 700, color: "#0f172a", marginTop: 4 }}>{analytics.overall.totalStaff}</div>
                    </div>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: "12px 14px" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Total Records</div>
                      <div style={{ fontSize: 22, fontWeight: 700, color: "#2563eb", marginTop: 4 }}>{analytics.overall.totalRecords}</div>
                    </div>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderTop: "3px solid #F59E0B", borderRadius: 12, padding: "12px 14px" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Submitted</div>
                      <div style={{ fontSize: 22, fontWeight: 700, color: "#b45309", marginTop: 4 }}>{analytics.overall.submitted}</div>
                    </div>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderTop: "3px solid #3B82F6", borderRadius: 12, padding: "12px 14px" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Accepted</div>
                      <div style={{ fontSize: 22, fontWeight: 700, color: "#1d4ed8", marginTop: 4 }}>{analytics.overall.accepted}</div>
                    </div>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderTop: "3px solid #22C55E", borderRadius: 12, padding: "12px 14px" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Published</div>
                      <div style={{ fontSize: 22, fontWeight: 700, color: "#15803d", marginTop: 4 }}>{analytics.overall.published}</div>
                    </div>
                  </div>

                  {analytics.overall.totalRecords === 0 && (
                    <div style={{ padding: "10px 14px", marginBottom: 16, borderRadius: 10, border: "1px dashed #cbd5e1", color: "#64748b", fontSize: 13, textAlign: "center" }}>
                      No research records found in the database yet.
                    </div>
                  )}
                </>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 16 }}>
                {(isAdmin ? ADMIN_CATEGORIES : CATEGORIES).map((cat) => {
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
                        {isAdmin ? (
                          <button
                            type="button"
                            className="btn btn-blue"
                            style={{ flex: 1 }}
                            onClick={() => navigate(`/summary/${cat.slug}`)}
                          >
                            Summary
                          </button>
                        ) : (
                          <>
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
                          </>
                        )}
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
