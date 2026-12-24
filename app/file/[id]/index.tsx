import { router } from "expo-router";
import { View } from "react-native";

import { CheckList } from "@/components/CheckList";
import { openInMaps } from "@/components/LandForm";
import { LandResult } from "@/components/LandResult";
import { NotFound } from "@/components/NotFound";
import { SyncStatus } from "@/components/SyncStatus";
import { Body, Button, Card, Heading, Notice, Row, Screen } from "@/components/ui";
import { checkById } from "@/content/checks";
import { localized, t } from "@/i18n";
import { isSettled } from "@/lib/checks";
import { confirm } from "@/lib/confirm";
import { isVisible } from "@/lib/content";
import { checkName, numbersText, placeText } from "@/lib/landFile";
import { useApp } from "@/lib/session/AppProvider";
import { useLandFile } from "@/lib/useLandFile";

export default function LandFileScreen() {
    const { store } = useApp();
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

    return (
        <Screen back title={file.title}>
            <Body muted>{[t(`interest.${file.interest}`), t(`tenure.${file.tenure}`), placeText(file)].filter(Boolean).join(" · ")}</Body>
            <SyncStatus />
            <LandResult summary={summary}>
                {problems.map((checkId) => {
                    const check = checkById.get(checkId);
                    return (
                        <Row key={checkId} label={checkName(checkId)} detail={check && isVisible(check) ? localized(check).ifProblem : undefined} onPress={() => openCheck(checkId)} />
                    );
                })}
            </LandResult>
            {conflicts.map((check) => (
                <Row key={check.check_id} icon="git-compare-outline" iconColor="warning" label={t("check.conflictTitle")} detail={checkName(check.check_id)} onPress={() => openCheck(check.check_id)} />
            ))}
            {isSettled(file) ? null : (
                <Card>
                    <Heading>{t("file.unsureTitle")}</Heading>
                    <Body>{t("file.unsureBody")}</Body>
                    <Button kind="secondary" label={t("file.unsureLink")} onPress={() => router.push({ pathname: "/learn/[id]", params: { id: "land-types" } })} />
                    <Button kind="secondary" label={t("file.edit")} onPress={() => router.push({ pathname: "/file/[id]/edit", params: { id } })} />
                </Card>
            )}
            {hidden > 0 ? <Notice>{t("file.hiddenNote", { count: hidden })}</Notice> : null}
            <Button icon="share-outline" label={t("report.make")} onPress={() => router.push({ pathname: "/file/[id]/report", params: { id } })} />
            <CheckList lines={summary.lines} onOpen={openCheck} />
            <View className="gap-2">
                <Heading>{t("report.land")}</Heading>
                <Row label={t("people.title")} detail={people.length ? people.map((person) => person.name).join(", ") : t("people.none")} icon="people-outline" onPress={() => router.push({ pathname: "/file/[id]/people", params: { id } })} />
                <Row label={t("file.edit")} detail={numbersText(file) || undefined} icon="create-outline" onPress={() => router.push({ pathname: "/file/[id]/edit", params: { id } })} />
                {file.latitude !== null && file.longitude !== null ? (
                    <Row label={t("file.locationOpen")} detail={t("file.locationSketch")} icon="navigate-outline" onPress={() => void openInMaps(file.latitude ?? 0, file.longitude ?? 0)} />
                ) : null}
                <Row label={t("history.title")} icon="time-outline" onPress={() => router.push({ pathname: "/file/[id]/history", params: { id } })} />
            </View>
            <Button kind="danger" icon="trash-outline" label={t("file.delete")} onPress={() => void remove()} />
        </Screen>
    );
}
