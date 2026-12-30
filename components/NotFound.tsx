import { FirstDownload } from "@/components/FirstDownload";
import { EmptyState, Screen } from "@/components/ui";
import { t } from "@/i18n";
import { useApp, useStore } from "@/lib/session/AppProvider";
import { DOWNLOADED } from "@/lib/store/sync";

export const NotFound = () => (
    <Screen back>
        <EmptyState icon="file-text" title={t("common.notFound")} body={t("common.notFoundBody")} />
    </Screen>
);

/** For a land file that is not on this phone. On a new phone it may still be on its way. */
export function NoLandFile() {
    const { user } = useApp();
    const store = useStore();
    if (!user || store.meta(DOWNLOADED)) return <NotFound />;
    return (
        <Screen back>
            <FirstDownload shape="page" />
        </Screen>
    );
}
