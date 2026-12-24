import { Redirect } from "expo-router";

import { ConsentPoints } from "@/components/ConsentPoints";
import { Button, Card, ErrorState, Notice, Screen } from "@/components/ui";
import { t } from "@/i18n";
import { showDrafts } from "@/lib/content";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";

export default function Consent() {
    const { user, hasConsent, giveConsent, signOut } = useApp();
    const { busy, error, run } = useAction();
    if (!user || hasConsent) return <Redirect href="/" />;
    return (
        <Screen
            title={t("consent.title")}
            footer={
                <>
                    <Button label={t("consent.agree")} busy={busy} onPress={() => void run(giveConsent)} />
                    <Button kind="quiet" label={t("consent.decline")} disabled={busy} onPress={() => void run(signOut)} />
                </>
            }
        >
            {error ? <ErrorState message={t("common.offline")} /> : null}
            <Card>
                <ConsentPoints />
            </Card>
            {showDrafts ? <Notice tone="warning">{t("consent.draft")}</Notice> : null}
        </Screen>
    );
}
