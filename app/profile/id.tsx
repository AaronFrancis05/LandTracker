import { useCallback } from "react";

import { SendId } from "@/components/market/SendId";
import { Loading } from "@/components/Skeleton";
import { Body, Card, EmptyState, ErrorState, Notice, Screen, Section } from "@/components/ui";
import { t } from "@/i18n";
import { readSellerId } from "@/lib/account";
import { formatDate } from "@/lib/format";
import type { SellerIdNow } from "@/lib/market/sellerId";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

/** Only for someone who sells land. A buyer is never asked for an ID. */
export default function SellerIdPage() {
    const { user, store, features } = useApp();
    const userId = user?.id;
    const selling = features.marketplace_enabled && userId;
    const { data, failed, reload, retry } = useLoad(useCallback(async () => (selling ? readSellerId(store, selling) : null), [store, selling]));
    const { busy, error, run } = useAction();
    const act = (work: () => Promise<unknown>) =>
        void run(async () => {
            await work();
            await reload();
        });
    return (
        <Screen back title={t("nationalId.title")} error={error}>
            {data === undefined && !failed ? <Loading shape="page" /> : null}
            {failed ? <ErrorState offline old={data !== undefined} onRetry={retry} /> : null}
            {data === null ? <EmptyState title={t("nationalId.sellersOnly")} body={t("nationalId.sellersOnlyBody")} /> : null}
            {data ? (
                <>
                    <Now id={data} />
                    {data.is === "needed" || data.is === "problem" ? <SendId disabled={busy} act={act} /> : null}
                    <Section title={t("nationalId.whoTitle")}>
                        <Card>
                            <Body>{t("nationalId.who")}</Body>
                            <Body>{t("nationalId.buyers")}</Body>
                            <Body>{t("nationalId.notOwner")}</Body>
                        </Card>
                    </Section>
                </>
            ) : null}
        </Screen>
    );
}

function Now({ id }: { id: SellerIdNow }) {
    if (id.is === "needed") return <Body>{t("nationalId.intro")}</Body>;
    if (id.is === "sent") return <Notice icon="clock">{t("nationalId.sent")}</Notice>;
    if (id.is === "seen") return <Notice icon="eye">{t("nationalId.seen", { date: formatDate(id.on) })}</Notice>;
    return <Notice tone="warning">{t("nationalId.problem", { date: formatDate(id.on) })}</Notice>;
}
