import { Link } from "expo-router";
import { useRef, useState } from "react";
import { StyleSheet, View, type TextInputInstance } from "react-native";
import { errorMessage } from "@/api/errors";
import { useAuth } from "@/auth/auth-provider";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";
import { AuthScreen } from "@/features/auth/auth-screen";
import { emailSchema, fieldError, loginPasswordSchema } from "@/features/auth/validation";
import { fonts, spacing } from "@/theme/tokens";

export default function LoginScreen() {
  const { state, signIn } = useAuth();
  const passwordRef = useRef<TextInputInstance>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email: string | null; password: string | null }>({ email: null, password: null });
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const expired = state.status === "signedOut" && state.reason === "expired";

  const submit = async () => {
    const next = { email: fieldError(emailSchema, email), password: fieldError(loginPasswordSchema, password) };
    setErrors(next);
    setFormError(null);
    if (next.email !== null || next.password !== null) return;

    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      // The root navigator's guard switches to the app once signed in.
    } catch (error) {
      setFormError(errorMessage(error));
      setSubmitting(false);
    }
  };

  return (
    <AuthScreen
      title="Welcome back"
      subtitle="Sign in to see today's rooms and record cleanings."
      footer={
        <View style={styles.footerRow}>
          <Text tone="muted">New to the team?</Text>
          <Link href="/register" replace>
            <Text tone="primary" variant="bodyStrong">
              Create an account
            </Text>
          </Link>
        </View>
      }
    >
      {expired && formError === null ? (
        <Banner icon="time-outline" tone="due" message="Your session expired. Please sign in again." />
      ) : null}
      {formError === null ? null : <Banner icon="alert-circle-outline" tone="overdue" message={formError} />}

      <TextField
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
        placeholder="Your password"
        secret
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
        editable={!submitting}
      />

      <Link href="/forgot-password" style={styles.forgot}>
        <Text tone="primary" variant="caption" style={styles.bold}>
          Forgot password?
        </Text>
      </Link>

      <Button label="Sign in" icon="log-in-outline" onPress={() => void submit()} loading={submitting} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  footerRow: { flexDirection: "row", gap: spacing.xs, flexWrap: "wrap", justifyContent: "center" },
  forgot: { alignSelf: "flex-end", marginTop: -spacing.sm },
  bold: { fontFamily: fonts.bodyBold },
});
