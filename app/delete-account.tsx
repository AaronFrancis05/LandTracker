import { router } from "expo-router";

import { Steps } from "@/components/Sources";
import { Button, Notice, Screen, Section } from "@/components/ui";
import { t } from "@/i18n";
import { downloadMyData } from "@/lib/exportData";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";

/** Anyone can open this without the app. Google Play needs a web address that explains how to delete an account. */
export default function DeleteAccount() {
    const { user, features } = useApp();
    const { busy, error, run } = useAction();
    return (
        <Screen
            back
            title={t("deleteAccount.title")}
            error={error}
            footer={
                <>
                    <Button label={t(user ? "deleteAccount.open" : "signIn.title")} onPress={() => (user ? router.navigate("/settings") : router.push("/sign-in"))} />
                    {user ? <Button kind="secondary" icon="download" label={t("settings.download")} busy={busy} onPress={() => void run(() => downloadMyData(features.helpers_enabled))} /> : null}
                </>
            }
        >
            <Notice tone="stop" title={t("deleteAccount.undo")}>
                {t("deleteAccount.what")}
            </Notice>
            <Section title={t("deleteAccount.how")}>
                <Steps steps={[t("deleteAccount.step1"), t("deleteAccount.step2"), t("deleteAccount.step3")]} />
            </Section>
        </Screen>
    );
}
