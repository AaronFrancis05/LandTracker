import { router } from "expo-router";

import { abroadPage, type AbroadProps } from "@/components/helpers/AbroadPage";
import { GrantRow } from "@/components/helpers/parts";
import { requestStatus } from "@/components/helpers/requestStatus";
import { LandPhoto } from "@/components/LandPhoto";
import { Initials } from "@/components/Avatar";
import { Button, ErrorState, Group, Hint, Notice, Row, Screen, Section } from "@/components/ui";
import { t } from "@/i18n";
import { formatTime } from "@/lib/format";
import { isElsewhere, kampalaDay, kampalaTime } from "@/lib/helpers/kampala";
import { twoVisits } from "@/lib/helpers/rules";
import { isSent, type Visit } from "@/lib/helpers/types";

export default abroadPage(AbroadHome);

function visitStatus(visit: Visit) {
    if (visit.sent_at) return { sign: "done" as const, text: t("home.visitSent") };
    if (new Date(visit.expires_at) < new Date()) return { sign: "todo" as const, text: t("home.visitOver") };
    return { sign: "attention" as const, text: t(visit.opened_at ? "home.visitOpened" : "home.visitWaiting") };
}

function AbroadHome({ file, data, money, old, reload }: AbroadProps) {
    const { id } = file;
    const now = new Date();
    const clock = isElsewhere(now) ? t("home.times", { kampala: kampalaTime(now), here: formatTime(now.toISOString()) }) : t("home.time", { kampala: kampalaTime(now) });
    const people = data.grants.filter((one) => one.status === "asked" || one.status === "active");
    const mayVisit = people.some((one) => one.status === "active" && one.can_visit);
    const requests = data.requests.filter((one) => one.status !== "cancelled");
    const go = (page: "team" | "ask" | "money" | "two" | "live" | "after") => () => router.push({ pathname: `/abroad/[id]/${page}`, params: { id } });
    const both = twoVisits(data.visits.filter(isSent));
    return (
        <Screen
            back
            photo={<LandPhoto fileId={id} height={190} />}
            title={file.title}
            lead={clock}
            onRefresh={reload}
            footer={<Button label={t(mayVisit ? "visitAsk.title" : "home.addHelper")} onPress={go(mayVisit ? "ask" : "team")} />}
        >
            {old ? <ErrorState offline old onRetry={() => void reload()} /> : null}
            {money.kind === "stop" ? (
                <Notice tone="stop" title={t("home.stop")} more={<Button small label={t("home.see")} onPress={go("money")} />}>
                    {t("home.stopBody")}
                </Notice>
            ) : money.kind === "wait" ? (
                <Notice title={t("home.wait")} more={<Button small kind="secondary" label={t("home.see")} onPress={go("money")} />}>
                    {money.open === 1 ? t("home.missingOne") : t("home.missing", { count: money.open })}
                </Notice>
            ) : (
                <Notice tone="done" title={t("home.answered")} onPress={go("money")}>
                    {t("home.answeredBody")}
                </Notice>
            )}
            <Section title={t("home.people")} more={{ label: t("home.change"), onPress: go("team") }}>
                {people.length + requests.length > 0 ? (
                    <Group>
                        {people.map((grant) => (
                            <GrantRow key={grant.id} grant={grant} />
                        ))}
                        {requests.map((request) => (
                            <Row key={request.id} leading={<Initials name={request.chosen_name ?? t(`team.${request.kind}`)} size={46} />} label={request.chosen_name ?? t(`team.${request.kind}`)} detail={t(`work.${request.work}`)} status={requestStatus(request)} onPress={() => router.push({ pathname: "/request/[id]", params: { id: request.id } })} />
                        ))}
                    </Group>
                ) : (
                    <Hint icon="users">{t("home.nobody")}</Hint>
                )}
            </Section>
            {data.visits.length > 0 ? (
                <Section title={t("home.visits")}>
                    <Group>
                        {data.visits.map((visit) => (
                            <Row key={visit.id} icon="footprints" label={visit.helper_name} detail={`${kampalaDay(visit.visit_at)}, ${kampalaTime(visit.visit_at)}`} status={visitStatus(visit)} onPress={() => router.push({ pathname: "/abroad/[id]/visit", params: { id, visit: visit.id } })} />
                        ))}
                        {both ? <Row icon="arrow-left-right" label={t("home.compare")} onPress={go("two")} /> : null}
                    </Group>
                </Section>
            ) : null}
            <Section title={t("home.next")}>
                <Group>
                    <Row icon="video" label={t("home.live")} onPress={go("live")} />
                    <Row icon="pencil" label={t("home.sign")} onPress={() => router.push({ pathname: "/abroad/sign", params: { land: id } })} />
                    <Row icon="receipt" label={t("home.after")} onPress={go("after")} />
                    <Row icon="folder" label={t("home.file")} onPress={() => router.push({ pathname: "/file/[id]", params: { id } })} />
                </Group>
            </Section>
        </Screen>
    );
}
