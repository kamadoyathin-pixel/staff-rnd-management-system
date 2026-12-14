import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import ParticleLoader from "../components/ParticleLoader";
import ReportTables from "../components/ReportTables";
import { API_BASE, apiFetch, CALENDAR_YEARS, getAuth } from "../api";

export default function AllResearchReportsPage() {
  const navigate = useNavigate();
  const { token, user } = getAuth();

  const [records, setRecords] = useState([]);
  const [category, setCategory] = useState("ALL");
  const [department, setDepartment] = useState("ALL");
  const [calendarYear, setCalendarYear] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token || !user || user.role !== "admin") {
      navigate("/home", { replace: true });
      return;
    }

    apiFetch("/staff/research/all")
      .then((data) => setRecords(data.records || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [navigate, token]);

  const departments = [...new Set(records.map((r) => r.staff?.department).filter(Boolean))].sort();

  const filtered = records.filter((r) => {
    if (category !== "ALL" && r.category !== category) return false;
    if (department !== "ALL" && (r.staff?.department || "") !== department) return false;
    if (calendarYear !== "ALL" && r.calendarYear !== calendarYear) return false;
    if (status !== "ALL" && r.status !== status) return false;
    if (search.trim()) {
      const hay = `${r.titleOfPaper || ""} ${r.staff?.fullName || ""} ${r.staff?.user?.facultyId || ""}`.toLowerCase();
      if (!hay.includes(search.trim().toLowerCase())) return false;
    }
    const eff = new Date(r.updatedAt || r.createdAt);
    if (startDate && eff < new Date(startDate)) return false;
    if (endDate) {
      const e = new Date(endDate);
      e.setHours(23, 59, 59, 999);
      if (eff > e) return false;
    }
    return true;
  });

  async function handleDownloadProofsZip() {
    setDownloadingZip(true);
    try {
      const params = new URLSearchParams();
      if (category !== "ALL") params.set("category", category);
      if (department !== "ALL") params.set("department", department);
      if (calendarYear !== "ALL") params.set("calendarYear", calendarYear);
      if (status !== "ALL") params.set("status", status);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);

      const res = await fetch(`${API_BASE}/staff/research/proofs/download?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "No proofs found for the selected filters.");
      }
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `research_proofs_${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
    } catch (err) {
      alert(err.message);
    } finally {
      setDownloadingZip(false);
    }
  }

  function downloadCsv() {
    if (!filtered.length) return alert("No records to download.");
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = ["S.No", "Faculty ID", "Faculty Name", "Department", "Category", "Calendar Year", "Status", "Title of Paper", "Last Updated"];
    const rows = filtered.map((r, i) => [
      i + 1,
      r.staff?.user?.facultyId || "",
      r.staff?.fullName || "",
      r.staff?.department || "",
      r.category,
      r.calendarYear,
      r.status,
      r.titleOfPaper,
      new Date(r.updatedAt || r.createdAt).toLocaleDateString("en-GB")
    ].map(esc).join(","));
    const blob = new Blob([[headers.map(esc).join(","), ...rows].join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `all_research_report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  return (
    <>
      <Navbar />
      <main className="page-shell">
        <section className="card">
          <div className="no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 14, marginBottom: 18 }}>
            <div>
              <h1 style={{ margin: "0 0 4px", fontSize: 24 }}>All Research Portal (Admin)</h1>
              <p style={{ margin: 0, color: "#64748b", fontSize: 13 }}>
                Filter all faculty records (including disabled users), print college reports, or download filtered proofs (ZIP).
              </p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-dark" onClick={() => window.print()}>Download PDF</button>
              <button type="button" className="btn btn-green" onClick={downloadCsv}>Download CSV</button>
              <button type="button" className="btn btn-blue" onClick={handleDownloadProofsZip} disabled={downloadingZip}>
                {downloadingZip ? "Preparing ZIP..." : "Download Proofs (ZIP)"}
              </button>
            </div>
          </div>

          <div className="no-print" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, padding: 14, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, marginBottom: 18 }}>
            <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ padding: 9, borderRadius: 8, border: "1px solid #cbd5e1" }}>
              <option value="ALL">All Categories</option>
              <option value="Journal">Journal</option>
              <option value="Conference">Conference</option>
              <option value="Book Publication">Book Publication</option>
              <option value="Book Chapter">Book Chapter</option>
              <option value="Patent">Patent</option>
            </select>
            <select value={department} onChange={(e) => setDepartment(e.target.value)} style={{ padding: 9, borderRadius: 8, border: "1px solid #cbd5e1" }}>
              <option value="ALL">All Departments</option>
              {departments.map((d) => <option key={d} value={d}>{d}</option>)}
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
            <input type="text" placeholder="Search faculty or title..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ padding: 9, borderRadius: 8, border: "1px solid #cbd5e1" }} />
          </div>

          {error && <div className="alert alert-error">{error}</div>}
          {loading ? (
            <ParticleLoader message="Loading institutional research records..." />
          ) : (
            <div id="report-print-area">
              <ReportTables records={filtered} calendarYearFilter={calendarYear} />
            </div>
          )}
        </section>
      </main>
    </>
  );
}
