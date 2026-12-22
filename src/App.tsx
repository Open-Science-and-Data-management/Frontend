import React from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { MainLayout } from "./layouts/MainLayout";
import AppRoutes from "./routes/AppRoutes";
import { Login, Register } from "./pages/login";
import { Landing } from "./pages/landing";
import { useAuthStore, useCurrentUser } from "./store/authStore";
import { useLocale, useT } from "./i18n";

/**
 * A tab opened anew, while the server confirms who's signed in on it: the
 * person the browser remembers may be someone else by now.
 */
const CheckingSession: React.FC = () => {
  const say = useT();
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex min-h-screen items-center justify-center text-sm text-muted-foreground"
    >
      {say("auth.checkingSession")}
    </div>
  );
};

/**
 * Everything but the public pages needs someone signed in. Signed out, the
 * front door ("/") is the landing page; any deeper link goes to sign-in and
 * comes back afterwards.
 */
const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const checking = useAuthStore((s) => s.checking);
  const user = useCurrentUser();
  const location = useLocation();
  if (checking) return <CheckingSession />;
  if (!user) {
    if (location.pathname === "/") return <Landing />;
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <>{children}</>;
};

/** Sign in and Sign up are for people who aren't in yet. */
const SignedOutOnly: React.FC<{ children: React.ReactElement }> = ({
  children,
}) => {
  const checking = useAuthStore((s) => s.checking);
  const user = useCurrentUser();
  if (checking) return <CheckingSession />;
  return user ? <Navigate to="/" replace /> : children;
};

const App: React.FC = () => {
  // Subscribing here re-renders the whole app when the language changes, so
  // text read outside hooks (translate, the DCC checklist's t) follows too.
  useLocale();
  return (
    <Routes>
      {/* Outside the shell: no sidebar or navbar before you've signed in. */}
      <Route
        path="/login"
        element={
          <SignedOutOnly>
            <Login />
          </SignedOutOnly>
        }
      />
      <Route
        path="/register"
        element={
          <SignedOutOnly>
            <Register />
          </SignedOutOnly>
        }
      />
      {/* The landing page, reachable whether signed in or not. */}
      <Route path="/welcome" element={<Landing />} />
      <Route
        path="/*"
        element={
          <RequireAuth>
            <MainLayout>
              <AppRoutes />
            </MainLayout>
          </RequireAuth>
        }
      />
    </Routes>
  );
};

export default App;
