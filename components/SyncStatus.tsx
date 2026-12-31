import { useState } from "react";

import { Sheet } from "@/components/Sheet";
import { Body, ErrorNote, IconButton, type IconName } from "@/components/ui";
import { t } from "@/i18n";
import { useApp, useStore } from "@/lib/session/AppProvider";

/** A small sign for where the user's work is: on this phone only, or saved online. It says more when it is pressed. */
export function SyncSign() {
    const { syncState, user } = useApp();
    const waiting = useStore().outbox().size;
    const [open, setOpen] = useState(false);
    if (!user) return null;
    const says: { icon: IconName; title: string; body: string } | null =
        syncState === "saving"
            ? { icon: "refresh", title: t("sync.saving"), body: t("sync.waitingHelp") }
            : waiting > 0
              ? { icon: "smartphone", title: t("sync.waiting", { count: waiting }), body: t("sync.waitingHelp") }
              : syncState === "done"
                ? { icon: "cloud-check", title: t("sync.done"), body: t("sync.doneHelp") }
                : null;
    if (!says) return null;
    return (
        <>
            <IconButton icon={says.icon} size={28} label={says.title} onPress={() => setOpen(true)} />
            {open ? (
                <Sheet title={says.title} onClose={() => setOpen(false)}>
                    <Body muted>{says.body}</Body>
                </Sheet>
            ) : null}
        </>
    );
}

/** In full view only when something has to be done about it. */
export function SyncProblem() {
    const { store, syncNow, user } = useApp();
    const failed = [...useStore().outbox().values()].filter((entry) => entry.error).length;
    if (!user || failed === 0) return null;
    return <ErrorNote onRetry={() => void store.retryFailed().then(syncNow)}>{t("sync.failed", { count: failed })}</ErrorNote>;
}
