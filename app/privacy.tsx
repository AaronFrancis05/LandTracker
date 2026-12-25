import { router } from "expo-router";

import { ConsentPoints } from "@/components/ConsentPoints";
import { Body, Card, Group, Notice, Row, Screen } from "@/components/ui";
import { consent } from "@/content/consent";
import { isReviewed } from "@/content/types";
import { t } from "@/i18n";

/** Anyone can open this without an account. Its web address is the privacy link for the app stores. */
export default function Privacy() {
    return (
        <Screen back title={t("settings.privacy")}>
            {isReviewed(consent) ? null : <Notice tone="warning">{t("consent.draft")}</Notice>}
            <Card>
                <ConsentPoints />
            </Card>
            <Body>{t("about.notGovernment")}</Body>
            <Group>
                <Row icon="trash-outline" label={t("deleteAccount.title")} onPress={() => router.push("/delete-account")} />
            </Group>
        </Screen>
    );
}
