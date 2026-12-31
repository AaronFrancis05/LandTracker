import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";

import { Logo } from "@/components/Logo";
import { SocialSignIn } from "@/components/SocialSignIn";
import { Button, ErrorNote, Hint, Icon, Screen, Small, TextField, TextLink, Title, type FieldRef } from "@/components/ui";
import { consent } from "@/content/consent";
import { t } from "@/i18n";
import { isVisible } from "@/lib/content";
import { choosePassword, confirmEmail, createAccount, enter, enterWithApple, enterWithGoogle, finishGoogle, sendConfirmCode, sendPasswordCode } from "@/lib/session/signIn";
import { CODE_MAX, CODE_MIN, emailFrom, PASSWORD_MIN } from "@/lib/session/signInRules";
import { isBackendConfigured, signInWays } from "@/lib/supabase";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

const RESEND_SECONDS = 60;
const RETRY_MS = 20_000;

/** "code" confirms a new email. "reset" takes a code and a new password together. */
type Step = "new" | "old" | "code" | "forgot" | "reset";
type Field = "email" | "password" | "code";

const titles = { new: "signIn.newTitle", old: "signIn.oldTitle", code: "signIn.codeTitle", forgot: "signIn.forgotTitle", reset: "signIn.forgotTitle" } as const;
const actions = { new: "signIn.create", old: "signIn.title", code: "signIn.confirm", forgot: "signIn.send", reset: "signIn.savePassword" } as const;

