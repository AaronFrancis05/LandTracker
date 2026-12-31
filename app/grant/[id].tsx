import { router, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { View } from "react-native";

import { Initials } from "@/components/Avatar";
import { grantStatus, HelperLog, NumberCard, permissionName, permissionsOf } from "@/components/helpers/parts";
import { NotFound } from "@/components/NotFound";
import { Loading } from "@/components/Skeleton";
import { Button, ErrorState, Group, Hint, Row, Screen, Section, Small, StatusLine, Title } from "@/components/ui";
import { t } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { getHelperLog, stopGrant } from "@/lib/helpers/api";
import type { LogAction } from "@/lib/helpers/types";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

/** What counts as work that can be rated. The database asks for the same. */
const EARNED = new Set<LogAction>(["message", "visit_accepted", "photo", "visit_sent"]);

/** Everything somebody did for the owner. The list comes from the database, and nobody can change it. */
export default function GrantScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { data: grant, failed, reload, retry } = useLoad(useCallback(() => getHelperLog(id), [id]));
    const { busy, error, run } = useAction();
    if (grant === null) return <NotFound />;
    if (!grant) return <Screen back title={t("help.mine")}>{failed ? <ErrorState offline onRetry={retry} /> : <Loading shape="page" />}</Screen>;
    const live = grant.status === "active" || grant.status === "asked";
    const status = grantStatus(grant);
    const stop = async () => {
        if (await confirm(t("grant.stopConfirm", { name: grant.name }), t("grant.stop"))) {
            void run(async () => {
                await stopGrant(id);
                await reload();
            });
        }
    };
    const visits = grant.side === "buyer" && grant.status === "active" && grant.can_visit;
    return (
        <Screen
            back
            title=""
            ownTitle
            onRefresh={reload}
            error={error}
            footer={
                visits ? <Button label={t("visitAsk.title")} onPress={() => router.push({ pathname: "/abroad/[id]/ask", params: { id: grant.land_file_id, grant: id } })} />
                : grant.kind === "company" && !live && !grant.rated && grant.log.some((line) => EARNED.has(line.action)) ? <Button label={t("req.rate")} onPress={() => router.push({ pathname: "/request/rate", params: { grant: id, name: grant.name } })} />
                : undefined
            }
        >
            {failed ? <ErrorState offline old onRetry={retry} /> : null}
            <View className="flex-row items-center gap-4">
                <Initials name={grant.name} size={68} />
                <View className="flex-1 gap-1">
                    <Title size="2xl">{grant.name}</Title>
                    <Small>{[grant.relation, grant.title].filter(Boolean).join(". ")}</Small>
                    <StatusLine sign={status.sign}>{status.text}</StatusLine>
                </View>
            </View>
            <View className="flex-row gap-2">
                {grant.side === "owner" ? <NumberCard value={String(grant.asked)} label={t(grant.asked === 1 ? "grant.askedOne" : "grant.asked")} /> : null}
                <NumberCard value={String(grant.visits)} label={t(grant.visits === 1 ? "grant.visitsOne" : "grant.visits")} />
            </View>
            {live ? (
                <Section title={t("can.title")}>
                    <Group>
                        {permissionsOf(grant.kind).map((one) => (
                            <Row key={one} label={permissionName(grant.kind, one)} end={<StatusLine sign={grant[one] ? "done" : "todo"}>{t(grant[one] ? "answer.yes" : "answer.no")}</StatusLine>} />
                        ))}
                    </Group>
                </Section>
            ) : null}
            <Section title={t("grant.did")}>
                <HelperLog log={grant.log} />
            </Section>
            <Hint icon="eye">{t("grant.nothing")}</Hint>
            {live ? (
                <Group>
                    <Row icon="pencil" label={t("grant.change")} disabled={busy} onPress={() => router.push({ pathname: "/helper/allow", params: { grant: id } })} />
                    <Row danger icon="ban" label={t("grant.stop")} disabled={busy} onPress={() => void stop()} />
                </Group>
            ) : null}
        </Screen>
    );
}
