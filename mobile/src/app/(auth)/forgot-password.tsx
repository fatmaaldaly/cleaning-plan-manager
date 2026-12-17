import { router } from "expo-router";
import { useState } from "react";
import { errorMessage } from "@/api/errors";
import { api } from "@/api/endpoints";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/state-views";
import { TextField } from "@/components/ui/text-field";
import { AuthScreen } from "@/features/auth/auth-screen";
import { emailSchema, fieldError } from "@/features/auth/validation";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const back = () => (router.canGoBack() ? router.back() : router.replace("/login"));

  const submit = async () => {
    const problem = fieldError(emailSchema, email);
    setError(problem);
    setFormError(null);
    if (problem !== null) return;

    setSubmitting(true);
    try {
      await api.forgotPassword(email.trim());
      setSent(true);
    } catch (caught) {
      setFormError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <AuthScreen title="Check your inbox" subtitle="Password reset requested.">
        <EmptyState
          icon="mail-outline"
          title="Reset link sent"
          // The API answers the same way whether or not the account exists.
          message={`If an account exists for ${email.trim()}, you'll get an email with a link to choose a new password.`}
          actionLabel="Back to sign in"
          onAction={back}
        />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="Reset password" subtitle="Enter your account email and we'll send you a reset link.">
      {formError === null ? null : <Banner icon="alert-circle-outline" tone="overdue" message={formError} />}
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={error}
        placeholder="you@company.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="send"
        onSubmitEditing={() => void submit()}
        editable={!submitting}
      />
      <Button label="Send reset link" icon="paper-plane-outline" onPress={() => void submit()} loading={submitting} />
      <Button label="Back to sign in" variant="ghost" onPress={back} />
    </AuthScreen>
  );
}
