import { router } from "expo-router";

import { resultOf, ResultNotice } from "@/components/LandResult";
import { NoLandFile, NotFound } from "@/components/NotFound";
import { DraftNote, Steps } from "@/components/Sources";
import { Button, Group, Point, Row, Screen, Section } from "@/components/ui";
import { localized, t } from "@/i18n";
import { callNumber } from "@/lib/call";
import { isVisible } from "@/lib/content";
import { checkName } from "@/lib/landFile";
import { useApp } from "@/lib/session/AppProvider";
import { useLandFile } from "@/lib/useLandFile";

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/).filter(Boolean);

/** What to do about a problem, from the check that found it. */
export default function NextSteps() {
    const land = useLandFile();
    const { features } = useApp();
    if (!land) return <NoLandFile />;
    const { file, people, summary } = land;
    const problems = summary.lines.filter((line) => line.status === "problem" && isVisible(line.check));
    if (problems.length === 0) return <NotFound />;
    const seller = people.find((person) => person.relation === "seller" && person.phone);
    return (
        <Screen back title={t("next.title")} footer={features.marketplace_enabled ? <Button kind="secondary" label={t("next.other")} onPress={() => router.navigate("/find")} /> : undefined}>
            <ResultNotice words={resultOf(summary)} />
            {problems.map(({ check }) => (
                <Section key={check.id} title={problems.length > 1 ? checkName(check.id) : t("next.do")}>
                    <Steps steps={sentences(localized(check).ifProblem)} />
                    <Point icon="scale" title={t("check.whoToSee")}>
                        {localized(check).whoToSee}
                    </Point>
                    <DraftNote item={check} />
                </Section>
            ))}
            <Group>
                {problems.map(({ check: { id } }) => (
                    <Row key={id} icon="list" label={t("next.check")} detail={checkName(id)} onPress={() => router.push({ pathname: "/file/[id]/check/[checkId]", params: { id: file.id, checkId: id } })} />
                ))}
                {seller?.phone ? <Row acts icon="phone" label={t("next.call")} detail={seller.name} onPress={() => void callNumber(seller.phone ?? "")} /> : null}
                <Row icon="siren" label={t("next.paid")} detail={t("next.paidHelp")} onPress={() => router.push("/money")} />
            </Group>
        </Screen>
    );
}
