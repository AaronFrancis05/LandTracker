import { View } from "react-native";

import { Body, Button, Icon, Small } from "@/components/ui";
import { t } from "@/i18n";
import { useApp, useStore } from "@/lib/session/AppProvider";

/** Says where the user's work is: on this phone only, or saved online. */
export function SyncStatus() {
    const { store, syncState, syncNow, user } = useApp();
    const view = useStore();
    if (!user) return null;
    const entries = [...view.outbox().values()];
    const failed = entries.filter((entry) => entry.error).length;

    if (failed > 0) {
        return (
            <View className="gap-3">
                <View className="flex-row items-center gap-2">
                    <Icon name="warning-circle-fill" color="destructive" size={20} />
                    <Body>{t("sync.failed", { count: failed })}</Body>
                </View>
                <Button kind="secondary" label={t("settings.retry")} onPress={() => void store.retryFailed().then(syncNow)} />
            </View>
        );
    }
    const text =
        syncState === "saving" ? t("sync.saving") : entries.length > 0 ? t("sync.waiting", { count: entries.length }) : syncState === "done" ? t("sync.done") : null;
    if (!text) return null;
    return (
        <View accessibilityLiveRegion="polite" className="flex-row items-center gap-2">
            <Icon name={entries.length > 0 ? "device-mobile" : "cloud-check"} color="mutedForeground" size={20} />
            <Small>{text}</Small>
        </View>
    );
}
