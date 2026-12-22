import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import ParticleLoader from "../components/ParticleLoader";
import ReportTables from "../components/ReportTables";
import {
  apiFetch,
  CALENDAR_YEARS,
  formatDateToMonthYear,
  formatRecordPubMonthYear,
  getAuth,
  matchesFlexibleSearch,
  sortRecordsByPubDateDesc
} from "../api";

export default function ReportsPage() {
  const navigate = useNavigate();
  const { token, user } = getAuth();

  const [profile, setProfile] = useState(null);
  const [records, setRecords] = useState([]);
  const [category, setCategory] = useState("ALL");
  const [calendarYear, setCalendarYear] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token || !user) {
      navigate("/login", { replace: true });
      return;
    }
    if (user.role === "admin") {
      navigate("/home", { replace: true });
      return;
    }

    Promise.all([apiFetch("/staff/profile"), apiFetch("/staff/research")])
      .then(([profData, recData]) => {
        setProfile(profData.profile);
        setRecords(recData.records || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [navigate, token]);

  const filtered = records
    .filter((r) => {
      if (category !== "ALL" && r.category !== category) return false;
      if (calendarYear !== "ALL" && r.calendarYear !== calendarYear) return false;
      if (status !== "ALL" && r.status !== status) return false;
      if (!matchesFlexibleSearch(r, search)) return false;
      const eff = new Date(r.updatedAt || r.createdAt);
      if (startDate && eff < new Date(startDate)) return false;
      if (endDate) {
        const e = new Date(endDate);
        e.setHours(23, 59, 59, 999);
        if (eff > e) return false;
      }
      return true;
    })
    .sort(sortRecordsByPubDateDesc);

  function downloadCsv() {
    if (!filtered.length) return alert("No records to download.");
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = ["S.No", "Category", "Mon & Year of Publication", "Status", "Title of Paper", "Last Updated"];
    const rows = filtered.map((r, i) => [
      i + 1,
      r.category,
      formatRecordPubMonthYear(r),
      r.status,
      r.titleOfPaper,
      formatDateToMonthYear(r.updatedAt || r.createdAt)
    ].map(esc).join(","));
    const blob = new Blob([[headers.map(esc).join(","), ...rows].join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `my_research_report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  return (
    <>
      <Navbar />
      <main className="page-shell">
        <section className="card">
          <div className="no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 14, marginBottom: 18 }}>
            <div>
              <h1 style={{ margin: "0 0 4px", fontSize: 24 }}>My Research Reports</h1>
              <p style={{ margin: 0, color: "#64748b", fontSize: 13 }}>Filter, print with college template, or download CSV.</p>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" className="btn btn-dark" onClick={() => window.print()}>Print / Save PDF</button>
              <button type="button" className="btn btn-green" onClick={downloadCsv}>Download CSV</button>
            </div>
          </div>

          <div className="no-print" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, padding: 14, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, marginBottom: 18 }}>
            <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ padding: 9, borderRadius: 8, border: "1px solid #cbd5e1" }}>
              <option value="ALL">All Categories</option>
              <option value="Journal">Journal</option>
              <option value="Conference">Conference</option>
              <option value="Book Publication">Book Publication</option>
              <option value="Book Chapter">Book Chapter</option>
              <option value="Patent">Patent</option>
            </select>
            <select value={calendarYear} onChange={(e) => setCalendarYear(e.target.value)} style={{ padding: 9, borderRadius: 8, border: "1px solid #cbd5e1" }}>
              <option value="ALL">All Calendar Years</option>
              {CALENDAR_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ padding: 9, borderRadius: 8, border: "1px solid #cbd5e1" }}>
              <option value="ALL">All Statuses</option>
              <option value="Submitted">Submitted</option>
              <option value="Accepted">Accepted</option>
              <option value="Published">Published</option>
            </select>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} title="From Date (Updated)" style={{ padding: 9, borderRadius: 8, border: "1px solid #cbd5e1" }} />
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} title="To Date (Updated)" style={{ padding: 9, borderRadius: 8, border: "1px solid #cbd5e1" }} />
            <input type="text" placeholder="Search any publication info (2+ chars)..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ padding: 9, borderRadius: 8, border: "1px solid #cbd5e1" }} />
          </div>

          {error && <div className="alert alert-error">{error}</div>}
          {loading ? (
            <ParticleLoader message="Loading reports..." />
          ) : (
            <div id="report-print-area">
            <ReportTables
              records={filtered}
              calendarYearFilter={calendarYear}
              fallbackProfile={profile}
            />
            </div>
          )}
        </section>
      </main>
    </>
  );
}
