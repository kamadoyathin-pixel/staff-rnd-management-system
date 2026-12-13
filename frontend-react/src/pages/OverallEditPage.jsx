import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import ParticleLoader from "../components/ParticleLoader";
import { apiFetch, getAuth } from "../api";

const CATEGORIES = [
  { key: "Journal", slug: "journal", label: "Journals" },
  { key: "Conference", slug: "conference", label: "Conferences" },
  { key: "Book Publication", slug: "book", label: "Books" },
  { key: "Book Chapter", slug: "book-chapter", label: "Book Chapters" },
  { key: "Patent", slug: "patent", label: "Patents" }
];

export default function OverallEditPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { token, user } = getAuth();

  const [records, setRecords] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get("category") || "ALL");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ type: "", text: "" });

  async function loadRecords() {
    setLoading(true);
    try {
      const data = await apiFetch("/staff/research");
      const pending = (data.records || []).filter((r) => r.status === "Submitted" || r.status === "Accepted");
      setRecords(pending);
    } catch (err) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!token || !user) {
      navigate("/login", { replace: true });
      return;
    }
    loadRecords();
  }, [navigate, token]);

  function handleEdit(rec) {
    const cat = CATEGORIES.find((c) => c.key === rec.category);
    if (!cat) return;
    if (rec.status === "Submitted") {
      navigate(`/insert/${cat.slug}?id=${encodeURIComponent(rec._id)}`);
    } else if (rec.status === "Accepted") {
      navigate(`/publish/${cat.slug}?id=${encodeURIComponent(rec._id)}`);
    }
  }

  async function handleRemove(rec) {
    if (!window.confirm(`Are you sure you want to remove "${rec.titleOfPaper}"?`)) return;
    setMsg({ type: "", text: "" });
    try {
      await apiFetch(`/staff/research/${encodeURIComponent(rec._id)}`, { method: "DELETE" });
      setMsg({ type: "success", text: "Research record removed successfully." });
      await loadRecords();
    } catch (err) {
      setMsg({ type: "error", text: err.message });
    }
  }

  const activeCategories = categoryFilter === "ALL" ? CATEGORIES : CATEGORIES.filter((c) => c.key === categoryFilter);

  return (
    <>
      <Navbar />
      <main className="page-shell" style={{ width: "min(1050px, calc(100% - 36px))" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 14, marginBottom: 18 }}>
          <div>
            <h1 style={{ margin: "0 0 6px", fontSize: 28 }}>Edit Research Records</h1>
            <p style={{ margin: 0, color: "#64748b", fontSize: 14 }}>
              Manage Submitted and Accepted records. Edit Submitted to mark Accepted, or Edit Accepted to complete publication.
            </p>
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            style={{ padding: "9px 14px", borderRadius: 30, border: "1px solid #cbd5e1", fontWeight: 600 }}
          >
            <option value="ALL">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>{c.key}</option>
            ))}
          </select>
        </div>

        {msg.text && <div className={`alert ${msg.type === "error" ? "alert-error" : "alert-success"}`}>{msg.text}</div>}

        <section className="card">
          {loading ? (
            <ParticleLoader message="Loading your research records..." />
          ) : (
            activeCategories.map((cat) => {
              const catRecs = records.filter((r) => r.category === cat.key);
              return (
                <div key={cat.key} style={{ padding: "16px 0", borderBottom: "1px solid #e2e8f0" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <h3 style={{ margin: 0, fontSize: 17 }}>{cat.label}</h3>
                    <span style={{ padding: "3px 10px", borderRadius: 20, background: "#fff1eb", color: "#b45336", fontSize: 12, fontWeight: 700 }}>
                      {catRecs.length}
                    </span>
                  </div>

                  {catRecs.length === 0 ? (
                    <p style={{ margin: 0, padding: 12, border: "1px dashed #cbd5e1", borderRadius: 8, color: "#64748b", fontSize: 13, textAlign: "center" }}>
                      No Submitted or Accepted records in this category.
                    </p>
                  ) : (
                    <div style={{ display: "grid", gap: 8 }}>
                      {catRecs.map((rec, idx) => (
                        <div
                          key={rec._id}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: 12,
                            padding: "12px 14px",
                            background: "#f8fafc",
                            border: "1px solid #e2e8f0",
                            borderRadius: 10
                          }}
                        >
                          <div style={{ minWidth: 200, flex: 1 }}>
                            <div style={{ fontWeight: 600, fontSize: 14 }}>{idx + 1}. {rec.titleOfPaper}</div>
                            <div style={{ fontSize: 12, color: "#64748b", marginTop: 4, display: "flex", gap: 12, flexWrap: "wrap" }}>
                              <span>Calendar Year: {rec.calendarYear}</span>
                              <span
                                style={{
                                  padding: "2px 8px",
                                  borderRadius: 12,
                                  fontWeight: 700,
                                  background: rec.status === "Accepted" ? "#dbeafe" : "#fef3c7",
                                  color: rec.status === "Accepted" ? "#1d4ed8" : "#b45309"
                                }}
                              >
                                {rec.status}
                              </span>
                            </div>
                          </div>
                          <div style={{ display: "flex", gap: 8 }}>
                            <button type="button" className="btn btn-blue" onClick={() => handleEdit(rec)}>Edit</button>
                            <button type="button" className="btn btn-danger" onClick={() => handleRemove(rec)}>Remove</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      </main>
    </>
  );
}
