import { Loading } from "@/components/Skeleton";
import { ErrorState } from "@/components/ui";
import { useApp } from "@/lib/session/AppProvider";

/** Shown until this person's land files have come to the phone for the first time. */
export function FirstDownload({ shape }: { shape: "land" | "page" }) {
    const { syncState, syncNow } = useApp();
    if (syncState === "idle" || syncState === "saving") return <Loading shape={shape} />;
    return <ErrorState offline={syncState === "offline"} onRetry={() => void syncNow()} />;
}
