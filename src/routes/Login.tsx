import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useLocation, type Location } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import AuthLayout, { AuthLoading } from "../components/AuthLayout";
import {
  AuthApiError,
  fetchSignInMethods,
  type SignInMethods,
} from "../lib/authApi";
import { useAuth } from "../hooks/useAuth";

const ACCESS_MESSAGES = new Map([
  [
    "not_set_up",
    "That email isn't set up on this dashboard. Ask the owner to add you.",
  ],
  ["failed", "We couldn't confirm your sign-in. Please try again."],
  [
    "unavailable",
    "Sign-in by email is unavailable right now. Please try again in a few minutes.",
  ],
  ["off", "Sign-in by email isn't switched on. Use your password."],
]);

/** Where to go after sign-in: the page that asked for it, or the one a failed Access sign-in carried back. */
function returnPath(location: Location): string {
  const from = (location.state as { from?: string } | null)?.from;
  if (from) {
    return from;
  }
  // Anyone can write this one into a link, so it must stay on this site.
  const next = new URLSearchParams(location.search).get("next");
  if (!next?.startsWith("/") || !URL.canParse(next, window.location.origin)) {
    return "/";
  }
  const url = new URL(next, window.location.origin);
  return url.origin === window.location.origin &&
    !url.pathname.startsWith("//") &&
    url.pathname !== "/login"
    ? `${url.pathname}${url.search}${url.hash}`
    : "/";
}

function Login() {
  const location = useLocation();
  const { status, user, login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [methods, setMethods] = useState<SignInMethods | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchSignInMethods().then((result) => {
      if (!cancelled) {
        setMethods(result);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (status === "loading") {
    return <AuthLoading />;
  }

  const nextPath = returnPath(location);

  if (status === "authenticated" && user) {
    if (user.must_change_password) {
      return <Navigate to="/change-password" replace />;
    }
    // This redirect runs as soon as sign-in succeeds, so it carries the return path.
    return <Navigate to={nextPath} replace />;
  }

  if (!methods) {
    return <AuthLoading />;
  }

  const accessMessage = ACCESS_MESSAGES.get(
    new URLSearchParams(location.search).get("access") ?? "",
  );

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!username.trim() || !password) {
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await login(username.trim(), password);
    } catch (loginError) {
      if (loginError instanceof AuthApiError) {
        setError(loginError.message);
      } else {
        setError("Unable to sign in. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthLayout
      title="Sign in"
      description={
        methods.access
          ? "We email you a code. No password needed."
          : "Use your dashboard username and password."
      }
    >
      <div className="grid gap-4">
        {accessMessage ? (
          <p role="alert" className="text-sm text-destructive">
            {accessMessage}
          </p>
        ) : null}
        {methods.access ? (
          <>
            {/* A full page load: Cloudflare Access takes over from here. */}
            <Button asChild size="lg">
              <a href={`/api/auth/access?next=${encodeURIComponent(nextPath)}`}>
                Email me a code
              </a>
            </Button>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span aria-hidden className="h-px flex-1 bg-border" />
              or
              <span aria-hidden className="h-px flex-1 bg-border" />
            </div>
          </>
        ) : null}
        <form onSubmit={(event) => void submit(event)} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="auth-username">Username</Label>
            <Input
              id="auth-username"
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              required
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="auth-password">Password</Label>
            <Input
              id="auth-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </div>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <Button
            type="submit"
            size="lg"
            variant={methods.access ? "outline" : "default"}
            disabled={saving}
          >
            {saving ? "Signing in..." : "Sign in"}
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}

export default Login;
