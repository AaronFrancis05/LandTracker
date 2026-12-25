import { router } from "expo-router";

import { Steps } from "@/components/Sources";
import { Body, Button, Screen, Section } from "@/components/ui";
import { t } from "@/i18n";
import { useApp } from "@/lib/session/AppProvider";

/** Anyone can open this without the app. Google Play needs a web address that explains how to delete an account. */
export default function DeleteAccount() {
    const { user } = useApp();
    return (
        <Screen
            back
            title={t("deleteAccount.title")}
            footer={<Button label={t(user ? "deleteAccount.open" : "land.signIn")} onPress={() => router.push(user ? "/settings" : "/sign-in")} />}
        >
            <Body>{t("deleteAccount.intro")}</Body>
            <Steps steps={[t("deleteAccount.step1"), t("deleteAccount.step2"), t("deleteAccount.step3")]} />
            <Section title={t("deleteAccount.whatTitle")}>
                <Body>{t("deleteAccount.what")}</Body>
            </Section>
        </Screen>
    );
}
