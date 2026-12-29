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

const START_AY = 2022;

const CATEGORY_META = {
  journal: { key: "Journal", label: "Journal", totalLabel: "Total Journals", detailKey: "journal" },
  conference: { key: "Conference", label: "Conference", totalLabel: "Total Conferences", detailKey: "conference" },
  book: {
    key: "Book/Book Chapter",
    label: "Book/Book Chapter",
    totalLabel: "Total Books & Chapters",
    isBookCombined: true,
    fetchCategories: ["Book Publication", "Book Chapter"]
  },
  "book-chapter": {
    key: "Book/Book Chapter",
    label: "Book/Book Chapter",
    totalLabel: "Total Books & Chapters",
    isBookCombined: true,
    fetchCategories: ["Book Publication", "Book Chapter"]
  },
  patent: { key: "Patent", label: "Patent", totalLabel: "Total Patents", detailKey: "patent" }
};

const barValueLabelPlugin = {
  id: "barValueLabel",
  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    ctx.save();
    ctx.font = "600 11px sans-serif";
    ctx.fillStyle = "#334155";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";

    chart.data.datasets.forEach((dataset, datasetIndex) => {
      const meta = chart.getDatasetMeta(datasetIndex);
      if (meta.hidden) return;
      meta.data.forEach((bar, index) => {
        const value = dataset.data[index];
        if (value === null || value === undefined) return;
        ctx.fillText(String(value), bar.x, bar.y - 4);
      });
    });
    ctx.restore();
  }
};

function getCurrentAyStart() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  return m >= 6 ? y : y - 1;
}

function getRecordAyStart(record) {
  const { month, year } = getRecordPubMonthYear(record);
  return month >= 6 ? year : year - 1;
}

function formatAyShort(startYear) {
  return `${startYear}-${String(startYear + 1).slice(-2)}`;
}

function formatAyFull(startYear) {
  return `${startYear} - ${startYear + 1}`;
}