export default function SignIn() {
    const params = useLocalSearchParams<{ start?: string; code?: string }>();
    const [step, setStep] = useState<Step>(params.start === "new" ? "new" : "old");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [code, setCode] = useState("");
    const passwordField = useRef<FieldRef>(null);
    const [wrong, setWrong] = useState<{ field: Field; text: string } | null>(null);
    const [resent, setResent] = useState(false);
    const [wait, setWait] = useState(0);
    // The page stays busy until the app has opened the person's own pages.
    const [done, setDone] = useState(false);
    const { data: ways, failed: waysFailed } = useLoad(signInWays, RETRY_MS);
    const { busy: working, error, setError, run } = useAction();
    const busy = working || done;

    useEffect(() => {
        if (wait === 0) return;
        const timer = setTimeout(() => setWait(wait - 1), 1000);
        return () => clearTimeout(timer);
    }, [wait]);

    // Back from Google.
    const answer = params.code;
    useEffect(() => {
        if (!answer) return;
        void run(async () => {
            await finishGoogle(answer);
            setDone(true);
        });
    }, [answer, run]);

    // We may not ask for an email before we can say how it will be used.
    if (!isVisible(consent)) {
        return (
            <Screen back title={t("signIn.title")}>
                <Hint icon="clock">{t("consent.hidden")}</Hint>
            </Screen>
        );
    }

    const go = (next: Step) => {
        setStep(next);
        setWrong(null);
        setError(null);
        setResent(false);
        setCode("");
        if (next !== "code") setPassword("");
    };
    const typed = (set: (text: string) => void) => (text: string) => {
        set(text);
        setWrong(null);
        setError(null);
    };
    const refuse = (field: Field, text: string) => setWrong({ field, text });

    const asksCode = step === "code" || step === "reset";
    const choosesPassword = step === "new" || step === "reset";
    const address = emailFrom(email);

    const submit = () => {
        if (!address) return refuse("email", t("signIn.emailWrong"));
        if (asksCode && code.length < CODE_MIN) return refuse("code", t("signIn.codeLength", { min: CODE_MIN }));
        if (choosesPassword && password.length < PASSWORD_MIN) return refuse("password", t("signIn.passwordRule", { min: PASSWORD_MIN }));
        if (step === "old" && !password) return refuse("password", t("signIn.passwordNeeded"));
        setResent(false);
        void run(async () => {
            if (step === "forgot") {
                await sendPasswordCode(address);
                go("reset");
                return setWait(RESEND_SECONDS);
            }
            if (step === "code") await confirmEmail(address, code);
            else if (step === "reset") await choosePassword(address, code, password);
            else if ((await (step === "new" ? createAccount : enter)(address, password)) === "code") {
                go("code");
                return setWait(RESEND_SECONDS);
            }
            setDone(true);
        });
    };
    const resend = () =>
        void run(async () => {
            if (!address) return;
            await (step === "reset" ? sendPasswordCode : sendConfirmCode)(address);
            setCode("");
            setResent(true);
            setWait(RESEND_SECONDS);
        });
    const social = (work: () => Promise<boolean>) => () => void run(async () => setDone(await work()));
    const errorOf = (field: Field) => (wrong?.field === field ? wrong.text : undefined);

    const first = step === "new" || step === "old";
    const lead = first ? t(step === "new" ? "signIn.newLead" : "signIn.oldLead") : step === "forgot" ? t("signIn.forgotBody") : t("signIn.codeSubtitle", { email: address ?? "" });
    const main = <Button label={t(actions[step])} busy={busy} disabled={!isBackendConfigured} onPress={submit} />;

    return (
        <Screen
            key={first ? "first" : step}
            back
            title={step === "forgot" || step === "reset" ? t("signIn.forgotBar") : undefined}
            lines={first ? "corner" : undefined}
            onBack={step === "code" || step === "forgot" ? () => go("old") : step === "reset" ? () => go("forgot") : undefined}
            footer={first ? undefined : main}
        >
            {first ? <Logo /> : null}
            <Title lead={lead}>{t(titles[step])}</Title>
            {isBackendConfigured ? null : <ErrorNote>{t("app.notConfigured")}</ErrorNote>}
            {first ? <SocialSignIn ways={ways} disabled={busy || (!ways && !waysFailed)} onGoogle={social(enterWithGoogle)} onApple={social(enterWithApple)} /> : null}

            {asksCode ? (
                <TextField
                    large
                    label={t("signIn.code")}
                    placeholder={t("example.code")}
                    value={code}
                    onChangeText={typed((text) => setCode(text.replace(/\D/g, "")))}
                    error={errorOf("code")}
                    keyboardType="number-pad"
                    autoComplete="one-time-code"
                    textContentType="oneTimeCode"
                    maxLength={CODE_MAX}
                    onSubmitEditing={step === "code" ? submit : undefined}
                />
            ) : (
                <TextField
                    label={t("signIn.email")}
                    placeholder={t("example.email")}
                    after={<Icon name="mail" size={22} />}
                    value={email}
                    onChangeText={typed(setEmail)}
                    error={errorOf("email")}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="username"
                    keyboardType="email-address"
                    returnKeyType={step === "forgot" ? "send" : "next"}
                    submitBehavior={step === "forgot" ? undefined : "submit"}
                    onSubmitEditing={step === "forgot" ? submit : () => passwordField.current?.focus()}
                />
            )}
            {step === "code" || step === "forgot" ? null : (
                <View>
                    <TextField
                        ref={passwordField}
                        secret
                        label={t(step === "reset" ? "signIn.newPassword" : "signIn.password")}
                        placeholder={t(choosesPassword ? "example.newPassword" : "example.password")}
                        help={choosesPassword ? t("signIn.passwordRule", { min: PASSWORD_MIN }) : undefined}
                        value={password}
                        onChangeText={typed(setPassword)}
                        error={errorOf("password")}
                        autoComplete={choosesPassword ? "new-password" : "current-password"}
                        textContentType={choosesPassword ? "newPassword" : "password"}
                        returnKeyType="go"
                        onSubmitEditing={submit}
                    />
                    {step === "old" ? (
                        <View className="items-end pt-1">
                            <TextLink label={t("signIn.forgot")} disabled={busy} onPress={() => go("forgot")} />
                        </View>
                    ) : null}
                </View>
            )}
            {step === "forgot" || step === "reset" ? <Hint icon="lock">{t("signIn.codeSecret")}</Hint> : null}
            {resent ? <Hint icon="mail-check">{t("signIn.resent")}</Hint> : null}
            {error ? <ErrorNote>{error}</ErrorNote> : null}
            {first ? main : null}

            {first ? (
                <View className="items-center">
                    <View className="flex-row flex-wrap items-center justify-center gap-x-2">
                        <Text className="text-md font-normal text-foreground">{t(step === "new" ? "signIn.haveOne" : "signIn.haveNone")}</Text>
                        <TextLink label={t(step === "new" ? "signIn.title" : "signIn.create")} disabled={busy} onPress={() => go(step === "new" ? "old" : "new")} />
                    </View>
                    {step === "new" ? <TextLink label={t("signIn.privacy")} onPress={() => router.push("/privacy")} /> : null}
                </View>
            ) : null}
            {asksCode ? wait > 0 ? <Small>{t("signIn.resendIn", { seconds: wait })}</Small> : <View className="items-start"><TextLink label={t("signIn.resend")} disabled={busy} onPress={resend} /></View> : null}
            {step === "code" ? (
                <View>
                    <Small>{t("signIn.codeNone")}</Small>
                    <View className="items-start">
                        <TextLink label={t("signIn.toOld")} disabled={busy} onPress={() => go("old")} />
                    </View>
                </View>
            ) : null}
        </Screen>
    );
}
