import { router } from "expo-router";

import { ConsentPoints } from "@/components/ConsentPoints";
import { Card, Group, Notice, Row, Screen } from "@/components/ui";
import { consent } from "@/content/consent";
import { isReviewed } from "@/content/types";
import { t } from "@/i18n";

/** Anyone can open this without an account. Its web address is the privacy link for the app stores. */
export default function Privacy() {
    return (
        <Screen back title={t("settings.privacy")}>
            {isReviewed(consent) ? null : <Notice icon="scales" iconColor="warning">{t("consent.draft")}</Notice>}
            <Card>
                <ConsentPoints />
            </Card>
            <Notice icon="info">{t("about.notGovernment")}</Notice>
            <Group>
                <Row icon="trash" label={t("deleteAccount.title")} onPress={() => router.push("/delete-account")} />
            </Group>
        </Screen>
    );
}
