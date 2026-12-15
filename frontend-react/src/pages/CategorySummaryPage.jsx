import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import ParticleLoader from "../components/ParticleLoader";
import { API_BASE, apiFetch, getAuth } from "../api";

const CATEGORY_META = {
  journal: { key: "Journal", label: "Journal", totalLabel: "Total Journals" },
  conference: { key: "Conference", label: "Conference", totalLabel: "Total Conferences" },
  book: { key: "Book Publication", label: "Book Publication", totalLabel: "Total Books" },
  "book-chapter": { key: "Book Chapter", label: "Book Chapter", totalLabel: "Total Book Chapters" },
  patent: { key: "Patent", label: "Patent", totalLabel: "Total Patents" }
};

function computeCategoryStats(categoryKey, records) {
  const total = records.length;
  const submitted = records.filter((r) => r.status === "Submitted").length;
  const accepted = records.filter((r) => r.status === "Accepted").length;
  const published = records.filter((r) => r.status === "Published").length;

  if (categoryKey === "Journal") {
    return {
      total,
      published,
      accepted,
      submitted,
      indexing: [
        { label: "Scopus", value: records.filter((r) => (r.details?.journal?.indexing || []).includes("Scopus")).length },
        { label: "Web of Science (WoS)", value: records.filter((r) => (r.details?.journal?.indexing || []).includes("WoS")).length },
        { label: "SCI", value: records.filter((r) => (r.details?.journal?.indexing || []).includes("SCI")).length },
        { label: "Refereed", value: records.filter((r) => (r.details?.journal?.indexing || []).includes("Refereed")).length }
      ]
    };
  }

  if (categoryKey === "Conference") {
    return {
      total,
      published,
      accepted,
      submitted,
      indexing: [
        { label: "Scopus", value: records.filter((r) => (r.details?.conference?.indexing || []).includes("Scopus")).length },
        { label: "Web of Science (WoS)", value: records.filter((r) => (r.details?.conference?.indexing || []).includes("WoS")).length }
      ]
    };
  }

  if (categoryKey === "Patent") {
    const filed = records.filter(
      (r) => r.details?.patent?.filingDate != null || /filed/i.test(r.details?.patent?.patentStatus || "")
    ).length;
    const patentPublished = records.filter(
      (r) => r.status === "Published" || /published/i.test(r.details?.patent?.patentStatus || "")
    ).length;
    const granted = records.filter((r) => /granted/i.test(r.details?.patent?.patentStatus || "")).length;
    return {
      total,
      filed,
      published: patentPublished,
      granted,
      indexing: []
    };
  }

  return {
    total,
    published,
    accepted,
    submitted,
    indexing: []
  };
}

function StatCard({ label, value, valueColor = "#0f172a", borderTopColor }) {
  return (
    <div
      style={{
        background: "#f8fafc",
        border: "1px solid #e2e8f0",
        ...(borderTopColor ? { borderTop: `3px solid ${borderTopColor}` } : {}),
        borderRadius: 12,
        padding: "10px 14px"
      }}
    >
      <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color: valueColor, marginTop: 2 }}>{value}</div>
    </div>
  );
}

function formatDate(dt) {
  if (!dt) return "-";
  const d = new Date(dt);
  return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString("en-GB");
}

function formatVolIssuePages(d) {
  if (!d) return "-";
  const parts = [];
  if (d.volume || d.number) {
    parts.push(`${d.volume || ""}${d.number ? `(${d.number})` : ""}`);
  }
  if (d.pageNumber) parts.push(`pp. ${d.pageNumber}`);
  return parts.length ? parts.join(", ") : "-";
}

function getStatusBadgeStyle(status) {
  if (status === "Published") {
    return { background: "#dcfce7", color: "#166534" };
  }
  if (status === "Accepted") {
    return { background: "#dbeafe", color: "#1d4ed8" };
  }
  return { background: "#fef3c7", color: "#b45309" };
}

