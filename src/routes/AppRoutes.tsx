import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import LandingPage from "../pages/Landing/LandingPage";
import LoginPage from "../pages/Login/LoginPage";
import RegisterPage from "../pages/Register/RegisterPage";
import DashboardPage from "../pages/Dashboard/DashboardPage";
import MedicalRecordsPage from "../pages/MedicalRecords/MedicalRecordsPage";
import MedicinesPage from "../pages/Medicines/MedicinesPage";
import AppointmentsPage from "../pages/Appointments/AppointmentsPage";
import EmergencyProfilePage from "../pages/Emergency/EmergencyProfilePage";
import PublicEmergencyPage from "../pages/Emergency/PublicEmergencyPage";


function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>

        <Route
          path="/"
          element={<LandingPage />}
        />

        <Route
          path="/login"
          element={<LoginPage />}
        />

        <Route
          path="/register"
          element={<RegisterPage />}
        />

        <Route
          path="/dashboard"
          element={<DashboardPage />}
        />

        <Route
          path="/medical-records"
          element={<MedicalRecordsPage />}
        />

        <Route
          path="/medicines"
          element={<MedicinesPage />}
        />

        <Route
          path="/appointments"
          element={<AppointmentsPage />}
        />

        {/* Private emergency profile */}

        <Route
          path="/emergency"
          element={<EmergencyProfilePage />}
        />

        {/* Public emergency card */}

        <Route
          path="/emergency/public/:token"
          element={<PublicEmergencyPage />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default AppRoutes;