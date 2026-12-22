export const API_BASE = "http://localhost:3000/api";

export const CALENDAR_YEARS = Array.from({ length: 16 }, (_, i) => {
  const y = 2020 + i;
  return `01 JAN ${y} - 31 DEC ${y}`;
});

export const ISSUE_YEARS = Array.from({ length: 36 }, (_, i) => 2035 - i);

export const MONTHS = [
  { value: 1, label: "Jan", full: "January" },
  { value: 2, label: "Feb", full: "February" },
  { value: 3, label: "Mar", full: "March" },
  { value: 4, label: "Apr", full: "April" },
  { value: 5, label: "May", full: "May" },
  { value: 6, label: "Jun", full: "June" },
  { value: 7, label: "Jul", full: "July" },
  { value: 8, label: "Aug", full: "August" },
  { value: 9, label: "Sep", full: "September" },
  { value: 10, label: "Oct", full: "October" },
  { value: 11, label: "Nov", full: "November" },
  { value: 12, label: "Dec", full: "December" }
];

const CATEGORY_DETAIL_KEYS = {
  Journal: "journal",
  Conference: "conference",
  "Book Publication": "book",
  "Book Chapter": "bookChapter",
  Patent: "patent"
};

export function formatMonthYear(month, year) {
  const mNum = Number(month);
  const yNum = Number(year);
  const mObj = MONTHS.find((m) => m.value === mNum) || MONTHS[11];
  const finalYear = Number.isInteger(yNum) && yNum >= 1900 ? yNum : 2000;
  return `${mObj.label} ${finalYear}`;
}

export function formatDateToMonthYear(dt) {
  if (!dt) return "-";
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return "-";
  return formatMonthYear(d.getMonth() + 1, d.getFullYear());
}

export function getRecordPubMonthYear(record) {
  if (!record) return { month: 12, year: 2000 };
  if (record.category === "Patent") {
    const dt = record.details?.patent?.publicationDate || record.details?.patent?.filingDate;
    if (dt) {
      const d = new Date(dt);
      if (!Number.isNaN(d.getTime())) {
        return { month: d.getMonth() + 1, year: d.getFullYear() };
      }
    }
    return { month: 12, year: 2000 };
  }
  const key = CATEGORY_DETAIL_KEYS[record.category];
  const d = (key && record.details?.[key]) || {};
  const m = Number(d.publicationMonth);
  const y = Number(d.publicationYear);
  return {
    month: Number.isInteger(m) && m >= 1 && m <= 12 ? m : 12,
    year: Number.isInteger(y) && y >= 1900 ? y : 2000
  };
}

export function formatRecordPubMonthYear(record) {
  const { month, year } = getRecordPubMonthYear(record);
  return formatMonthYear(month, year);
}

export function matchesFlexibleSearch(record, query) {
  const q = (query || "").trim().toLowerCase();
  if (q.length < 2) return true;

  const key = CATEGORY_DETAIL_KEYS[record?.category];
  const d = (key && record?.details?.[key]) || {};
  const { month, year } = getRecordPubMonthYear(record);
  const mObj = MONTHS.find((m) => m.value === month) || MONTHS[11];

  const parts = [
    record.titleOfPaper,
    record.category,
    record.status,
    record.calendarYear,
    record.staff?.fullName,
    record.staff?.designation,
    record.staff?.department,
    record.staff?.user?.facultyId,
    `${mObj.label} ${year}`,
    `${mObj.full} ${year}`,
    d.journalName,
    d.conferenceName,
    d.bookTitle,
    d.volume,
    d.number,
    d.doi,
    d.pageNumber,
    d.issn,
    d.isbn,
    d.isbnIssn,
    d.publisher,
    d.applicationNumber,
    d.patentStatus,
    Array.isArray(d.indexing) ? d.indexing.join(" ") : "",
    Array.isArray(d.sdgGoals) ? d.sdgGoals.map((g) => `SDG ${g}`).join(" ") : "",
    Array.isArray(d.inventors) ? d.inventors.join(" ") : ""
  ];

  const haystack = parts.filter(Boolean).join(" ").toLowerCase();
  const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) return haystack.includes(q);
  return tokens.every((t) => haystack.includes(t));
}

export function sortRecordsByPubDateDesc(a, b) {
  const pa = getRecordPubMonthYear(a);
  const pb = getRecordPubMonthYear(b);
  const diff = (pb.year * 12 + pb.month) - (pa.year * 12 + pa.month);
  if (diff !== 0) return diff;
  return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
}

export function sortRecordsByCreatedDesc(a, b) {
  return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
}

export function getAuth() {
  const token = sessionStorage.getItem("token");
  let user = null;
  try {
    user = JSON.parse(sessionStorage.getItem("user") || "null");
  } catch {
    user = null;
  }
  return { token, user };
}

export function clearAuth() {
  sessionStorage.removeItem("token");
  sessionStorage.removeItem("user");
}

export async function apiFetch(endpoint, options = {}) {
  const { token } = getAuth();
  const isFormData = options.body instanceof FormData;
  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(!isFormData && options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {})
    }
  });

  if (res.status === 401) {
    clearAuth();
    window.location.replace("/login");
    throw new Error("Session expired. Please log in again.");
  }

  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error("Server returned an invalid response.");
  }

  if (!res.ok) {
    throw new Error(data.message || `Request failed (HTTP ${res.status})`);
  }

  return data;
}
