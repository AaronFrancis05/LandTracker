import { View } from "react-native";

import { Explain } from "@/components/Sheet";
import { Button, Notice } from "@/components/ui";
import { t } from "@/i18n";
import { useApp, useStore } from "@/lib/session/AppProvider";

/** A small sign for where the user's work is: on this phone only, or saved online. It says more when it is pressed. */
export function SyncSign() {
    const { syncState, user } = useApp();
    const waiting = useStore().outbox().size;
    if (!user) return null;
    if (syncState === "saving") return <Explain icon="arrows-clockwise" title={t("sync.saving")} body={t("sync.waitingHelp")} />;
    if (waiting > 0) return <Explain icon="device-mobile" color="warning" title={t("sync.waiting", { count: waiting })} body={t("sync.waitingHelp")} />;
    return syncState === "done" ? <Explain icon="cloud-check" color="success" title={t("sync.done")} body={t("sync.doneHelp")} /> : null;
}

/** In full view only when something has to be done about it. */
export function SyncProblem() {
    const { store, syncNow, user } = useApp();
    const failed = [...useStore().outbox().values()].filter((entry) => entry.error).length;
    if (!user || failed === 0) return null;
    return (
        <View className="gap-3">
            <Notice tone="problem">{t("sync.failed", { count: failed })}</Notice>
            <Button kind="secondary" label={t("settings.retry")} onPress={() => void store.retryFailed().then(syncNow)} />
        </View>
    );
}
