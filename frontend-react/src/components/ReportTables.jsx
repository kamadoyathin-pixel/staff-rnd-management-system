import { API_BASE, formatDateToMonthYear, formatRecordPubMonthYear, getAuth } from "../api";

function formatVolIssuePage(d) {
  if (!d) return "-";
  const parts = [];
  if (d.volume || d.number) parts.push(`${d.volume || ""}${d.number ? `(${d.number})` : ""}`);
  if (d.pageNumber) parts.push(`pp. ${d.pageNumber}`);
  if (d.issn) parts.push(`ISSN: ${d.issn}`);
  if (d.isbn) parts.push(`ISBN: ${d.isbn}`);
  return parts.length ? parts.join(", ") : "-";
}

async function viewProof(recordId) {
  const { token } = getAuth();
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


function CollegeSection({ title, children }) {
  return (
    <div className="college-report-page">
      <div className="college-header">
        <div className="college-dept">
          <div>Department of</div>
          <div>
            Computer Science and Engineering (Cyber Security)
          </div>
        </div>

        <img
          src="/kce_college_logo.webp"
          alt="Karpagam College of Engineering"
          className="college-logo"
        />
      </div>

      <div
        style={{
          textAlign: "center",
          fontFamily: "'Times New Roman', serif",
          fontSize: 17,
          fontWeight: 700,
          marginBottom: 14,
          textTransform: "uppercase"
        }}
      >
        {title}
      </div>

      <div style={{ overflowX: "auto" }}>
        {children}
      </div>

      <div className="college-footer">HoD/CSE(CY)</div>
    </div>
  );
}


const thStyle = { border: "1px solid #334155", padding: "7px 9px", background: "#f1f5f9", textAlign: "center", fontFamily: "'Times New Roman', serif", fontSize: 13 };
const tdStyle = { border: "1px solid #334155", padding: "7px 9px", verticalAlign: "top", fontFamily: "'Times New Roman', serif", fontSize: 13 };

const SUMMARY_CATEGORIES = [
  { key: "Journal", label: "Journal" },
  { key: "Conference", label: "Conference" },
  { key: "Book Publication", label: "Book Publication" },
  { key: "Book Chapter", label: "Book Chapter" },
  { key: "Patent", label: "Patent" }
];

export default function ReportTables({
  records,
  calendarYearFilter,
  fallbackProfile,
  showSummaryFirstPage = false
}) {
  if (!records.length) {
    return (
      <div style={{ padding: 32, textAlign: "center", color: "#64748b", border: "1px dashed #cbd5e1", borderRadius: 12 }}>
        No research records match the selected filters.
      </div>
    );
  }

  const titleSuffix = calendarYearFilter && calendarYearFilter !== "ALL" ? ` - ${calendarYearFilter}` : "";
  const getFacName = (r) => r.staff?.fullName || fallbackProfile?.fullName || "-";
  const getFacDesig = (r) => r.staff?.designation || fallbackProfile?.designation || "-";

  const journals = records.filter((r) => r.category === "Journal");
  const conferences = records.filter((r) => r.category === "Conference");
  const books = records.filter((r) => r.category === "Book Publication");
  const bookChapters = records.filter((r) => r.category === "Book Chapter");
  const patents = records.filter((r) => r.category === "Patent");

  const summaryRows = showSummaryFirstPage
    ? SUMMARY_CATEGORIES.map((cat) => {
        const catRecords = records.filter((r) => r.category === cat.key);
        const submitted = catRecords.filter((r) => r.status === "Submitted").length;
        const accepted = catRecords.filter((r) => r.status === "Accepted").length;
        const published = catRecords.filter((r) => r.status === "Published").length;
        return {
          ...cat,
          submitted,
          accepted,
          published,
          total: catRecords.length
        };
      })
    : [];

  const grandTotals = summaryRows.reduce(
    (acc, row) => ({
      submitted: acc.submitted + row.submitted,
      accepted: acc.accepted + row.accepted,
      published: acc.published + row.published,
      total: acc.total + row.total
    }),
    { submitted: 0, accepted: 0, published: 0, total: 0 }
  );

  const ProofCell = ({ rec }) => (
    <td style={{ ...tdStyle, textAlign: "center" }} className="no-print">
      {rec.proof ? (
        <button type="button" className="btn btn-blue" style={{ padding: "4px 10px", fontSize: 11 }} onClick={() => viewProof(rec._id)}>
          View Proof
        </button>
      ) : (
        "-"
      )}
    </td>
  );

  return (
    <div>
      {showSummaryFirstPage && (
        <CollegeSection title={`Research Publications Summary${titleSuffix}`}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={thStyle}>S.No</th>
                <th style={thStyle}>Publication Category</th>
                <th style={thStyle}>Submitted</th>
                <th style={thStyle}>Accepted</th>
                <th style={thStyle}>Published</th>
                <th style={thStyle}>Total</th>
              </tr>
            </thead>
            <tbody>
              {summaryRows.map((row, idx) => (
                <tr key={row.key}>
                  <td style={{ ...tdStyle, textAlign: "center" }}>{idx + 1}</td>
                  <td style={{ ...tdStyle, fontWeight: 700 }}>{row.label}</td>
                  <td style={{ ...tdStyle, textAlign: "center" }}>{row.submitted}</td>
                  <td style={{ ...tdStyle, textAlign: "center" }}>{row.accepted}</td>
                  <td style={{ ...tdStyle, textAlign: "center" }}>{row.published}</td>
                  <td style={{ ...tdStyle, textAlign: "center", fontWeight: 700 }}>{row.total}</td>
                </tr>
              ))}
              <tr>
                <td colSpan={2} style={{ ...tdStyle, textAlign: "right", fontWeight: 700, background: "#f1f5f9" }}>
                  Grand Total
                </td>
                <td style={{ ...tdStyle, textAlign: "center", fontWeight: 700, background: "#f1f5f9" }}>
                  {grandTotals.submitted}
                </td>
                <td style={{ ...tdStyle, textAlign: "center", fontWeight: 700, background: "#f1f5f9" }}>
                  {grandTotals.accepted}
                </td>
                <td style={{ ...tdStyle, textAlign: "center", fontWeight: 700, background: "#f1f5f9" }}>
                  {grandTotals.published}
                </td>
                <td style={{ ...tdStyle, textAlign: "center", fontWeight: 700, background: "#f1f5f9" }}>
                  {grandTotals.total}
                </td>
              </tr>
            </tbody>
          </table>
        </CollegeSection>
      )}
      {journals.length > 0 && (
        <CollegeSection title={`Journal Publications${titleSuffix}`}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={thStyle}>S.No</th>
                <th style={thStyle}>Name of the Faculty</th>
                <th style={thStyle}>Designation</th>
                <th style={thStyle}>Title of paper</th>
                <th style={thStyle}>Name of the Journal</th>
                <th style={thStyle}>Vol No. / Issue No. / Page Number</th>
                <th style={thStyle}>Mon and Year of Publication</th>
                <th style={thStyle}>DOI</th>
                <th style={thStyle}>International (Scopus / WoS / SCI / Refereed)</th>
                <th style={thStyle}>SDG Goal</th>
                <th style={thStyle}>Status</th>
                <th style={thStyle} className="no-print">Proof</th>
              </tr>
            </thead>
            <tbody>
              {journals.map((r, i) => {
                const d = r.details?.journal || {};
                return (
                  <tr key={r._id}>
                    <td style={{ ...tdStyle, textAlign: "center" }}>{i + 1}</td>
                    <td style={tdStyle}>{getFacName(r)}</td>
                    <td style={tdStyle}>{getFacDesig(r)}</td>
                    <td style={tdStyle}>{r.titleOfPaper}</td>
                    <td style={tdStyle}>{d.journalName || "-"}</td>
                    <td style={tdStyle}>{formatVolIssuePage(d)}</td>
                    <td style={{ ...tdStyle, textAlign: "center" }}>{formatRecordPubMonthYear(r)}</td>
                    <td style={tdStyle}>{d.doi || "-"}</td>
                    <td style={tdStyle}>{(d.indexing || []).join(", ") || "-"}</td>
                    <td style={tdStyle}>{(d.sdgGoals || []).length ? `SDG ${d.sdgGoals.join(",")}` : "-"}</td>
                    <td style={{ ...tdStyle, textAlign: "center" }}>{r.status}</td>
                    <ProofCell rec={r} />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CollegeSection>
      )}

      {conferences.length > 0 && (
        <CollegeSection title={`Paper Publication in Conference${titleSuffix}`}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={thStyle}>S.No</th>
                <th style={thStyle}>Name of the Faculty</th>
                <th style={thStyle}>Designation</th>
                <th style={thStyle}>Title of the paper</th>
                <th style={thStyle}>Name of the Conference</th>
                <th style={thStyle}>Vol No. / Issue No. / Page Number</th>
                <th style={thStyle}>Mon and Year of Publication</th>
                <th style={thStyle}>DOI</th>
                <th style={thStyle}>International (Scopus / WoS / SCI / Refereed)</th>
                <th style={thStyle}>Status</th>
                <th style={thStyle} className="no-print">Proof</th>
              </tr>
            </thead>
            <tbody>
              {conferences.map((r, i) => {
                const d = r.details?.conference || {};
                return (
                  <tr key={r._id}>
                    <td style={{ ...tdStyle, textAlign: "center" }}>{i + 1}</td>
                    <td style={tdStyle}>{getFacName(r)}</td>
                    <td style={tdStyle}>{getFacDesig(r)}</td>
                    <td style={tdStyle}>{r.titleOfPaper}</td>
                    <td style={tdStyle}>{d.conferenceName || "-"}</td>
                    <td style={tdStyle}>{formatVolIssuePage(d)}</td>
                    <td style={{ ...tdStyle, textAlign: "center" }}>{formatRecordPubMonthYear(r)}</td>
                    <td style={tdStyle}>{d.doi || "-"}</td>
                    <td style={tdStyle}>{(d.indexing || []).join(", ") || "-"}</td>
                    <td style={{ ...tdStyle, textAlign: "center" }}>{r.status}</td>
                    <ProofCell rec={r} />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CollegeSection>
      )}

      {/* Item 10: Book separated from Book Chapter */}
      {books.length > 0 && (
        <CollegeSection title={`Book Publications${titleSuffix}`}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={thStyle}>S.No.</th>
                <th style={thStyle}>Name of the Faculty</th>
                <th style={thStyle}>Title of the Book</th>
                <th style={thStyle}>ISBN / ISSN Number</th>
                <th style={thStyle}>Name of the Publisher</th>
                <th style={thStyle}>Mon and Year of Publication</th>
                <th style={thStyle}>Status</th>
                <th style={thStyle} className="no-print">Proof</th>
              </tr>
            </thead>
            <tbody>
              {books.map((r, i) => {
                const d = r.details?.book || {};
                return (
                  <tr key={r._id}>
                    <td style={{ ...tdStyle, textAlign: "center" }}>{i + 1}</td>
                    <td style={tdStyle}>{getFacName(r)}</td>
                    <td style={tdStyle}>{r.titleOfPaper}</td>
                    <td style={tdStyle}>{d.isbnIssn || "-"}</td>
                    <td style={tdStyle}>{d.publisher || "-"}</td>
                    <td style={{ ...tdStyle, textAlign: "center" }}>{formatRecordPubMonthYear(r)}</td>
                    <td style={{ ...tdStyle, textAlign: "center" }}>{r.status}</td>
                    <ProofCell rec={r} />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CollegeSection>
      )}

      {bookChapters.length > 0 && (
        <CollegeSection title={`Book Chapter Publications${titleSuffix}`}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={thStyle}>S.No.</th>
                <th style={thStyle}>Name of the Faculty</th>
                <th style={thStyle}>Title of the Book</th>
                <th style={thStyle}>Title of the Chapter</th>
                <th style={thStyle}>ISBN / ISSN Number</th>
                <th style={thStyle}>Name of the Publisher</th>
                <th style={thStyle}>Mon and Year of Publication</th>
                <th style={thStyle}>Status</th>
                <th style={thStyle} className="no-print">Proof</th>
              </tr>
            </thead>
            <tbody>
              {bookChapters.map((r, i) => {
                const d = r.details?.bookChapter || {};
                return (
                  <tr key={r._id}>
                    <td style={{ ...tdStyle, textAlign: "center" }}>{i + 1}</td>
                    <td style={tdStyle}>{getFacName(r)}</td>
                    <td style={tdStyle}>{d.bookTitle || "-"}</td>
                    <td style={tdStyle}>{r.titleOfPaper}</td>
                    <td style={tdStyle}>{d.isbnIssn || "-"}</td>
                    <td style={tdStyle}>{d.publisher || "-"}</td>
                    <td style={{ ...tdStyle, textAlign: "center" }}>{formatRecordPubMonthYear(r)}</td>
                    <td style={{ ...tdStyle, textAlign: "center" }}>{r.status}</td>
                    <ProofCell rec={r} />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CollegeSection>
      )}

      {patents.length > 0 && (
        <CollegeSection title={`Patent Published / Granted${titleSuffix}`}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={thStyle}>S.No.</th>
                <th style={thStyle}>Name of the Faculty</th>
                <th style={thStyle}>Title</th>
                <th style={thStyle}>List of Inventors</th>
                <th style={thStyle}>Application Number</th>
                <th style={thStyle}>Application Filing (Mon & Year)</th>
                <th style={thStyle}>Patent Status</th>
                <th style={thStyle}>Record Status</th>
                <th style={thStyle} className="no-print">Proof</th>
              </tr>
            </thead>
            <tbody>
              {patents.map((r, i) => {
                const d = r.details?.patent || {};
                return (
                  <tr key={r._id}>
                    <td style={{ ...tdStyle, textAlign: "center" }}>{i + 1}</td>
                    <td style={tdStyle}>{getFacName(r)}</td>
                    <td style={tdStyle}>{r.titleOfPaper}</td>
                    <td style={{ ...tdStyle, whiteSpace: "pre-line" }}>
                      {(d.inventors || []).map((n, idx) => `${idx + 1}. ${n}`).join("\n") || "-"}
                    </td>
                    <td style={tdStyle}>{d.applicationNumber || "-"}</td>
                    <td style={{ ...tdStyle, textAlign: "center" }}>{formatDateToMonthYear(d.filingDate)}</td>
                    <td style={tdStyle}>{d.patentStatus || "-"}</td>
                    <td style={{ ...tdStyle, textAlign: "center" }}>{r.status}</td>
                    <ProofCell rec={r} />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CollegeSection>
      )}
    </div>
  );
}
