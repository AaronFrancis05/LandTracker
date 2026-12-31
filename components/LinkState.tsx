import { Loading } from "@/components/Skeleton";
import { EmptyState, ErrorState, Screen } from "@/components/ui";
import { t } from "@/i18n";
import type { Refused } from "@/lib/report/link";

/** A page that opened from a link and cannot show what is behind it: it loads, it has no internet, the link is over, or it is not for this account. */
export function LinkState({ state, onRetry }: { state: "loading" | "offline" | "gone" | Refused; onRetry(): void }) {
    if (state === "loading") {
        return (
            <Screen back>
                <Loading shape="page" />
            </Screen>
        );
    }
    return (
        <Screen back middle lines={state === "offline" ? undefined : "page"}>
            {state === "offline" ? <ErrorState offline onRetry={onRetry} /> : <EmptyState icon={state === "gone" ? "unlink" : "lock"} title={t(`link.${state}`)} body={t(`link.${state}Body`)} />}
        </Screen>
    );
}
