import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import LoginPage from "./pages/LoginPage";
import HomePage from "./pages/HomePage";
import ProfilePage from "./pages/ProfilePage";
import OverallEditPage from "./pages/OverallEditPage";
import InsertionPage from "./pages/InsertionPage";
import PublicationPage from "./pages/PublicationPage";
import ReportsPage from "./pages/ReportsPage";
import AllResearchReportsPage from "./pages/AllResearchReportsPage";
import StaffManagementPage from "./pages/StaffManagementPage";
import CategorySummaryPage from "./pages/CategorySummaryPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/edit" element={<OverallEditPage />} />
        <Route path="/insert/:category" element={<InsertionPage />} />
        <Route path="/publish/:category" element={<PublicationPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/all-research" element={<AllResearchReportsPage />} />
        <Route path="/staff-management" element={<StaffManagementPage />} />
        <Route path="/summary/:category" element={<CategorySummaryPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
