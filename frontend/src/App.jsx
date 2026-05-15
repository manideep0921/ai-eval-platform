import React from "react";
import { Routes, Route } from "react-router-dom";
import Sidebar from "./components/Sidebar.jsx";
import { ToastProvider } from "./components/Toast.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import EvaluatePage from "./pages/EvaluatePage.jsx";
import AdversarialPage from "./pages/AdversarialPage.jsx";
import HallucinationPage from "./pages/HallucinationPage.jsx";
import RegressionPage from "./pages/RegressionPage.jsx";
import SelfImprovePage from "./pages/SelfImprovePage.jsx";

export default function App() {
  return (
    <ToastProvider>
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="ml-56 flex-1 p-6 max-w-[1280px]">
          <ErrorBoundary>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/evaluate" element={<EvaluatePage />} />
              <Route path="/adversarial" element={<AdversarialPage />} />
              <Route path="/hallucination" element={<HallucinationPage />} />
              <Route path="/regression" element={<RegressionPage />} />
              <Route path="/self-improve" element={<SelfImprovePage />} />
            </Routes>
          </ErrorBoundary>
        </main>
      </div>
    </ToastProvider>
  );
}
