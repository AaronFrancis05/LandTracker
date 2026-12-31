import { router } from "expo-router";
import { Text, View } from "react-native";

import { Initials } from "@/components/Avatar";
import { abroadPage, type AbroadProps } from "@/components/helpers/AbroadPage";
import { Body, Button, Card, EmptyState, Heading, Hint, Notice, Pair, Screen, StatusLine, type Sign } from "@/components/ui";
import { t } from "@/i18n";
import { formatNumber } from "@/lib/format";
import { compareVisits, twoVisits, type Compared } from "@/lib/helpers/rules";
import { isSent, type SentVisit } from "@/lib/helpers/types";
import { sellerOf } from "@/lib/market/selling";
import { useStore } from "@/lib/session/AppProvider";

const signs: Record<Compared, Sign> = { same: "done", different: "attention", unknown: "todo" };

export default abroadPage(TwoVisits);

/** What two people saw, side by side. The rule says what is the same, not this page. */
function TwoVisits({ file, data }: AbroadProps) {
    const { id } = file;
    const pair = twoVisits(data.visits.filter(isSent));
    const seller = useStore().meta<string>(sellerOf(id));
    if (!pair) {
        return (
            <Screen back title={t("two.title")} footer={<Button label={t("saw.second")} onPress={() => router.push({ pathname: "/abroad/[id]/person", params: { id } })} />}>
                <EmptyState icon="users" title={t("two.need")} body={t("two.needBody")} />
            </Screen>
        );
    }
    const same = compareVisits(...pair);
    const none = t("saw.noAnswer");
    const rows: { key: "size" | "lives" | "road" | "seller"; of(visit: SentVisit): string }[] = [
        { key: "size", of: (visit) => (visit.size_m2 === null ? none : t("saw.size", { size: formatNumber(visit.size_m2) })) },
        { key: "lives", of: (visit) => (visit.lives_there ? t(`saw.lives.${visit.lives_there}`) : none) },
        { key: "road", of: (visit) => (visit.road ? t(`saw.road.${visit.road}`) : none) },
        { key: "seller", of: (visit) => (visit.seller_is ? t(`saw.seller.${visit.seller_is}`) : none) },
    ];
    const askAdvocate = <Button label={t("two.askAdvocate")} onPress={() => router.push({ pathname: "/helpers/[kind]", params: { kind: "advocate", land: id, abroad: "1" } })} />;
    return (
        <Screen
            back
            large
            title={t("two.title")}
            lead={t("two.lead")}
            footer={
                seller ? (
                    <Pair>
                        <Button kind="secondary" label={t("two.askSeller")} onPress={() => router.push({ pathname: "/enquiry/[id]", params: { id: seller } })} />
                        {askAdvocate}
                    </Pair>
                ) : (
                    askAdvocate
                )
            }
        >
            {same.stop ? (
                <Notice tone="stop" title={t("two.stop")}>
                    {t("two.stopBody")}
                </Notice>
            ) : null}
            <View className="flex-row gap-4">
                {pair.map((visit) => (
                    <View key={visit.id} className="flex-1 flex-row items-center gap-2.5">
                        <Initials name={visit.helper_name} size={40} />
                        <Text numberOfLines={2} className="flex-1 text-base font-semibold text-foreground">
                            {visit.helper_name}
                        </Text>
                    </View>
                ))}
            </View>
            {rows.map(({ key, of }) => (
                <Card key={key}>
                    <View className="flex-row flex-wrap items-center justify-between gap-x-3">
                        <Heading>{t(`two.${key}`)}</Heading>
                        <StatusLine sign={key === "seller" && same.stop ? "stop" : signs[same[key]]}>{t(`two.${same[key]}`)}</StatusLine>
                    </View>
                    <View className="flex-row gap-4">
                        {pair.map((visit) => (
                            <View key={visit.id} className="flex-1">
                                <Body>{of(visit)}</Body>
                            </View>
                        ))}
                    </View>
                </Card>
            ))}
            {pair.some((visit) => visit.knows_seller === "yes") ? <Hint icon="triangle-alert">{t("saw.knows", { name: pair.find((visit) => visit.knows_seller === "yes")?.helper_name ?? "" })}</Hint> : null}
        </Screen>
    );
}