function computeCategoryStats(meta, records) {
  const total = records.length;
  const submitted = records.filter((r) => r.status === "Submitted").length;
  const accepted = records.filter((r) => r.status === "Accepted").length;
  const published = records.filter((r) => r.status === "Published").length;

  if (meta?.key === "Journal") {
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

  if (meta?.key === "Conference") {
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

  if (meta?.key === "Patent") {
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

function getAyStartYearsDesc() {
  const presentAyStart = getCurrentAyStart();
  const minAyStart = Math.min(START_AY, presentAyStart);
  const yearsDesc = [];
  for (let y = presentAyStart; y >= minAyStart; y -= 1) {
    yearsDesc.push(y);
  }
  return yearsDesc;
}

function computeBookYearRows(records) {
  const yearsDesc = getAyStartYearsDesc();
  const byYear = {};
  yearsDesc.forEach((y) => {
    byYear[y] = { ayStart: y, label: formatAyShort(y), books: 0, bookChapters: 0 };
  });

  records.forEach((r) => {
    const ayStart = getRecordAyStart(r);
    if (!byYear[ayStart]) return;
    if (r.category === "Book Publication") byYear[ayStart].books += 1;
    if (r.category === "Book Chapter") byYear[ayStart].bookChapters += 1;
  });

  return yearsDesc.map((y) => byYear[y]);
}

function computeYearWiseIndexing(detailKey, records) {
  const yearsDesc = getAyStartYearsDesc();
  const byYear = {};
  yearsDesc.forEach((y) => {
    byYear[y] = { ayStart: y, label: formatAyFull(y), Scopus: 0, WoSSCI: 0, Refereed: 0, total: 0 };
  });

  records.forEach((r) => {
    const ayStart = getRecordAyStart(r);
    if (!byYear[ayStart]) return;
    const indexing = r.details?.[detailKey]?.indexing;
    if (!Array.isArray(indexing)) return;

    const hasScopus = indexing.includes("Scopus");
    const wosCount = indexing.includes("WoS") ? 1 : 0;
    const sciCount = indexing.includes("SCI") ? 1 : 0;
    const hasRefereed = indexing.includes("Refereed");

    if (hasScopus) {
      byYear[ayStart].Scopus += 1;
      byYear[ayStart].total += 1;
    }
    const wosSciAdded = wosCount + sciCount;
    if (wosSciAdded > 0) {
      byYear[ayStart].WoSSCI += wosSciAdded;
      byYear[ayStart].total += wosSciAdded;
    }
    if (hasRefereed) {
      byYear[ayStart].Refereed += 1;
      byYear[ayStart].total += 1;
    }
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

        if (meta.isBookCombined) {
          const responses = await Promise.all(
            meta.fetchCategories.map((cat) => {
              const params = new URLSearchParams({ category: cat, department: dept });
              return apiFetch(`/staff/research/all?${params.toString()}`);
            })
          );
          if (cancelled) return;
          const combined = responses.flatMap((res) => res.records || []);
          setRecords(combined);
        } else {
          const params = new URLSearchParams({
            category: meta.key,
            department: dept
          });
          const recData = await apiFetch(`/staff/research/all?${params.toString()}`);
          if (cancelled) return;
          setRecords(recData.records || []);
        }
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

  const stats = computeCategoryStats(meta, records);

  const bookRows = useMemo(
    () => (meta?.isBookCombined ? computeBookYearRows(records) : []),
    [meta?.isBookCombined, records]
  );

  const bookTotals = useMemo(
    () =>
      bookRows.reduce(
        (acc, row) => ({
          books: acc.books + row.books,
          bookChapters: acc.bookChapters + row.bookChapters
        }),
        { books: 0, bookChapters: 0 }
      ),
    [bookRows]
  );

  const yearRows = useMemo(
    () => (!meta?.isBookCombined ? computeYearWiseIndexing(meta?.detailKey, records) : []),
    [meta?.isBookCombined, meta?.detailKey, records]
  );

  const chartData = useMemo(() => {
    if (meta?.isBookCombined) {
      return {
        labels: bookRows.map((row) => row.label),
        datasets: [
          {
            label: "No. of Books",
            data: bookRows.map((row) => row.books),
            backgroundColor: "#2563eb",
            borderRadius: 2,
            barPercentage: 0.55,
            categoryPercentage: 0.65
          },
          {
            label: "No. of Book Chapters",
            data: bookRows.map((row) => row.bookChapters),
            backgroundColor: "#16a34a",
            borderRadius: 2,
            barPercentage: 0.55,
            categoryPercentage: 0.65
          }
        ]
      };
    }

    return {
      labels: yearRows.map((row) => row.label),
      datasets: [
        {
          label: "Scopus",
          data: yearRows.map((row) => row.Scopus),
          backgroundColor: "#2563eb",
          borderRadius: 2,
          barPercentage: 0.65,
          categoryPercentage: 0.7
        },
        {
          label: "WoS/SCI",
          data: yearRows.map((row) => row.WoSSCI),
          backgroundColor: "#16a34a",
          borderRadius: 2,
          barPercentage: 0.65,
          categoryPercentage: 0.7
        },
        {
          label: "Refereed",
          data: yearRows.map((row) => row.Refereed),
          backgroundColor: "#8b5cf6",
          borderRadius: 2,
          barPercentage: 0.65,
          categoryPercentage: 0.7
        }
      ]
    };
  }, [meta?.isBookCombined, bookRows, yearRows]);

  const chartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      layout: {
        padding: { top: 20 }
      },
      plugins: {
        legend: {
          position: "right",
          labels: {
            boxWidth: 12,
            boxHeight: 12,
            padding: 14,
            color: "#334155",
            font: { size: 12 }
          }
        },
        title: {
          display: true,
          text: meta?.isBookCombined ? "Book / Book Chapter" : meta?.label || "Publication",
          font: { size: 16, weight: "bold" },
          color: "#0f172a",
          padding: { bottom: 14 }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          title: {
            display: true,
            text: "Academic Year",
            color: "#de7047",
            font: { size: 12, weight: "bold" }
          },
          ticks: { color: "#334155", font: { size: 12 } }
        },
        y: {
          beginAtZero: true,
          grace: "15%",
          title: {
            display: true,
            text: "Publication",
            color: "#334155",
            font: { size: 12, weight: "bold" }
          },
          ticks: { precision: 0, color: "#334155", font: { size: 12 } },
          grid: { color: "#cbd5e1" }
        }
      }
    }),
    [meta?.isBookCombined, meta?.label]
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

              {/* 4. Year-wise summary table */}
              {meta.isBookCombined ? (
                <div style={{ marginTop: 22 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", textAlign: "center", marginBottom: 12, letterSpacing: "0.02em" }}>
                    BOOK / BOOK CHAPTER PUBLICATIONS
                  </div>
                  <div style={{ overflowX: "auto", border: "1px solid #cbd5e1", borderRadius: 10 }}>
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead>
                        <tr>
                          <th style={{ ...thStyle, borderRight: "1px solid #cbd5e1", textTransform: "none", fontSize: 13 }}>Academic Year</th>
                          <th style={{ ...thStyle, borderRight: "1px solid #cbd5e1", textTransform: "none", fontSize: 13 }}>No. of Books</th>
                          <th style={{ ...thStyle, textTransform: "none", fontSize: 13 }}>No. of Book Chapters</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookRows.map((row) => (
                          <tr key={row.ayStart}>
                            <td style={{ ...tdStyle, borderRight: "1px solid #cbd5e1", fontWeight: 600 }}>{row.label}</td>
                            <td style={{ ...tdStyle, borderRight: "1px solid #cbd5e1" }}>{row.books}</td>
                            <td style={tdStyle}>{row.bookChapters}</td>
                          </tr>
                        ))}
                        <tr>
                          <td style={{ ...tdStyle, borderRight: "1px solid #cbd5e1", borderBottom: "none", fontWeight: 700, background: "#f8fafc" }}>
                            Total
                          </td>
                          <td style={{ ...tdStyle, borderRight: "1px solid #cbd5e1", borderBottom: "none", fontWeight: 700, background: "#f8fafc" }}>
                            {bookTotals.books}
                          </td>
                          <td style={{ ...tdStyle, borderBottom: "none", fontWeight: 700, background: "#f8fafc" }}>
                            {bookTotals.bookChapters}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div style={{ marginTop: 22 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a", marginBottom: 10 }}>
                    Year-wise Indexing Summary ({formatAyFull(START_AY)} – {formatAyFull(getCurrentAyStart())})
                  </div>
                  <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 12 }}>
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead>
                        <tr>
                          <th style={thStyle}>Academic Year</th>
                          <th style={thStyle}>Scopus</th>
                          <th style={thStyle}>WoS/SCI</th>
                          <th style={thStyle}>Refereed</th>
                          <th style={thStyle}>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {yearRows.map((row) => (
                          <tr key={row.ayStart}>
                            <td style={{ ...tdStyle, fontWeight: 700 }}>{row.label}</td>
                            <td style={tdStyle}>{formatCountCell(row.Scopus)}</td>
                            <td style={tdStyle}>{formatCountCell(row.WoSSCI)}</td>
                            <td style={tdStyle}>{formatCountCell(row.Refereed)}</td>
                            <td style={{ ...tdStyle, fontWeight: 700 }}>{formatCountCell(row.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 5. Bar chart */}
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
                  <Bar data={chartData} options={chartOptions} plugins={[barValueLabelPlugin]} />
                </div>
              </div>
            </>
          )}
        </section>
      </main>
    </>
  );
}
