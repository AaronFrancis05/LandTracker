import { Redirect } from "expo-router";

import { ConsentPoints } from "@/components/ConsentPoints";
import { Button, ErrorState, Notice, Screen } from "@/components/ui";
import { t } from "@/i18n";
import { showDrafts } from "@/lib/content";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";

export default function Consent() {
    const { user, hasConsent, giveConsent, signOut } = useApp();
    const { busy, error, run } = useAction();
    if (!user || hasConsent) return <Redirect href="/" />;
    return (
        <Screen title={t("consent.title")}>
            {showDrafts ? <Notice>{t("consent.draft")}</Notice> : null}
            <ConsentPoints />
            {error ? <ErrorState message={t("common.offline")} /> : null}
            <Button label={t("consent.agree")} busy={busy} onPress={() => void run(giveConsent)} />
            <Button kind="secondary" label={t("consent.decline")} disabled={busy} onPress={() => void run(signOut)} />
        </Screen>
    );
}
