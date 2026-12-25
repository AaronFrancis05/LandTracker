import { router } from "expo-router";
import { View } from "react-native";

import { CheckList } from "@/components/CheckList";
import { openInMaps } from "@/components/LandForm";
import { LandResult } from "@/components/LandResult";
import { NotFound } from "@/components/NotFound";
import { SyncStatus } from "@/components/SyncStatus";
import { Body, Button, Card, Group, Heading, Notice, Row, Screen, Section } from "@/components/ui";
import { isReviewed } from "@/content/types";
import { t } from "@/i18n";
import { isSettled } from "@/lib/checks";
import { confirm } from "@/lib/confirm";
import { isVisible } from "@/lib/content";
import { checkName, describeLand, numbersText, placeText } from "@/lib/landFile";
import { useApp } from "@/lib/session/AppProvider";
import { useLandFile } from "@/lib/useLandFile";

export default function LandFileScreen() {
    const { store, features } = useApp();
    const land = useLandFile();
    if (!land) return <NotFound />;
    const { file, summary, checks, people } = land;
    const { id } = file;
    const openCheck = (checkId: string) => router.push({ pathname: "/file/[id]/check/[checkId]", params: { id, checkId } });
    const hidden = summary.lines.filter((line) => !isVisible(line.check)).length;
    const problems = summary.result.kind === "stop" ? summary.result.problems : [];
    const conflicts = checks.filter((check) => check.conflict);

    const remove = async () => {
        if (!(await confirm(t("file.deleteConfirm"), t("common.delete")))) return;
        await store.removeFile(id);
        router.replace("/");
    };

    const nextId = problems[0] ?? summary.next?.check.id;
    const settled = isSettled(file);

    return (
        <Screen
            back
            title={file.title}
            footer={
                settled && nextId ? (
                    <Button label={`${t(problems.length > 0 ? "result.solve" : "result.next")}: ${checkName(nextId)}`} onPress={() => openCheck(nextId)} />
                ) : undefined
            }
        >
            <View className="gap-1">
                {placeText(file) ? <Body>{placeText(file)}</Body> : null}
                <Body muted>{describeLand(file)}</Body>
            </View>
            <SyncStatus />
            <LandResult summary={summary} />
            {settled ? null : (
                <Card>
                    <Heading>{t("file.unsureTitle")}</Heading>
                    <Body>{t("file.unsureBody")}</Body>
                    <Button label={t("file.unsureLink")} onPress={() => router.push({ pathname: "/learn/[id]", params: { id: "land-types" } })} />
                    <Button kind="secondary" label={t("file.edit")} onPress={() => router.push({ pathname: "/file/[id]/edit", params: { id } })} />
                </Card>
            )}
            {conflicts.length > 0 ? (
                <Section title={t("check.conflictTitle")}>
                    <Group>
                        {conflicts.map((check) => (
                            <Row key={check.check_id} icon="git-compare-outline" iconColor="warning" label={checkName(check.check_id)} onPress={() => openCheck(check.check_id)} />
                        ))}
                    </Group>
                </Section>
            ) : null}
            {hidden > 0 ? <Notice>{t("file.hiddenNote", { count: hidden })}</Notice> : null}
            {summary.lines.some((line) => isVisible(line.check) && !isReviewed(line.check)) ? <Notice tone="warning">{t("file.draftNote")}</Notice> : null}
            <CheckList lines={summary.lines} onOpen={openCheck} />
            <Section title={t("file.more")}>
                <Group>
                    <Row icon="document-text-outline" label={t("report.make")} detail={t("report.rowHelp")} onPress={() => router.push({ pathname: "/file/[id]/report", params: { id } })} />
                    <Row icon="people-outline" label={t("people.title")} detail={people.length ? people.map((person) => person.name).join(", ") : t("people.none")} onPress={() => router.push({ pathname: "/file/[id]/people", params: { id } })} />
                    {file.latitude !== null && file.longitude !== null ? (
                        <Row icon="navigate-outline" label={t("file.locationOpen")} detail={t("file.locationSketch")} onPress={() => void openInMaps(file.latitude ?? 0, file.longitude ?? 0)} />
                    ) : null}
                    {features.marketplace_enabled ? (
                        <Row icon="pricetag-outline" label={t("sell.row")} detail={t("sell.rowHelp")} onPress={() => router.push({ pathname: "/file/[id]/sell", params: { id } })} />
                    ) : null}
                    <Row icon="create-outline" label={t("file.edit")} detail={numbersText(file) || undefined} onPress={() => router.push({ pathname: "/file/[id]/edit", params: { id } })} />
                    <Row icon="time-outline" label={t("history.title")} onPress={() => router.push({ pathname: "/file/[id]/history", params: { id } })} />
                    <Row danger icon="trash-outline" label={t("file.delete")} onPress={() => void remove()} />
                </Group>
            </Section>
        </Screen>
    );
}
