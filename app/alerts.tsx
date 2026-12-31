import { router } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";

import { ListingRow } from "@/components/market/ListingRow";
import { Loading } from "@/components/Skeleton";
import { Button, EmptyState, ErrorState, Group, IconButton, Row, Screen, Small, Switch } from "@/components/ui";
import { t } from "@/i18n";
import { formatNumber, formatUgxShort } from "@/lib/format";
import { searchListings } from "@/lib/market/api";
import { alertSeen, myAlerts, removeAlert, type LandAlert } from "@/lib/market/selling";
import { phoneCanBeTold } from "@/lib/notify/phone";
import { usePhoneNotices } from "@/lib/notify/useNotices";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

/** "Mukono, Home, up to UGX 50M" */
const wanted = (alert: LandAlert) =>
    [
        alert.purpose && t(`purpose.${alert.purpose}`),
        alert.tenure && t(`tenure.${alert.tenure}`),
        alert.min_price && t("alert.from", { amount: formatUgxShort(alert.min_price) }),
        alert.max_price && t("alert.to", { amount: formatUgxShort(alert.max_price) }),
        alert.min_size && t("alert.sizeFrom", { size: formatNumber(alert.min_size) }),
        alert.max_size && t("alert.sizeTo", { size: formatNumber(alert.max_size) }),
    ]
        .filter(Boolean)
        .join(", ");

/** Land that somebody waits for. Only they can read this list. */
export default function Alerts() {
    const { data: alerts, failed, reload, retry } = useLoad(myAlerts);
    const [open, setOpen] = useState<LandAlert | null>(null);
    const { busy, error, run } = useAction();
    const notices = usePhoneNotices();
    if (open) return <Matches alert={open} onBack={() => (setOpen(null), void reload())} />;
    const none = alerts?.length === 0;
    return (
        <Screen back title={t("alert.title")} lead={none ? undefined : t("alert.lead")} onRefresh={reload} error={error} middle={none} footer={none ? <Button label={t("alert.find")} onPress={() => router.navigate("/find")} /> : undefined}>
            {failed ? <ErrorState offline old={Boolean(alerts)} onRetry={retry} /> : null}
            {!alerts && !failed ? <Loading shape="iconRows" /> : null}
            {none ? <EmptyState icon="bell" title={t("alert.none")} body={t("alert.noneBody")} /> : null}
            {alerts?.length ? (
                <Group>
                    {alerts.map((alert) => (
                        <Row
                            key={alert.id}
                            label={alert.area || t("alert.any")}
                            detail={wanted(alert) || undefined}
                            status={{ sign: alert.fresh > 0 ? "attention" : undefined, text: alert.fresh === 1 ? t("alert.freshOne") : alert.fresh > 0 ? t("alert.fresh", { count: alert.fresh }) : t("alert.nothing") }}
                            end={<IconButton icon="trash" size={22} label={t("alert.remove")} disabled={busy} onPress={() => void run(async () => (await removeAlert(alert.id), await reload()))} />}
                            onPress={() => setOpen(alert)}
                        />
                    ))}
                </Group>
            ) : null}
            {phoneCanBeTold && alerts?.length ? (
                <Group>
                    <Switch label={t("notify.ask")} detail={t("notify.askHelp")} value={notices.on} onChange={(on) => void run(() => notices.set(on))} />
                </Group>
            ) : null}
        </Screen>
    );
}

function Matches({ alert, onBack }: { alert: LandAlert; onBack(): void }) {
    const read = useCallback(async () => {
        const found = await searchListings({ area: alert.area, tenure: alert.tenure, purpose: alert.purpose, minPrice: alert.min_price, maxPrice: alert.max_price, minSize: alert.min_size, maxSize: alert.max_size });
        // Counted as seen only after it really was on the screen.
        await alertSeen(alert.id).catch(() => undefined);
        return found;
    }, [alert]);
    const { data: found, failed, reload, retry } = useLoad(read);
    return (
        <Screen back onBack={onBack} title={alert.area || t("alert.any")} lead={wanted(alert) || undefined} onRefresh={reload}>
            {failed ? <ErrorState offline old={Boolean(found)} onRetry={retry} /> : null}
            {!found && !failed ? <Loading shape="listings" /> : null}
            {found?.length === 0 ? <EmptyState icon="search" title={t("find.emptyTitle")} /> : null}
            {found?.length ? (
                <View className="gap-6">
                    {found.map((listing) => (
                        <ListingRow key={listing.id} listing={listing} />
                    ))}
                    <Small center>{t("find.order")}</Small>
                </View>
            ) : null}
        </Screen>
    );
}
