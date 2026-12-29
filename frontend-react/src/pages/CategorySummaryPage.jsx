import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
} from "chart.js";
import { Bar } from "react-chartjs-2";
import Navbar from "../components/Navbar";
import ParticleLoader from "../components/ParticleLoader";
import { apiFetch, getAuth, getRecordPubMonthYear } from "../api";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const START_YEAR = 2022;
const INDEXING_KEYS = ["Scopus", "WoS", "SCI", "Refereed"];

const CATEGORY_META = {
  journal: { key: "Journal", label: "Journal", totalLabel: "Total Journals", detailKey: "journal" },
  conference: { key: "Conference", label: "Conference", totalLabel: "Total Conferences", detailKey: "conference" },
  book: { key: "Book Publication", label: "Book Publication", totalLabel: "Total Books", detailKey: "book" },
  "book-chapter": { key: "Book Chapter", label: "Book Chapter", totalLabel: "Total Book Chapters", detailKey: "bookChapter" },
  patent: { key: "Patent", label: "Patent", totalLabel: "Total Patents", detailKey: "patent" }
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

function computeYearWiseIndexing(detailKey, records) {
  const presentYear = new Date().getFullYear();
  const minYear = Math.min(START_YEAR, presentYear);
  const yearsDesc = [];
  for (let y = presentYear; y >= minYear; y -= 1) {
    yearsDesc.push(y);
  }

  const byYear = {};
  yearsDesc.forEach((y) => {
    byYear[y] = { year: y, Scopus: 0, WoS: 0, SCI: 0, Refereed: 0, total: 0 };
  });

  records.forEach((r) => {
    const { year } = getRecordPubMonthYear(r);
    if (!byYear[year]) return;
    const indexing = r.details?.[detailKey]?.indexing;
    if (!Array.isArray(indexing)) return;

    INDEXING_KEYS.forEach((idxKey) => {
      if (indexing.includes(idxKey)) {
        byYear[year][idxKey] += 1;
        byYear[year].total += 1;
      }
    });
  });

  return yearsDesc.map((y) => byYear[y]);
}

function formatCountCell(val) {
  return val > 0 ? val : "-";
}

const thStyle = {
  padding: "10px 14px",
  borderBottom: "1px solid #e2e8f0",
  background: "#f8fafc",
  textAlign: "center",
  fontSize: 12,
  fontWeight: 700,
  color: "#475569",
  textTransform: "uppercase",
  whiteSpace: "nowrap"
};

const tdStyle = {
  padding: "10px 14px",
  borderBottom: "1px solid #e2e8f0",
  textAlign: "center",
  fontSize: 14,
  color: "#0f172a"
};

export default function CategorySummaryPage() {
  const { category: slug } = useParams();
  const navigate = useNavigate();
  const { token, user } = getAuth();

  const meta = CATEGORY_META[slug];

  const [department, setDepartment] = useState("");
  const [records, setRecords] = useState([]);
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

  const stats = computeCategoryStats(meta?.key, records);

  const yearRows = useMemo(
    () => computeYearWiseIndexing(meta?.detailKey, records),
    [meta?.detailKey, records]
  );

  const chartData = useMemo(() => {
    const ascRows = [...yearRows].reverse();
    return {
      labels: ascRows.map((row) => String(row.year)),
      datasets: [
        {
          label: "Scopus",
          data: ascRows.map((row) => row.Scopus),
          backgroundColor: "#2563eb",
          borderRadius: 4
        },
        {
          label: "WoS",
          data: ascRows.map((row) => row.WoS),
          backgroundColor: "#16a34a",
          borderRadius: 4
        },
        {
          label: "SCI",
          data: ascRows.map((row) => row.SCI),
          backgroundColor: "#f59e0b",
          borderRadius: 4
        },
        {
          label: "Refereed",
          data: ascRows.map((row) => row.Refereed),
          backgroundColor: "#8b5cf6",
          borderRadius: 4
        }
      ]
    };
  }, [yearRows]);

  const chartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "top" },
        title: {
          display: true,
          text: `${meta?.label || "Publication"} Indexing Trends (${START_YEAR} - ${new Date().getFullYear()})`,
          font: { size: 15, weight: "bold" },
          color: "#0f172a"
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0 }
        }
      }
    }),
    [meta?.label]
  );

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

              {/* 4. Year-wise indexing summary table */}
              <div style={{ marginTop: 22 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a", marginBottom: 10 }}>
                  Year-wise Indexing Summary ({START_YEAR} – {new Date().getFullYear()})
                </div>
                <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 12 }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th style={thStyle}>Year</th>
                        <th style={thStyle}>Scopus</th>
                        <th style={thStyle}>WoS</th>
                        <th style={thStyle}>SCI</th>
                        <th style={thStyle}>Refereed</th>
                        <th style={thStyle}>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {yearRows.map((row) => (
                        <tr key={row.year}>
                          <td style={{ ...tdStyle, fontWeight: 700 }}>{row.year}</td>
                          <td style={tdStyle}>{formatCountCell(row.Scopus)}</td>
                          <td style={tdStyle}>{formatCountCell(row.WoS)}</td>
                          <td style={tdStyle}>{formatCountCell(row.SCI)}</td>
                          <td style={tdStyle}>{formatCountCell(row.Refereed)}</td>
                          <td style={{ ...tdStyle, fontWeight: 700 }}>{formatCountCell(row.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 5. Bar chart (2022 to present) */}
              <div
                style={{
                  marginTop: 24,
                  padding: 18,
                  border: "1px solid #e2e8f0",
                  borderRadius: 12,
                  background: "#ffffff"
                }}
              >
                <div style={{ height: 340 }}>
                  <Bar data={chartData} options={chartOptions} />
                </div>
              </div>
            </>
          )}
        </section>
      </main>
    </>
  );
}
