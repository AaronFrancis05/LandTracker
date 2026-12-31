import { router } from "expo-router";

import { ConsentPoints } from "@/components/ConsentPoints";
import { Button, Group, Hint, Point, Row, Screen, Small } from "@/components/ui";
import { consent } from "@/content/consent";
import { isReviewed } from "@/content/types";
import { localized, t } from "@/i18n";
import { downloadMyData } from "@/lib/exportData";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";

/** Anyone can open this without an account. Its web address is the privacy link for the app stores. */
export default function Privacy() {
    const { user, features } = useApp();
    const { busy, error, run } = useAction();
    return (
        <Screen back title={t("privacy.title")} error={error} footer={user ? <Button kind="secondary" icon="download" label={t("settings.download")} busy={busy} onPress={() => void run(() => downloadMyData(features.helpers_enabled))} /> : undefined}>
            {isReviewed(consent) ? null : <Hint>{t("consent.draft")}</Hint>}
            <ConsentPoints look="open" />
            <Point icon="landmark" title={t("about.title")}>
                {t("about.notGovernment")}
            </Point>
            <Small>{localized(consent).age}</Small>
            <Group>
                <Row danger icon="trash" label={t("deleteAccount.title")} onPress={() => router.push("/delete-account")} />
            </Group>
        </Screen>
    );
}
