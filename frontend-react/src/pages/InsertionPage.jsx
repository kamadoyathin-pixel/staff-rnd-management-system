import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import ParticleLoader from "../components/ParticleLoader";
import { apiFetch, CALENDAR_YEARS, getAuth } from "../api";

const SLUG_MAP = {
  journal: "Journal",
  conference: "Conference",
  book: "Book Publication",
  "book-chapter": "Book Chapter",
  patent: "Patent"
};

export default function InsertionPage() {
  const { category: slug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { token, user } = getAuth();

  const category = SLUG_MAP[slug] || "Journal";
  const recordId = searchParams.get("id");

  const [titleOfPaper, setTitleOfPaper] = useState("");
  const [venueName, setVenueName] = useState(""); // journalName, conferenceName, or bookTitle
  const [calendarYear, setCalendarYear] = useState(
    CALENDAR_YEARS.find((year) => year.includes("2026")) || CALENDAR_YEARS[0]
  ); // 2026 default
  const [inventors, setInventors] = useState([""]);
  const [status, setStatus] = useState("In Progress");
  const [loading, setLoading] = useState(Boolean(recordId));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token || !user) {
      navigate("/login", { replace: true });
      return;
    }
    if (!recordId) return;

    apiFetch("/staff/research")
      .then((data) => {
        const rec = (data.records || []).find((r) => r._id === recordId);
        if (!rec) throw new Error("Research record not found.");
        if (rec.status === "Accepted") {
          navigate(`/publish/${slug}?id=${encodeURIComponent(recordId)}`, { replace: true });
          return;
        }
        setTitleOfPaper(rec.titleOfPaper || "");
        setCalendarYear(
          rec.calendarYear ||
          (CALENDAR_YEARS.find((year) => year.includes("2026")) || CALENDAR_YEARS[0])
        );
        if (rec.category === "Journal") setVenueName(rec.details?.journal?.journalName || "");
        if (rec.category === "Conference") setVenueName(rec.details?.conference?.conferenceName || "");
        if (rec.category === "Book Chapter") setVenueName(rec.details?.bookChapter?.bookTitle || "");
        if (rec.category === "Patent") setInventors(rec.details?.patent?.inventors?.length ? rec.details.patent.inventors : [""]);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [navigate, recordId, slug, token]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (recordId) {
      if (status !== "Accepted") {
        setError("Select Accepted to update the status of this Submitted record.");
        return;
      }
      setSubmitting(true);
      try {
        await apiFetch(`/staff/research/${encodeURIComponent(recordId)}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: "Accepted" })
        });
        navigate("/home", { replace: true });
      } catch (err) {
        setError(err.message);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!titleOfPaper.trim()) {
      setError("Please enter the title.");
      return;
    }
    if ((category === "Journal" || category === "Conference" || category === "Book Chapter") && !venueName.trim()) {
      setError("Please enter all required fields.");
      return;
    }

    const cleanInventors = inventors.map((i) => i.trim()).filter(Boolean);
    if (category === "Patent" && cleanInventors.length === 0) {
      setError("Please enter at least one inventor.");
      return;
    }

    let details = {};
    if (category === "Journal") details = { journal: { journalName: venueName.trim() } };
    if (category === "Conference") details = { conference: { conferenceName: venueName.trim() } };
    if (category === "Book Publication") details = { book: {} };
    if (category === "Book Chapter") details = { bookChapter: { bookTitle: venueName.trim() } };
    if (category === "Patent") details = { patent: { inventors: cleanInventors } };

    setSubmitting(true);
    try {
      await apiFetch("/staff/research", {
        method: "POST",
        body: JSON.stringify({
          category,
          titleOfPaper: titleOfPaper.trim(),
          calendarYear,
          status: status === "In Progress" ? "Submitted" : "Accepted",
          details
        })
      });
      // Item 8: Automatically navigate to Home after submission
      navigate("/home", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const isEdit = Boolean(recordId);

  return (
    <>
      <Navbar />
      <main className="page-shell" style={{ width: "min(960px, calc(100% - 36px))" }}>
        <section className="card">
          {loading ? (
            <ParticleLoader message="Loading record..." />
          ) : (
            <>
              <h1 style={{ margin: "0 0 20px", fontSize: 24 }}>{category} Information</h1>
              {error && <div className="alert alert-error">{error}</div>}

              <form onSubmit={handleSubmit} style={{ display: "grid", gap: 16 }}>
                {(category === "Journal" || category === "Conference" || category === "Book Chapter") && (
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
                      {category === "Journal" ? "Journal Name" : category === "Conference" ? "Conference Name" : "Title of the Book"}
                    </label>
                    <input
                      type="text"
                      value={venueName}
                      onChange={(e) => setVenueName(e.target.value)}
                      readOnly={isEdit}
                      required
                      style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1", background: isEdit ? "#f1f5f9" : "#fff" }}
                    />
                  </div>
                )}

                <div>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
                    {category === "Journal"
                      ? "Title of paper"
                      : category === "Conference"
                      ? "Title of the Paper"
                      : category === "Book Publication"
                      ? "Title of the Book"
                      : category === "Book Chapter"
                      ? "Title of the Chapter"
                      : "Title of the Patent"}
                  </label>
                  <input
                    type="text"
                    value={titleOfPaper}
                    onChange={(e) => setTitleOfPaper(e.target.value)}
                    readOnly={isEdit}
                    required
                    style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1", background: isEdit ? "#f1f5f9" : "#fff" }}
                  />
                </div>

                {category === "Patent" && (
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>List of Inventors</label>
                    <div style={{ display: "grid", gap: 8 }}>
                      {inventors.map((inv, idx) => (
                        <div key={idx} style={{ display: "flex", gap: 8 }}>
                          <input
                            type="text"
                            value={inv}
                            placeholder={`Inventor ${idx + 1}`}
                            readOnly={isEdit}
                            required
                            onChange={(e) => {
                              const copy = [...inventors];
                              copy[idx] = e.target.value;
                              setInventors(copy);
                            }}
                            style={{ flex: 1, padding: 10, borderRadius: 8, border: "1px solid #cbd5e1", background: isEdit ? "#f1f5f9" : "#fff" }}
                          />
                          {!isEdit && inventors.length > 1 && (
                            <button
                              type="button"
                              className="btn btn-danger"
                              onClick={() => setInventors(inventors.filter((_, i) => i !== idx))}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    {!isEdit && (
                      <button
                        type="button"
                        className="btn btn-gray"
                        style={{ marginTop: 8 }}
                        onClick={() => setInventors([...inventors, ""])}
                      >
                        + Add Inventor
                      </button>
                    )}
                  </div>
                )}

                <div>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Calendar Year</label>
                  <select
                    value={calendarYear}
                    onChange={(e) => setCalendarYear(e.target.value)}
                    disabled={isEdit}
                    style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1", background: isEdit ? "#f1f5f9" : "#fff" }}
                  >
                    {CALENDAR_YEARS.map((yr) => (
                      <option key={yr} value={yr}>{yr}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Status</label>
                  <div style={{ display: "flex", gap: 20 }}>
                    <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                      <input type="radio" name="status" value="In Progress" checked={status === "In Progress"} onChange={(e) => setStatus(e.target.value)} />
                      In Progress (Submitted)
                    </label>
                    <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                      <input type="radio" name="status" value="Accepted" checked={status === "Accepted"} onChange={(e) => setStatus(e.target.value)} />
                      Accepted
                    </label>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? "Saving..." : isEdit ? "Update Status" : "Submit"}
                  </button>
                  <button type="button" className="btn btn-gray" onClick={() => navigate("/home")}>
                    Cancel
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
