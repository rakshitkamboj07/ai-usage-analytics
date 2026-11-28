
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

/* =========================================
   Layout Components
   ========================================= */

import DashboardLayout from "../components/layout/DashboardLayout";

/* =========================================
   Application Pages
   ========================================= */

import Dashboard from "../features/dashboard/Dashboard";

import CopilotChat from "../pages/copilot-chat/CopilotChat";

import CopilotPaid from "../pages/copilot-paid/CopilotPaid";

import TeamsPremium from "../pages/teams-premium/TeamsPremium";

import Recommendations from "../pages/recommendations/Recommendations";

/* =========================================
   Centralized Navigation Configuration
   ========================================= */

import {
  APP_ROUTES,
  DEFAULT_ROUTE,
  allNavigationItems,
} from "../config/navigation";

/* =========================================
   Implemented Application Routes
   ========================================= */

const implementedRoutes = new Set<string>([
  APP_ROUTES.DASHBOARD,
  APP_ROUTES.COPILOT_CHAT,
  APP_ROUTES.COPILOT_PAID,
  APP_ROUTES.TEAMS_PREMIUM,
  APP_ROUTES.RECOMMENDATIONS,
]);

/* =========================================
   Temporary Pages for Sidebar Sections
   ========================================= */

function ComingSoon({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <section className="space-y-6">

      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {title}
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          {description}
        </p>
      </div>

      <div
        className="
          rounded-xl border border-slate-200
          bg-white p-8 shadow-sm
        "
      >
        <h2 className="text-lg font-semibold text-slate-800">
          Coming Soon
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          This section is currently under development.
        </p>
      </div>

    </section>
  );
}

/* =========================================
   AI Usage Pulse - Main Application
   ========================================= */

export default function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* Shared Application Layout */}

        <Route element={<DashboardLayout />}>

          {/* Default Application Page */}

          <Route
            index
            element={
              <Navigate
                to={DEFAULT_ROUTE}
                replace
              />
            }
          />

          {/* =================================
              PAGE 01 - Main Dashboard
              ================================= */}

          <Route
            path={APP_ROUTES.DASHBOARD}
            element={<Dashboard />}
          />

          {/* =================================
              PAGE 02 - Copilot Chat (Free)

              Engagement Segments
              Where People Use Copilot
              Surface Activity Across Year
              Top 15 Users by Prompts
              ================================= */}

          <Route
            path={APP_ROUTES.COPILOT_CHAT}
            element={<CopilotChat />}
          />

          {/* =================================
              PAGE 03 - M365 Copilot (Paid)

              App Adoption Among Paid Users
              Prompts by Cost Centre
              Seat-by-Seat Usage Table
              Employee Search and Filters
              Dynamic Pagination
              ================================= */}

          <Route
            path={APP_ROUTES.COPILOT_PAID}
            element={<CopilotPaid />}
          />

          {/* =================================
              PAGE 04 - Microsoft Teams Premium

              License Allocation KPI Cards
              Premium Features Used
              Meetings Per User
              Idle License Information

              Backend-ready analytics page
              ================================= */}

          <Route
            path={APP_ROUTES.TEAMS_PREMIUM}
            element={<TeamsPremium />}
          />

          {/* =================================
              PAGE 05 - Recommendations

              License Optimization
              Seat Optimization
              AI Adoption
              Training and Enablement
              User Engagement
              Cost Optimization

              Dynamic Recommendation Cards
              Priority Filtering
              Reporting Period
              Loading and Error States

              Backend-ready recommendations page
              ================================= */}

          <Route
            path={APP_ROUTES.RECOMMENDATIONS}
            element={<Recommendations />}
          />

          {/* =================================
              Redirect Previous Copilot Chat URL
              ================================= */}

          <Route
            path="/copilot-chat"
            element={
              <Navigate
                to={APP_ROUTES.COPILOT_CHAT}
                replace
              />
            }
          />

          {/* =================================
              Remaining Sidebar Pages

              Automatically displays Coming Soon
              for pages not yet implemented.
              ================================= */}

          {allNavigationItems
            .filter(
              (item) =>
                !implementedRoutes.has(item.path)
            )
            .map((item) => (
              <Route
                key={item.id}
                path={item.path}
                element={
                  <ComingSoon
                    title={item.label}
                    description={item.description}
                  />
                }
              />
            ))}

          {/* =================================
              Fallback Route
              ================================= */}

          <Route
            path="*"
            element={
              <Navigate
                to={DEFAULT_ROUTE}
                replace
              />
            }
          />

        </Route>

      </Routes>
    </BrowserRouter>
  );
}
