import { useEffect, useState } from "react";
import { Eye, EyeOff, Loader2, Lock, Mail, Wallet } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

export function LoginPage() {
  const { login, setup } = useAuth();
  const [setupRequired, setSetupRequired] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .getAuthStatus()
      .then((status) => setSetupRequired(status.setup_required))
      .catch(() => setSetupRequired(false));
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (setupRequired && password !== confirmPassword) {
      setError("As senhas não coincidem.");
      return;
    }

    setSubmitting(true);
    try {
      if (setupRequired) {
        await setup(email, password);
      } else {
        await login(email, password);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível entrar.");
    } finally {
      setSubmitting(false);
    }
  }

  if (setupRequired === null) {
    return (
      <LoginShell>
        <div className="flex flex-col items-center gap-3 animate-login-fade">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Carregando...</p>
        </div>
      </LoginShell>
    );
  }

  return (
    <LoginShell>
      <div className="w-full max-w-[420px] animate-login-rise">
        <header className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25 animate-login-float">
            <Wallet className="h-7 w-7" strokeWidth={2.25} />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Money Control</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {setupRequired
              ? "Configure a conta de acesso da família"
              : "Entre para acessar o controle financeiro"}
          </p>
        </header>

        <form
          className="rounded-2xl border border-border/80 bg-card/90 p-6 shadow-xl shadow-slate-900/5 backdrop-blur-sm sm:p-8"
          onSubmit={handleSubmit}
        >
          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="Seu email"
                  className="h-11 bg-muted/50 pl-10 transition-shadow focus-visible:bg-background"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={setupRequired ? "new-password" : "current-password"}
                  required
                  minLength={8}
                  placeholder="Sua senha"
                  className="h-11 bg-muted/50 pl-10 pr-11 transition-shadow focus-visible:bg-background"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  type="button"
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {setupRequired && (
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirmar senha</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    placeholder="Repita a senha"
                    className="h-11 bg-muted/50 pl-10 pr-11 transition-shadow focus-visible:bg-background"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                  />
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword ? "Ocultar confirmação" : "Mostrar confirmação"
                    }
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {error && <Alert variant="error">{error}</Alert>}

            <Button
              type="submit"
              className="h-11 w-full gap-2 text-sm font-semibold shadow-md shadow-primary/20 transition-all hover:shadow-lg hover:shadow-primary/25"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Aguarde...
                </>
              ) : setupRequired ? (
                "Criar conta e entrar"
              ) : (
                "Entrar"
              )}
            </Button>
          </div>
        </form>
      </div>
    </LoginShell>
  );
}

function LoginShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,hsl(221_83%_53%/0.18),transparent),radial-gradient(ellipse_60%_50%_at_100%_100%,hsl(221_83%_53%/0.08),transparent),hsl(var(--background))]"
        aria-hidden
      />
      <div
        className={cn(
          "pointer-events-none absolute inset-0 opacity-[0.4]",
          "bg-[linear-gradient(to_right,hsl(220_14%_90%/0.6)_1px,transparent_1px),linear-gradient(to_bottom,hsl(220_14%_90%/0.6)_1px,transparent_1px)]",
          "bg-[size:48px_48px]",
          "[mask-image:radial-gradient(ellipse_70%_60%_at_50%_40%,black,transparent)]",
        )}
        aria-hidden
      />
      <div className="relative z-10 w-full flex justify-center">{children}</div>
    </div>
  );
}
