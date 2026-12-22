import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import ParticleLoader from "../components/ParticleLoader";
import { apiFetch, getAuth, ISSUE_YEARS, MONTHS } from "../api";

const SLUG_MAP = {
  journal: "Journal",
  conference: "Conference",
  book: "Book Publication",
  "book-chapter": "Book Chapter",
  patent: "Patent"
};

const CATEGORY_KEYS = {
  Journal: "journal",
  Conference: "conference",
  "Book Publication": "book",
  "Book Chapter": "bookChapter",
  Patent: "patent"
};

export default function PublicationPage() {
  const { category: slug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { token, user } = getAuth();

  const category = SLUG_MAP[slug] || "Journal";
  const recordId = searchParams.get("id");

  const [record, setRecord] = useState(null);
  const [volume, setVolume] = useState("");
  const [number, setNumber] = useState("");
  const [doi, setDoi] = useState("");
  const [issnIsbn, setIssnIsbn] = useState("");
  const [publisher, setPublisher] = useState("");
  const [publicationMonth, setPublicationMonth] = useState("");
  const [publicationYear, setPublicationYear] = useState("");
  const [pageNumber, setPageNumber] = useState("");
  const [indexing, setIndexing] = useState([]);
  const [sdgGoals, setSdgGoals] = useState([]);

  const [applicationNumber, setApplicationNumber] = useState("");
  const [filingDate, setFilingDate] = useState("");
  const [publicationDate, setPublicationDate] = useState("");
  const [patentStatus, setPatentStatus] = useState("");

  const [proofFile, setProofFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token || !user) {
      navigate("/login", { replace: true });
      return;
    }
    if (!recordId) {
      setError("Research record ID is missing.");
      setLoading(false);
      return;
    }

    apiFetch("/staff/research")
      .then((data) => {
        const rec = (data.records || []).find((r) => r._id === recordId);
        if (!rec) throw new Error("Research record not found.");
        if (rec.category !== category) throw new Error("Category mismatch.");
        if (rec.status !== "Accepted") throw new Error(`Record must be Accepted. Current status: ${rec.status}`);
        setRecord(rec);

        const d = rec.details?.[CATEGORY_KEYS[category]] || {};
        setVolume(d.volume || "");
        setNumber(d.number || "");
        setDoi(d.doi || "");
        setIssnIsbn(d.issn || d.isbn || d.isbnIssn || "");
        setPublisher(d.publisher || "");
        setPublicationMonth(d.publicationMonth || "");
        setPublicationYear(d.publicationYear || "");
        setPageNumber(d.pageNumber || "");
        setIndexing(d.indexing || []);
        setSdgGoals((d.sdgGoals || []).map(String));
        setApplicationNumber(d.applicationNumber || "");
        setFilingDate(d.filingDate ? d.filingDate.slice(0, 10) : "");
        setPublicationDate(d.publicationDate ? d.publicationDate.slice(0, 10) : "");
        setPatentStatus(d.patentStatus || "");
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [category, navigate, recordId, token]);

  function toggleArray(arr, setArr, val) {
    setArr(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!record.proof && !proofFile) {
      setError("Please select a proof file (JPG, PNG, WebP, or PDF).");
      return;
    }
    if (proofFile && proofFile.size > 5 * 1024 * 1024) {
      setError("Proof file must not exceed 5 MB.");
      return;
    }

    const resolvedPubMonth = Number(publicationMonth) || 12;
    const resolvedPubYear = Number(publicationYear) || 2000;

    const key = CATEGORY_KEYS[category];
    let detailsPayload = {};
    if (category === "Journal") {
      detailsPayload = {
        journalName: record.details?.journal?.journalName || "",
        volume: volume.trim(),
        number: number.trim(),
        doi: doi.trim(),
        issn: issnIsbn.trim(),
        publicationMonth: resolvedPubMonth,
        publicationYear: resolvedPubYear,
        pageNumber: pageNumber.trim(),
        indexing,
        sdgGoals
      };
    } else if (category === "Conference") {
      detailsPayload = {
        conferenceName: record.details?.conference?.conferenceName || "",
        volume: volume.trim(),
        number: number.trim(),
        doi: doi.trim(),
        isbn: issnIsbn.trim(),
        publicationMonth: resolvedPubMonth,
        publicationYear: resolvedPubYear,
        pageNumber: pageNumber.trim(),
        indexing
      };
    } else if (category === "Book Publication") {
      detailsPayload = {
        isbnIssn: issnIsbn.trim(),
        publisher: publisher.trim(),
        publicationMonth: resolvedPubMonth,
        publicationYear: resolvedPubYear
      };
    } else if (category === "Book Chapter") {
      detailsPayload = {
        bookTitle: record.details?.bookChapter?.bookTitle || "",
        isbnIssn: issnIsbn.trim(),
        publisher: publisher.trim(),
        publicationMonth: resolvedPubMonth,
        publicationYear: resolvedPubYear
      };
    } else if (category === "Patent") {
      detailsPayload = {
        applicationNumber: applicationNumber.trim(),
        filingDate: filingDate || undefined,
        publicationDate: publicationDate || undefined,
        patentStatus: patentStatus.trim()
      };
    }

    setSaving(true);
    try {
      await apiFetch(`/staff/research/${encodeURIComponent(recordId)}/details`, {
        method: "PUT",
        body: JSON.stringify({ details: { [key]: detailsPayload } })
      });

      if (!record.proof && proofFile) {
        const fd = new FormData();
        fd.append("proof", proofFile);
        await apiFetch(`/staff/research/${encodeURIComponent(recordId)}/proof`, {
          method: "POST",
          body: fd
        });
      }

      await apiFetch(`/staff/research/${encodeURIComponent(recordId)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "Published" })
      });

      // Item 8: Automatically redirect to Home after publishing
      navigate("/home", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Navbar />
      <main className="page-shell" style={{ width: "min(960px, calc(100% - 36px))" }}>
        <section className="card">
          {loading ? (
            <ParticleLoader message="Loading publication form..." />
          ) : (
            <>
              <h1 style={{ margin: "0 0 18px", fontSize: 24 }}>{category} Publication Details</h1>
              {error && <div className="alert alert-error">{error}</div>}

              {record && (
                <form onSubmit={handleSubmit} style={{ display: "grid", gap: 16 }}>
                  <div>
                    <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>
                      {category === "Journal" ? "Title of paper" : "Title"}
                    </label>
                    <input type="text" value={record.titleOfPaper} readOnly style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1", background: "#f1f5f9" }} />
                  </div>

                  {(category === "Journal" || category === "Conference") && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
                      <div>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>Volume</label>
                        <input type="text" value={volume} onChange={(e) => setVolume(e.target.value)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>Issue Number</label>
                        <input type="text" value={number} onChange={(e) => setNumber(e.target.value)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>DOI</label>
                        <input type="text" value={doi} onChange={(e) => setDoi(e.target.value)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>
                          {category === "Journal" ? "ISSN" : "ISBN"}
                        </label>
                        <input type="text" value={issnIsbn} onChange={(e) => setIssnIsbn(e.target.value)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>Month of Publication</label>
                        <select value={publicationMonth} onChange={(e) => setPublicationMonth(e.target.value)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }}>
                          <option value="">Default (Dec)</option>
                          {MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                        </select>
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>Year of Publication</label>
                        <select value={publicationYear} onChange={(e) => setPublicationYear(e.target.value)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }}>
                          <option value="">Default (2000)</option>
                          {ISSUE_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                        </select>
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>Page Number</label>
                        <input type="text" value={pageNumber} onChange={(e) => setPageNumber(e.target.value)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
                      </div>
                    </div>
                  )}

                  {(category === "Journal" || category === "Conference") && (
                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Indexing</label>
                      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                        {["Scopus", "WoS", "SCI", "Refereed"].map((idx) => (
                          <label key={idx} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <input type="checkbox" checked={indexing.includes(idx)} onChange={() => toggleArray(indexing, setIndexing, idx)} />
                            {idx}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  {category === "Journal" && (
                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 6 }}>SDG Goals</label>
                      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                        {["3", "4", "9"].map((g) => (
                          <label key={g} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <input type="checkbox" checked={sdgGoals.includes(g)} onChange={() => toggleArray(sdgGoals, setSdgGoals, g)} />
                            SDG {g}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  {(category === "Book Publication" || category === "Book Chapter") && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
                      <div>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>ISSN / ISBN Number</label>
                        <input type="text" value={issnIsbn} onChange={(e) => setIssnIsbn(e.target.value)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>Name of the Publisher</label>
                        <input type="text" value={publisher} onChange={(e) => setPublisher(e.target.value)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>Month of Publication</label>
                        <select value={publicationMonth} onChange={(e) => setPublicationMonth(e.target.value)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }}>
                          <option value="">Default (Dec)</option>
                          {MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                        </select>
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>Year of Publication</label>
                        <select value={publicationYear} onChange={(e) => setPublicationYear(e.target.value)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }}>
                          <option value="">Default (2000)</option>
                          {ISSUE_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                        </select>
                      </div>
                    </div>
                  )}

                  {category === "Patent" && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
                      <div>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>Application Number</label>
                        <input type="text" value={applicationNumber} onChange={(e) => setApplicationNumber(e.target.value)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>Filing Date</label>
                        <input type="date" value={filingDate} onChange={(e) => setFilingDate(e.target.value)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>Publication Date</label>
                        <input type="date" value={publicationDate} onChange={(e) => setPublicationDate(e.target.value)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>Patent Status</label>
                        <input type="text" value={patentStatus} onChange={(e) => setPatentStatus(e.target.value)} placeholder="e.g. Published on DD-MM-YYYY" style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1" }} />
                      </div>
                    </div>
                  )}

                  {/* Item 15: Proof upload is the last option, right above the Submit button */}
                  <div style={{ padding: 14, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10 }}>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
                      Proof Document (JPG, PNG, WebP, or PDF — max 5 MB)
                    </label>
                    {record.proof ? (
                      <p style={{ margin: 0, color: "#166534", fontSize: 13 }}>Proof already uploaded ({record.proof.originalName}).</p>
                    ) : (
                      <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={(e) => setProofFile(e.target.files[0] || null)} required />
                    )}
                  </div>

                  <div style={{ display: "flex", gap: 10 }}>
                    <button type="submit" className="btn btn-primary" disabled={saving}>
                      {saving ? "Publishing..." : "Submit & Publish"}
                    </button>
                    <button type="button" className="btn btn-gray" onClick={() => navigate("/edit")}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </section>
      </main>
    </>
  );
}
