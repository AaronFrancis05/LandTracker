import { ErrorState, Screen } from "@/components/ui";
import { t } from "@/i18n";

export const NotFound = () => (
    <Screen back>
        <ErrorState message={t("common.notFound")} />
    </Screen>
);
