import { NavLink } from "react-router-dom";
import { getAuth } from "../api";

export default function Navbar() {
  const { user } = getAuth();
  const isAdmin = user?.role === "admin";

  return (
    <header className="header no-print">
      <div className="logo">
        <NavLink to="/home">
          <img src="/kce_clg_logo.png" alt="KCE" />
        </NavLink>
      </div>

      <nav className="nav">
        <NavLink to="/home" className={({ isActive }) => (isActive ? "active" : "")}>
          Home
        </NavLink>

        {/* Item 7: Hide Reports page for Admin; Admin sees All Research Portal & Staff Management */}
        {!isAdmin && (
          <NavLink to="/reports" className={({ isActive }) => (isActive ? "active" : "")}>
            Reports
          </NavLink>
        )}

        {isAdmin && (
          <>
            <NavLink to="/all-research" className={({ isActive }) => (isActive ? "active" : "")}>
              All Research Portal
            </NavLink>
            <NavLink to="/staff-management" className={({ isActive }) => (isActive ? "active" : "")}>
              Staff Management
            </NavLink>
          </>
        )}
      </nav>

      <div className="profile">
        <NavLink to="/profile" aria-label="Profile">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
          </svg>
        </NavLink>
      </div>
    </header>
  );
}
