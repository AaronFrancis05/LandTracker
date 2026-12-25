import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { Contours } from "@/components/Contours";
import { Mark } from "@/components/Mark";
import { Body, Button, ErrorState, Notice, Screen, TextField } from "@/components/ui";
import { consent } from "@/content/consent";
import { t } from "@/i18n";
import { isVisible } from "@/lib/content";
import { useApp } from "@/lib/session/AppProvider";
import { isBackendConfigured, supabase } from "@/lib/supabase";
import { useAction } from "@/lib/useAction";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Supabase lets the project choose 6 to 10 digits. */
const CODE_MIN = 6;
const CODE_MAX = 10;
const RESEND_SECONDS = 60;

/** Plain words for what went wrong. Never shows the server's own text. */
function explain(error: { status?: number; code?: string; name?: string }, fallback: string): string {
    if (error.name === "AuthRetryableFetchError" || error.status === 0) return t("common.offline");
    if (error.status === 429) return t("signIn.tooMany");
    return fallback;
}

export default function SignIn() {
    const { user } = useApp();
    const [email, setEmail] = useState("");
    const [code, setCode] = useState("");
    const [password, setPassword] = useState("");
    const [usesPassword, setUsesPassword] = useState(false);
    const [sent, setSent] = useState(false);
    const [resent, setResent] = useState(false);
    const [wait, setWait] = useState(0);
    const { busy, error, setError, run } = useAction();

    useEffect(() => {
        if (wait === 0) return;
        const timer = setTimeout(() => setWait(wait - 1), 1000);
        return () => clearTimeout(timer);
    }, [wait]);

    if (user) return <Redirect href="/" />;
    // We may not ask for an email before we can say how it will be used.
    if (!isVisible(consent)) {
        return (
            <Screen back title={t("signIn.title")}>
                <Notice icon="clock">{t("consent.hidden")}</Notice>
            </Screen>
        );
    }

    const address = email.trim().toLowerCase();
    const send = (again: boolean) => {
        if (!EMAIL.test(address)) return setError(t("signIn.emailWrong"));
        void run(async () => {
            const { error: failure } = await supabase.auth.signInWithOtp({ email: address });
            if (failure) throw new Error(explain(failure, t("signIn.failed")));
            setSent(true);
            setResent(again);
            setCode("");
            setWait(RESEND_SECONDS);
        });
    };
    const verify = () => {
        if (code.length < CODE_MIN) return setError(t("signIn.codeLength", { min: CODE_MIN }));
        setResent(false);
        void run(async () => {
            const { error: failure } = await supabase.auth.verifyOtp({ email: address, token: code, type: "email" });
            if (failure) throw new Error(explain(failure, t("signIn.wrongCode")));
        });
    };

    /** For store reviewers, who cannot open the email with the code. Nobody can make a password in the app. */
    const enter = () => {
        if (!EMAIL.test(address)) return setError(t("signIn.emailWrong"));
        void run(async () => {
            const { error: failure } = await supabase.auth.signInWithPassword({ email: address, password });
            if (failure) throw new Error(explain(failure, t("signIn.wrongPassword")));
        });
    };
    const submit = () => (usesPassword ? enter() : send(false));

    if (!sent) {
        return (
            <Screen
                back
                photo={<Cover />}
                title={t("signIn.title")}
                footer={
                    <Button
                        label={t(usesPassword ? "signIn.verify" : "signIn.send")}
                        busy={busy}
                        disabled={!isBackendConfigured || !address || (usesPassword && !password)}
                        onPress={submit}
                    />
                }
            >
                <Body>{t(usesPassword ? "signIn.passwordHelp" : "signIn.subtitle")}</Body>
                {isBackendConfigured ? null : <ErrorState message={t("app.notConfigured")} />}
                <TextField
                    label={t("signIn.email")}
                    value={email}
                    onChangeText={(text) => {
                        setEmail(text);
                        setError(null);
                    }}
                    error={error}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    keyboardType="email-address"
                    returnKeyType={usesPassword ? "next" : "send"}
                    onSubmitEditing={usesPassword ? undefined : submit}
                />
                {usesPassword ? (
                    <TextField
                        label={t("signIn.password")}
                        value={password}
                        onChangeText={(text) => {
                            setPassword(text);
                            setError(null);
                        }}
                        secureTextEntry
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="current-password"
                        onSubmitEditing={submit}
                    />
                ) : null}
                <Button
                    kind="quiet"
                    label={t(usesPassword ? "signIn.useCode" : "signIn.usePassword")}
                    disabled={busy}
                    onPress={() => {
                        setUsesPassword(!usesPassword);
                        setPassword("");
                        setError(null);
                    }}
                />
            </Screen>
        );
    }
    return (
        <Screen
            photo={<Cover />}
            title={t("signIn.codeTitle")}
            onBack={() => {
                setSent(false);
                setError(null);
            }}
            footer={<Button label={t("signIn.verify")} busy={busy} disabled={code.length < CODE_MIN} onPress={verify} />}
        >
            <Body>{t("signIn.codeSubtitle", { email: address })}</Body>
            {resent ? <Notice icon="envelope-simple">{t("signIn.resent")}</Notice> : null}
            <TextField
                large
                label={t("signIn.code")}
                value={code}
                onChangeText={(text) => {
                    setCode(text.replace(/\D/g, ""));
                    setError(null);
                }}
                error={error}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={CODE_MAX}
                onSubmitEditing={verify}
            />
            {wait > 0 ? <Body muted>{t("signIn.resendIn", { seconds: wait })}</Body> : <Button kind="quiet" label={t("signIn.resend")} disabled={busy} onPress={() => send(true)} />}
        </Screen>
    );
}

const Cover = () => (
    <Contours green>
        <View className="items-center justify-center pb-6 pt-4" style={{ height: 190 }}>
            <Mark size={144} findAt={250} />
        </View>
    </Contours>
);
