import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import AppShell from "./components/AppShell";
import { AuthLoading } from "./components/AuthLayout";
import ErrorBoundary from "./components/ErrorBoundary";
import { AuthProvider } from "./context/AuthProvider";
import { ProfileProvider } from "./context/ProfileProvider";
import { useAuth } from "./hooks/useAuth";
import ContestReplay from "./routes/ContestReplay";
import ContestStandings from "./routes/ContestStandings";
import AdminUsers from "./routes/AdminUsers";
import ChangePassword from "./routes/ChangePassword";
import DesignSystem from "./routes/DesignSystem";
import Health from "./routes/Health";
import History from "./routes/History";
import Landing from "./routes/Landing";
import Live from "./routes/Live";
import Login from "./routes/Login";
import MyContests from "./routes/MyContests";
import Settings from "./routes/Settings";
import Shifts from "./routes/Shifts";
import Sport from "./routes/Sport";

function RequireAuthenticatedLayout() {
  const location = useLocation();
  const { status, user } = useAuth();

  if (status === "loading") {
    return <AuthLoading />;
  }

  if (status !== "authenticated" || !user) {
    const { pathname, search, hash } = location;
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${pathname}${search}${hash}` }}
      />
    );
  }

  if (user.must_change_password && location.pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }

  return <AppShell />;
}

function LiveRoute() {
  const location = useLocation();
  return (
    <ErrorBoundary key={location.pathname} label="Live">
      <Live />
    </ErrorBoundary>
  );
}

function RequireOwner() {
  const { status, user } = useAuth();

  if (status === "loading") {
    return <AuthLoading />;
  }

  if (status !== "authenticated" || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== "owner") {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

function App() {
  return (
    <AuthProvider>
      <ProfileProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/change-password" element={<ChangePassword />} />

          <Route element={<RequireAuthenticatedLayout />}>
            {import.meta.env.DEV ? (
              <Route path="/dev/ui" element={<DesignSystem />} />
            ) : null}
            <Route index element={<Landing />} />
            <Route path="/latest" element={<Navigate to="/" replace />} />
            <Route path="/live/:sport" element={<LiveRoute />} />
            <Route path="/history" element={<History />} />
            <Route path="/history/:timestamp" element={<History />} />
            <Route path="/my-contests" element={<MyContests />} />
            <Route
              path="/my-contests/:contestId"
              element={<ContestStandings />}
            />
            <Route
              path="/my-contests/:contestId/replay"
              element={<ContestReplay />}
            />
            <Route path="/sport/:sport" element={<Sport />} />
            <Route path="/health" element={<Health />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/shifts/:sport" element={<Shifts />} />
            {/* Old Timeline addresses open the same sport's Summary. */}
            <Route
              path="/shifts/:sport/timeline"
              element={<Navigate to=".." relative="path" replace />}
            />
            <Route element={<RequireOwner />}>
              <Route path="/admin/users" element={<AdminUsers />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </ProfileProvider>
    </AuthProvider>
  );
}

export default App;
