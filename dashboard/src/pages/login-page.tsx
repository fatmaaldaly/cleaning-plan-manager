import { CircleAlert, Clock, LogIn, Mail, QrCode, ScanLine, ShieldCheck, WifiOff } from "lucide-react";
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
      {/* Always the deep signage blue, whatever the theme. */}
      <section className="theme-light hidden bg-brand p-12 text-on-brand lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-plate bg-on-brand text-brand">
            <ScanLine className="size-5" aria-hidden />
          </span>
          <span className="font-display text-lg font-bold">Cleaning Plan</span>
        </div>

        <div className="max-w-md">
          {/* A room's door sign, as staff meet it in the corridor. */}
          <div aria-hidden className="mb-10 flex w-fit items-center gap-4 rounded-lg bg-surface py-4 pr-6 pl-4 text-fg">
            <span className="flex size-16 shrink-0 items-center justify-center rounded-plate bg-brand font-display text-2xl font-bold text-on-brand">
              2
            </span>
            <div>
              <div className="font-display text-lg leading-tight font-bold">Meeting Room A</div>
              <div className="mt-1 flex items-center gap-1.5 text-sm text-fg-muted">
                <QrCode className="size-4" /> Scan on arrival
              </div>
            </div>
          </div>
          <h1 className="font-display text-2xl leading-tight font-bold xl:text-[2.4rem] xl:leading-[1.15]">
            Proof that every room was cleaned, on time.
          </h1>
          <ul className="mt-8 space-y-4">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-on-brand/85">
                <Icon className="size-5 shrink-0" aria-hidden />
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-on-brand/70">OrderKing Egypt, Cairo</p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <span className="flex size-11 items-center justify-center rounded-plate bg-brand text-on-brand">
              <ScanLine className="size-5" aria-hidden />
            </span>
          </div>
          <h2 className="font-display text-2xl font-bold text-fg">Sign in</h2>
          <p className="mt-1 text-sm text-fg-muted">Admin accounts only. Cleaning staff use the mobile app.</p>

          {expired && formError === null ? (
            <div className="mt-6 flex items-start gap-2.5 rounded-md bg-due-soft px-3.5 py-3 text-sm text-due" role="status">
              <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
              Your session expired. Please sign in again.
            </div>
          ) : null}
          {formError === null ? null : (
            <div className="mt-6 flex items-start gap-2.5 rounded-md bg-overdue-soft px-3.5 py-3 text-sm text-overdue" role="alert">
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
                className="mt-2 text-sm font-bold text-brand hover:underline"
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
