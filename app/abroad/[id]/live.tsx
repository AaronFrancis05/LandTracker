import { router, useLocalSearchParams } from "expo-router";

import { abroadPage, type AbroadProps } from "@/components/helpers/AbroadPage";
import { Button, EmptyState, Group, Row, Screen } from "@/components/ui";
import { OwnerCall } from "@/components/video/OwnerCall";
import { t } from "@/i18n";
import { kampalaDay, kampalaTime } from "@/lib/helpers/kampala";
import { callVisits } from "@/lib/helpers/rules";

export default abroadPage(LiveVisit);

/** See the land by video while somebody is there. A call belongs to one visit, because the helper comes in with the link of that visit. */
function LiveVisit({ file, data }: AbroadProps) {
    const { visit: chosen } = useLocalSearchParams<{ visit?: string }>();
    const { id } = file;
    const allowed = data.grants.filter((one) => one.status === "active" && one.can_visit && one.can_video);
    const visits = callVisits(data.visits, allowed, new Date());
    const visit = visits.find((one) => one.id === chosen) ?? (visits.length === 1 ? visits[0] : undefined);
    if (visit) {
        const { latitude, longitude } = file;
        return (
            <OwnerCall
                visitId={visit.id}
                name={visit.helper_kind === "person" ? (visit.helper_name.split(/\s+/)[0] ?? visit.helper_name) : visit.helper_name}
                pin={latitude !== null && longitude !== null ? { latitude, longitude } : null}
                onEnd={() => router.replace({ pathname: "/abroad/[id]/visit", params: { id, visit: visit.id } })}
            />
        );
    }
    if (visits.length > 1) {
        return (
            <Screen back title={t("live.title")} lead={t("live.who")}>
                <Group>
                    {visits.map((one) => (
                        <Row key={one.id} icon="video" label={one.helper_name} detail={`${kampalaDay(one.visit_at)}, ${kampalaTime(one.visit_at)}`} onPress={() => router.setParams({ visit: one.id })} />
                    ))}
                </Group>
            </Screen>
        );
    }
    const [first] = allowed;
    return (
        <Screen
            back
            title={t("live.title")}
            footer={
                first ? (
                    <Button label={t("visitAsk.title")} onPress={() => router.replace({ pathname: "/abroad/[id]/ask", params: { id, grant: first.id } })} />
                ) : (
                    <Button label={t("live.allow")} onPress={() => router.replace({ pathname: "/abroad/[id]/team", params: { id } })} />
                )
            }
        >
            <EmptyState icon="video" title={t(first ? "live.noVisit" : "live.nobody")} body={first ? t("live.noVisitBody", { name: first.name }) : t("live.nobodyBody", { button: t("can.can_video") })} />
        </Screen>
    );
}
