import { router } from "expo-router";

import { Button, EmptyState, Icon, Screen } from "@/components/ui";
import { t } from "@/i18n";

/** A link that goes nowhere. Without this file people see the framework's own page. */
export default function NotFoundPage() {
    return (
        <Screen footer={<Button label={t("common.home")} onPress={() => router.replace("/")} />}>
            <EmptyState title={t("common.notFound")} body={t("common.notFoundBody")}>
                <Icon name="map-trifold" size={48} color="mutedForeground" />
            </EmptyState>
        </Screen>
    );
}
