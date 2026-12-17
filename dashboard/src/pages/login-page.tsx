import { CircleAlert, Clock, LogIn, Mail, QrCode, ShieldCheck, Sparkles, WifiOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { api } from "@/api/endpoints";
import { errorMessage } from "@/api/errors";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/form-controls";
import { toast } from "sonner";

const emailSchema = z.string().trim().max(254).pipe(z.email({ error: "Enter a valid email address" }));

function fieldError(schema: z.ZodType, value: string): string | null {
  const result = schema.safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? "Invalid value");
}

const FEATURES = [
  { icon: QrCode, text: "A cleaning only counts after a QR scan in the room" },
  { icon: WifiOff, text: "Offline scans sync later, with their original time" },
  { icon: ShieldCheck, text: "Every scan is sealed in a tamper-evident audit chain" },
];

export function LoginPage() {
  const { state, signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email: string | null; password: string | null }>({ email: null, password: null });
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const expired = state.status === "signedOut" && state.reason === "expired";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const next = {
      email: fieldError(emailSchema, email),
      password: password === "" ? "Password is required" : null,
    };
    setErrors(next);
    setFormError(null);
    if (next.email !== null || next.password !== null) return;

    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      // The router guard moves to the dashboard once signed in.
    } catch (error) {
      setFormError(error instanceof Error && error.name === "NotAdminError" ? error.message : errorMessage(error));
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-[#0F766E] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="absolute -top-32 -right-32 size-96 rounded-full bg-white/10 blur-3xl"
        />
        <div aria-hidden className="absolute -bottom-40 -left-24 size-[28rem] rounded-full bg-teal-300/20 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
            <Sparkles className="size-5" aria-hidden />
          </span>
          <span className="text-lg font-semibold">Cleaning Plan</span>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-4xl leading-tight font-bold tracking-tight">Proof that every room was cleaned, on time.</h1>
          <ul className="mt-8 space-y-4">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-teal-50">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10">
                  <Icon className="size-4" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-teal-100/80">OrderKing Egypt · Cairo</p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <span className="flex size-11 items-center justify-center rounded-xl bg-brand text-on-brand">
              <Sparkles className="size-5" aria-hidden />
            </span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-fg">Sign in</h2>
          <p className="mt-1 text-sm text-fg-muted">Admin accounts only. Cleaning staff use the mobile app.</p>

          {expired && formError === null ? (
            <div className="mt-6 flex items-start gap-2.5 rounded-lg bg-due-soft px-3.5 py-3 text-sm text-due" role="status">
              <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
              Your session expired. Please sign in again.
            </div>
          ) : null}
          {formError === null ? null : (
            <div className="mt-6 flex items-start gap-2.5 rounded-lg bg-overdue-soft px-3.5 py-3 text-sm text-overdue" role="alert">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {formError}
            </div>
          )}

          <form noValidate onSubmit={(event) => void submit(event)} className="mt-6 space-y-4">
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              error={errors.email}
              disabled={submitting}
              autoFocus
            />
            <div>
              <TextField
                label="Password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                error={errors.password}
                disabled={submitting}
              />
              <button
                type="button"
                onClick={() => setResetOpen(true)}
                className="mt-2 text-sm font-medium text-brand hover:underline"
              >
                Forgot password?
              </button>
            </div>
            <Button type="submit" icon={LogIn} loading={submitting} className="w-full">
              Sign in
            </Button>
          </form>
        </div>
      </section>

      {/* Mounted only while open, so it starts from the email typed in the form. */}
      {resetOpen ? <ForgotPasswordDialog open onClose={() => setResetOpen(false)} initialEmail={email} /> : null}
    </div>
  );
}

function ForgotPasswordDialog({ open, onClose, initialEmail }: { open: boolean; onClose: () => void; initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const send = async () => {
    const problem = fieldError(emailSchema, email);
    setError(problem);
    if (problem !== null) return;
    setSending(true);
    try {
      await api.forgotPassword(email.trim());
      // The API answers the same way whether or not the account exists.
      toast.success("Check your inbox", { description: `If ${email.trim()} has an account, a reset link is on its way.` });
      onClose();
    } catch (caught) {
      toast.error("Couldn't send the reset link", { description: errorMessage(caught) });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Reset your password"
      description="We'll email you a link to choose a new password."
      size="sm"
      onSubmit={() => void send()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={sending}>
            Cancel
          </Button>
          <Button type="submit" icon={Mail} loading={sending}>
            Send reset link
          </Button>
        </>
      }
    >
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={error}
      />
    </Dialog>
  );
}
