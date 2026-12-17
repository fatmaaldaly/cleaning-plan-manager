import { Link, router } from "expo-router";
import { useRef, useState } from "react";
import { StyleSheet, View, type TextInputInstance } from "react-native";
import { errorMessage } from "@/api/errors";
import { useAuth } from "@/auth/auth-provider";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/state-views";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";
import { AuthScreen } from "@/features/auth/auth-screen";
import { emailSchema, fieldError, nameSchema, passwordSchema } from "@/features/auth/validation";
import { spacing } from "@/theme/tokens";

interface Errors {
  name: string | null;
  email: string | null;
  password: string | null;
}

export default function RegisterScreen() {
  const { register } = useAuth();
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({ name: null, email: null, password: null });
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null);

  const submit = async () => {
    const next: Errors = {
      name: fieldError(nameSchema, name),
      email: fieldError(emailSchema, email),
      password: fieldError(passwordSchema, password),
    };
    setErrors(next);
    setFormError(null);
    if (next.name !== null || next.email !== null || next.password !== null) return;

    setSubmitting(true);
    try {
      const outcome = await register(name.trim(), email.trim(), password);
      if (!outcome.signedIn) {
        setConfirmationSentTo(email.trim());
        setSubmitting(false);
      }
    } catch (error) {
      setFormError(errorMessage(error));
      setSubmitting(false);
    }
  };

  if (confirmationSentTo !== null) {
    return (
      <AuthScreen title="Check your inbox" subtitle="One more step before you can sign in.">
        <EmptyState
          icon="mail-unread-outline"
          title="Confirm your email"
          message={`We sent a confirmation link to ${confirmationSentTo}. Open it, then sign in.`}
          actionLabel="Back to sign in"
          onAction={() => router.replace("/login")}
        />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="Create account"
      subtitle="New accounts join as cleaning staff. An admin assigns your rooms."
      footer={
        <View style={styles.footerRow}>
          <Text tone="muted">Already have an account?</Text>
          <Link href="/login" replace>
            <Text tone="primary" variant="bodyStrong">
              Sign in
            </Text>
          </Link>
        </View>
      }
    >
      {formError === null ? null : <Banner icon="alert-circle-outline" tone="overdue" message={formError} />}

      <TextField
        label="Full name"
        value={name}
        onChangeText={setName}
        error={errors.name}
        placeholder="e.g. Omar Farouk"
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
        editable={!submitting}
      />
      <TextField
        ref={emailRef}
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        placeholder="you@company.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        editable={!submitting}
      />
      <TextField
        ref={passwordRef}
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        placeholder="At least 8 characters"
        secret
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
        editable={!submitting}
      />

      <Button label="Create account" icon="person-add-outline" onPress={() => void submit()} loading={submitting} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  footerRow: { flexDirection: "row", gap: spacing.xs, flexWrap: "wrap", justifyContent: "center" },
});
