import { router } from "expo-router";

import { FirstDownload } from "@/components/FirstDownload";
import { Button, EmptyState, Screen } from "@/components/ui";
import { t } from "@/i18n";
import { useApp, useStore } from "@/lib/session/AppProvider";
import { DOWNLOADED } from "@/lib/store/sync";

/** A link that goes nowhere, or something that is no longer there. */
export function NotFound({ back = true }: { back?: boolean }) {
    const { features, user } = useApp();
    return (
        <Screen
            back={back}
            middle
            lines="page"
            footer={
                <>
                    <Button label={t(user ? "common.home" : "common.start")} onPress={() => router.replace("/")} />
                    {user && features.marketplace_enabled ? <Button kind="secondary" label={t("find.title")} onPress={() => router.replace("/find")} /> : null}
                </>
            }
        >
            <EmptyState icon="unlink" title={t("common.notFound")} body={t("common.notFoundBody")} />
        </Screen>
    );
}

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
