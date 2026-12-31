import { useCallback } from "react";
import { View } from "react-native";

import { SendId } from "@/components/market/SendId";
import { Loading } from "@/components/Skeleton";
import { BigSign, Body, EmptyState, ErrorState, Hint, Notice, Point, Screen, Section, Title } from "@/components/ui";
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
            {data === null ? <EmptyState icon="id-card" title={t("nationalId.sellersOnly")} body={t("nationalId.sellersOnlyBody")} /> : null}
            {data ? (
                <>
                    <Now id={data} />
                    {data.is === "needed" || data.is === "problem" ? <SendId disabled={busy} act={act} /> : null}
                    <Section title={t("nationalId.whoTitle")}>
                        <View className="gap-4">
                            <Point icon="user-lock" title={t("nationalId.onlyReviewer")}>
                                {t("nationalId.who")}
                            </Point>
                            <Point icon="handshake" title={t("nationalId.meeting")}>
                                {t("nationalId.buyers")}
                            </Point>
                        </View>
                    </Section>
                    <Hint>{t("nationalId.notOwner")}</Hint>
                </>
            ) : null}
        </Screen>
    );
}

function Now({ id }: { id: SellerIdNow }) {
    if (id.is === "needed") return <Body>{t("nationalId.intro")}</Body>;
    if (id.is === "problem") return <Notice title={t("nationalId.problemTitle")}>{t("nationalId.problem", { date: formatDate(id.on) })}</Notice>;
    return (
        <View className="items-center gap-4 rounded-panel bg-done px-5 py-7">
            <BigSign size={84} icon={id.is === "seen" ? "check" : "clock"} />
            <Title center size="2xl" lead={id.is === "seen" ? formatDate(id.on) : undefined}>
                {t(id.is === "seen" ? "nationalId.seenTitle" : "nationalId.sent")}
            </Title>
        </View>
    );
}
