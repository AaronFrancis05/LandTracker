import { router, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";

import { GrantRow } from "@/components/helpers/parts";
import { requestStatus } from "@/components/helpers/requestStatus";
import { PhotoCard } from "@/components/PhotoCard";
import { Button, ErrorState, Group, Hint, LinkCard, Row, Screen, Section } from "@/components/ui";
import { t } from "@/i18n";
import { myHelpers, myRequests } from "@/lib/helpers/api";
import type { ProKind } from "@/lib/helpers/types";
import { useLoad } from "@/lib/useLoad";

/** Who can help, and who already does. */
export default function HelpHub() {
    const { land } = useLocalSearchParams<{ land?: string }>();
    const { data, failed, reload, retry } = useLoad(
        useCallback(async () => {
            const [grants, requests] = await Promise.all([myHelpers(land ?? null), myRequests(land ?? null)]);
            return { grants, requests };
        }, [land]),
    );
    const open = (kind: ProKind) => () => router.push({ pathname: "/helpers/[kind]", params: { kind, ...(land && { land }) } });
    const grants = data?.grants.filter((one) => one.status === "asked" || one.status === "active") ?? [];
    return (
        <Screen back large title={t("help.title")} lead={t("help.lead")} onRefresh={reload} footer={<Button kind="secondary" label={t("help.join")} onPress={() => router.push("/work")} />}>
            <PhotoCard photo="survey" label={t("help.surveyor")} detail={t("help.surveyorDetail")} onPress={open("surveyor")} />
            <PhotoCard photo="gate" label={t("help.company")} detail={t("help.companyDetail")} onPress={open("company")} />
            <PhotoCard photo="learn" label={t("help.advocate")} detail={t("help.advocateDetail")} onPress={open("advocate")} />
            <LinkCard icon="users" label={t("help.family")} detail={t("help.familyDetail")} onPress={() => (land ? router.push({ pathname: "/abroad/[id]/person", params: { id: land } }) : router.push("/abroad"))} />
            <Hint icon="scale">{t("help.oneSide")}</Hint>
            {failed ? <ErrorState offline old onRetry={retry} /> : null}
            {grants.length > 0 ? (
                <Section title={t("help.mine")}>
                    <Group>
                        {grants.map((grant) => (
                            <GrantRow key={grant.id} grant={grant} />
                        ))}
                    </Group>
                </Section>
            ) : null}
            {data && data.requests.length > 0 ? (
                <Section title={t("help.asked")}>
                    <Group>
                        {data.requests.map((request) => (
                            <Row key={request.id} icon={request.kind === "surveyor" ? "ruler" : "scale"} label={t(`work.${request.work}`)} detail={request.title} status={requestStatus(request)} onPress={() => router.push({ pathname: "/request/[id]", params: { id: request.id } })} />
                        ))}
                    </Group>
                </Section>
            ) : null}
        </Screen>
    );
}
