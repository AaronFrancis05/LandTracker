import { ErrorState, Loading } from "@/components/ui";
import { t } from "@/i18n";
import { useApp } from "@/lib/session/AppProvider";

/** Shown until this person's land files have come to the phone for the first time. */
export function FirstDownload() {
    const { syncState, syncNow } = useApp();
    if (syncState === "idle" || syncState === "saving") return <Loading />;
    return <ErrorState message={syncState === "offline" ? t("common.offline") : undefined} onRetry={() => void syncNow()} />;
}
