
import * as React from "react";
import { FileText, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { login, signup, type AuthResponse } from "@/lib/auth";

interface AuthPageProps {
  onAuthenticated: (data: AuthResponse) => void;
}

export function AuthPage({ onAuthenticated }: AuthPageProps) {
  const [isSignup, setIsSignup] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  const [form, setForm] = React.useState({
    email: "",
    password: "",
    full_name: "",
    firm_name: "",
  });

  const updateField = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = isSignup
        ? await signup(form)
        : await login({
            email: form.email,
            password: form.password,
          });

      onAuthenticated(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <FileText className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold text-foreground">
            Practice Desk
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Document intelligence for accounting teams
          </p>
        </div>

        <div className="rounded-card border border-border bg-surface p-6 shadow-subtle sm:p-8">
          <h2 className="text-lg font-semibold text-foreground">
            {isSignup ? "Create your account" : "Welcome back"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {isSignup
              ? "Set up your account and accounting firm."
              : "Sign in to access your workspace."}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {isSignup && (
              <>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-foreground">
                    Full name
                  </label>
                  <Input
                    value={form.full_name}
                    onChange={(e) => updateField("full_name", e.target.value)}
                    placeholder="Your full name"
                    minLength={2}
                    required
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-foreground">
                    Firm name
                  </label>
                  <Input
                    value={form.firm_name}
                    onChange={(e) => updateField("firm_name", e.target.value)}
                    placeholder="Your accounting firm"
                    minLength={2}
                    required
                  />
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground">
                Email address
              </label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground">
                Password
              </label>
              <Input
                type="password"
                value={form.password}
                onChange={(e) => updateField("password", e.target.value)}
                placeholder="Enter your password"
                minLength={isSignup ? 8 : 1}
                autoComplete={isSignup ? "new-password" : "current-password"}
                required
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-control border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={loading}
            >
              {loading
                ? "Please wait..."
                : isSignup
                  ? "Create account"
                  : "Sign in"}
            </Button>
          </form>

          <div className="mt-6 border-t border-border pt-5 text-center">
            <p className="text-sm text-muted-foreground">
              {isSignup ? "Already have an account?" : "New to Practice Desk?"}
              {" "}
              <button
                type="button"
                onClick={() => {
                  setIsSignup((prev) => !prev);
                  setError("");
                }}
                className="font-semibold text-accent hover:underline"
              >
                {isSignup ? "Sign in" : "Create account"}
              </button>
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="h-4 w-4" />
          Secure, firm-isolated document workspaces
        </div>
      </div>
    </main>
  );
}

export default AuthPage;