const thStyle = {
  padding: "10px 12px",
  borderBottom: "1px solid #e2e8f0",
  background: "#f8fafc",
  textAlign: "left",
  fontSize: 12,
  fontWeight: 700,
  color: "#475569",
  whiteSpace: "nowrap"
};

const tdStyle = {
  padding: "10px 12px",
  borderBottom: "1px solid #e2e8f0",
  verticalAlign: "top",
  fontSize: 13
};

export default function CategorySummaryPage() {
  const { category: slug } = useParams();
  const navigate = useNavigate();
  const { token, user } = getAuth();

  const meta = CATEGORY_META[slug];

  const [department, setDepartment] = useState("");
  const [records, setRecords] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token || !user) {
      navigate("/login", { replace: true });
      return;
    }
    if (user.role !== "admin") {
      navigate("/home", { replace: true });
      return;
    }
    if (!meta) {
      setError("Invalid research category.");
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadSummary() {
      setLoading(true);
      setError("");
      try {
        const profData = await apiFetch("/staff/profile");
        if (cancelled) return;

        const dept = String(profData?.profile?.department || "").trim();
        if (!dept) {
          throw new Error("Admin department is not configured.");
        }
        setDepartment(dept);

        const params = new URLSearchParams({
          category: meta.key,
          department: dept
        });

        const recData = await apiFetch(`/staff/research/all?${params.toString()}`);
        if (cancelled) return;
        setRecords(recData.records || []);
      } catch (err) {
        if (!cancelled) setError(err.message || "Unable to load category summary.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadSummary();
    return () => {
      cancelled = true;
    };
  }, [meta, navigate, token]);

  async function handleViewProof(recordId) {
    try {
      const res = await fetch(`${API_BASE}/staff/research/${encodeURIComponent(recordId)}/proof`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error("Unable to load proof file.");
      const blob = await res.blob();
      window.open(URL.createObjectURL(blob), "_blank", "noopener");
    } catch (err) {
      alert(err.message);
    }
  }

  const filtered = records.filter((r) => {
    if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = [
        r.titleOfPaper,
        r.staff?.fullName,
        r.staff?.user?.facultyId,
        r.details?.journal?.journalName,
        r.details?.conference?.conferenceName,
        r.details?.book?.publisher,
        r.details?.bookChapter?.bookTitle,
        r.details?.bookChapter?.publisher,
        r.details?.patent?.applicationNumber
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const stats = computeCategoryStats(meta?.key, records);

  return (
    <>
      <Navbar />
      <main className="page-shell">
        <section className="card">
          {/* 1. Category heading */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12, marginBottom: 18 }}>
            <div>
              <h1 style={{ margin: "0 0 4px", fontSize: 24 }}>
                {meta ? `${meta.label} Summary` : "Research Summary"}
              </h1>
              {department && (
                <p style={{ margin: 0, color: "#64748b", fontSize: 13 }}>
                  Department: <b>{department}</b>
                </p>
              )}
            </div>
            <button type="button" className="btn btn-gray" onClick={() => navigate("/home")}>
              ← Back to Overview
            </button>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          {loading ? (
            <ParticleLoader message={`Loading ${meta?.label || "research"} records...`} />
          ) : !error && (
            <>
              {/* 2. Overall category statistics */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12, marginBottom: stats.indexing.length ? 14 : 18 }}>
                <StatCard label={meta.totalLabel} value={stats.total} valueColor="#2563eb" />
                {meta.key === "Patent" ? (
                  <>
                    <StatCard label="Filed" value={stats.filed} valueColor="#b45309" borderTopColor="#F59E0B" />
                    <StatCard label="Published" value={stats.published} valueColor="#15803d" borderTopColor="#22C55E" />
                    <StatCard
                      label="Granted"
                      value={stats.granted > 0 ? stats.granted : "Not Tracked"}
                      valueColor="#64748b"
                      borderTopColor="#94a3b8"
                    />
                  </>
                ) : (
                  <>
                    <StatCard label="Published" value={stats.published} valueColor="#15803d" borderTopColor="#22C55E" />
                    <StatCard label="Accepted" value={stats.accepted} valueColor="#1d4ed8" borderTopColor="#3B82F6" />
                    <StatCard label="Submitted" value={stats.submitted} valueColor="#b45309" borderTopColor="#F59E0B" />
                  </>
                )}
              </div>

              {/* 3. Indexing statistics (where applicable) */}
              {stats.indexing.length > 0 && (
                <div style={{ marginBottom: 18 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", marginBottom: 8 }}>
                    Indexing Statistics
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
                    {stats.indexing.map((idxStat) => (
                      <StatCard key={idxStat.label} label={idxStat.label} value={idxStat.value} />
                    ))}
                  </div>
                </div>
              )}

              {/* 4. Search and status filters */}

              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
                <input
                  type="text"
                  placeholder="Search by title, faculty name, or faculty ID..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ flex: 1, minWidth: 220, padding: 9, borderRadius: 8, border: "1px solid #cbd5e1" }}
                />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  style={{ padding: 9, borderRadius: 8, border: "1px solid #cbd5e1" }}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="Submitted">Submitted</option>
                  <option value="Accepted">Accepted</option>
                  <option value="Published">Published</option>
                </select>
              </div>

              {filtered.length === 0 ? (
                <div style={{ padding: 28, border: "1px dashed #cbd5e1", borderRadius: 12, textAlign: "center", color: "#64748b", fontSize: 14 }}>
                  No {meta.label.toLowerCase()} records found for {department}.
                </div>
              ) : (
                <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 12 }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th style={thStyle}>S.No</th>
                        <th style={thStyle}>Faculty Name</th>
                        <th style={thStyle}>Faculty ID</th>

                        {meta.key === "Journal" && (
                          <>
                            <th style={thStyle}>Title of Paper</th>
                            <th style={thStyle}>Journal Name</th>
                            <th style={thStyle}>Vol / Issue / Pages</th>
                            <th style={thStyle}>ISSN</th>
                            <th style={thStyle}>DOI</th>
                            <th style={thStyle}>Publication Year</th>
                            <th style={thStyle}>Indexing</th>
                            <th style={thStyle}>SDG Goals</th>
                          </>
                        )}

                        {meta.key === "Conference" && (
                          <>
                            <th style={thStyle}>Title of Paper</th>
                            <th style={thStyle}>Conference Name</th>
                            <th style={thStyle}>Vol / Issue / Pages</th>
                            <th style={thStyle}>ISBN</th>
                            <th style={thStyle}>DOI</th>
                            <th style={thStyle}>Publication Year</th>
                            <th style={thStyle}>Indexing</th>
                          </>
                        )}

                        {meta.key === "Book Publication" && (
                          <>
                            <th style={thStyle}>Title of Book</th>
                            <th style={thStyle}>Publisher</th>
                            <th style={thStyle}>ISBN / ISSN</th>
                            <th style={thStyle}>Publication Year</th>
                          </>
                        )}

                        {meta.key === "Book Chapter" && (
                          <>
                            <th style={thStyle}>Title of Chapter</th>
                            <th style={thStyle}>Book Title</th>
                            <th style={thStyle}>Publisher</th>
                            <th style={thStyle}>ISBN / ISSN</th>
                            <th style={thStyle}>Publication Year</th>
                          </>
                        )}

                        {meta.key === "Patent" && (
                          <>
                            <th style={thStyle}>Patent Title</th>
                            <th style={thStyle}>Inventors</th>
                            <th style={thStyle}>Application No.</th>
                            <th style={thStyle}>Filing Date</th>
                            <th style={thStyle}>Publication Date</th>
                            <th style={thStyle}>Patent Status</th>
                          </>
                        )}

                        <th style={thStyle}>Calendar Year</th>
                        <th style={thStyle}>Status</th>
                        <th style={thStyle}>Proof</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((r, idx) => {
                        const badge = getStatusBadgeStyle(r.status);
                        const j = r.details?.journal || {};
                        const c = r.details?.conference || {};
                        const b = r.details?.book || {};
                        const bc = r.details?.bookChapter || {};
                        const p = r.details?.patent || {};

                        return (
                          <tr key={r._id}>
                            <td style={tdStyle}>{idx + 1}</td>
                            <td style={{ ...tdStyle, fontWeight: 600 }}>{r.staff?.fullName || "-"}</td>
                            <td style={tdStyle}>{r.staff?.user?.facultyId || "-"}</td>

                            {meta.key === "Journal" && (
                              <>
                                <td style={tdStyle}>{r.titleOfPaper || "-"}</td>
                                <td style={tdStyle}>{j.journalName || "-"}</td>
                                <td style={tdStyle}>{formatVolIssuePages(j)}</td>
                                <td style={tdStyle}>{j.issn || "-"}</td>
                                <td style={tdStyle}>{j.doi || "-"}</td>
                                <td style={tdStyle}>{j.publicationYear || "-"}</td>
                                <td style={tdStyle}>{(j.indexing || []).join(", ") || "-"}</td>
                                <td style={tdStyle}>{(j.sdgGoals || []).length ? `SDG ${j.sdgGoals.join(", ")}` : "-"}</td>
                              </>
                            )}

                            {meta.key === "Conference" && (
                              <>
                                <td style={tdStyle}>{r.titleOfPaper || "-"}</td>
                                <td style={tdStyle}>{c.conferenceName || "-"}</td>
                                <td style={tdStyle}>{formatVolIssuePages(c)}</td>
                                <td style={tdStyle}>{c.isbn || "-"}</td>
                                <td style={tdStyle}>{c.doi || "-"}</td>
                                <td style={tdStyle}>{c.publicationYear || "-"}</td>
                                <td style={tdStyle}>{(c.indexing || []).join(", ") || "-"}</td>
                              </>
                            )}

                            {meta.key === "Book Publication" && (
                              <>
                                <td style={tdStyle}>{r.titleOfPaper || "-"}</td>
                                <td style={tdStyle}>{b.publisher || "-"}</td>
                                <td style={tdStyle}>{b.isbnIssn || "-"}</td>
                                <td style={tdStyle}>{b.publicationYear || "-"}</td>
                              </>
                            )}

                            {meta.key === "Book Chapter" && (
                              <>
                                <td style={tdStyle}>{r.titleOfPaper || "-"}</td>
                                <td style={tdStyle}>{bc.bookTitle || "-"}</td>
                                <td style={tdStyle}>{bc.publisher || "-"}</td>
                                <td style={tdStyle}>{bc.isbnIssn || "-"}</td>
                                <td style={tdStyle}>{bc.publicationYear || "-"}</td>
                              </>
                            )}

                            {meta.key === "Patent" && (
                              <>
                                <td style={tdStyle}>{r.titleOfPaper || "-"}</td>
                                <td style={tdStyle}>{(p.inventors || []).join(", ") || "-"}</td>
                                <td style={tdStyle}>{p.applicationNumber || "-"}</td>
                                <td style={tdStyle}>{formatDate(p.filingDate)}</td>
                                <td style={tdStyle}>{formatDate(p.publicationDate)}</td>
                                <td style={tdStyle}>{p.patentStatus || "-"}</td>
                              </>
                            )}

                            <td style={{ ...tdStyle, whiteSpace: "nowrap" }}>{r.calendarYear || "-"}</td>
                            <td style={tdStyle}>
                              <span
                                style={{
                                  display: "inline-block",
                                  padding: "3px 9px",
                                  borderRadius: 12,
                                  fontSize: 12,
                                  fontWeight: 700,
                                  ...badge
                                }}
                              >
                                {r.status}
                              </span>
                            </td>
                            <td style={tdStyle}>
                              {r.proof ? (
                                <button
                                  type="button"
                                  className="btn btn-blue"
                                  style={{ padding: "4px 10px", fontSize: 11 }}
                                  onClick={() => handleViewProof(r._id)}
                                >
                                  View Proof
                                </button>
                              ) : (
                                <span style={{ color: "#64748b", fontSize: 12 }}>Not Uploaded</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </>
  );
}
