import { router } from "expo-router";

import { CheckList, whatNext } from "@/components/CheckList";
import { openInMaps } from "@/components/LandForm";
import { LandResult, resultOf } from "@/components/LandResult";
import { NoLandFile } from "@/components/NotFound";
import { SyncProblem, SyncSign } from "@/components/SyncStatus";
import { Body, Button, Card, Group, Heading, IconButton, Row, Screen, Section } from "@/components/ui";
import { t } from "@/i18n";
import { isSettled } from "@/lib/checks";
import { confirm } from "@/lib/confirm";
import { checkName, describeLand, numbersText, placeText } from "@/lib/landFile";
import { useApp } from "@/lib/session/AppProvider";
import { useLandFile } from "@/lib/useLandFile";

export default function LandFileScreen() {
    const { store, features } = useApp();
    const land = useLandFile();
    if (!land) return <NoLandFile />;
    const { file, summary, checks, people } = land;
    const { id } = file;
    const openCheck = (checkId: string) => router.push({ pathname: "/file/[id]/check/[checkId]", params: { id, checkId } });
    const conflicts = checks.filter((check) => check.conflict);

    const remove = async () => {
        if (!(await confirm(t("file.deleteConfirm"), t("common.delete")))) return;
        await store.removeFile(id);
        router.replace("/");
    };

    const next = whatNext(summary.lines)[0];
    const report = () => router.push({ pathname: "/file/[id]/report", params: { id } });
    const settled = isSettled(file);

    return (
        <Screen
            back
            title={file.title}
            action={
                <>
                    <SyncSign />
                    <IconButton icon="share-network" label={t("report.make")} onPress={report} />
                </>
            }
            heading={<LandResult {...resultOf(summary)} over={[placeText(file), describeLand(file)].filter(Boolean).join(" · ")} name={file.title} />}
            footer={
                settled && next ? <Button label={t(next.status === "problem" ? "result.solve" : "result.next")} onPress={() => openCheck(next.check.id)} /> : undefined
            }
        >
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
                            <Row key={check.check_id} icon="arrows-left-right" iconColor="warning" label={checkName(check.check_id)} onPress={() => openCheck(check.check_id)} />
                        ))}
                    </Group>
                </Section>
            ) : null}
            <SyncProblem />
            <CheckList lines={summary.lines} saved={checks} onOpen={openCheck} />
            <Section title={t("file.more")}>
                <Group>
                    <Row icon="file-text" label={t("report.make")} onPress={report} />
                    <Row icon="users" label={t("people.title")} detail={people.length ? people.map((person) => person.name).join(", ") : undefined} onPress={() => router.push({ pathname: "/file/[id]/people", params: { id } })} />
                    {file.latitude !== null && file.longitude !== null ? (
                        <Row icon="map-pin" label={t("file.locationOpen")} detail={t("file.locationSketch")} onPress={() => void openInMaps(file.latitude ?? 0, file.longitude ?? 0)} />
                    ) : null}
                    {features.marketplace_enabled ? (
                        <Row icon="tag" label={t("sell.row")} onPress={() => router.push({ pathname: "/file/[id]/sell", params: { id } })} />
                    ) : null}
                    <Row icon="pencil-simple" label={t("file.edit")} detail={numbersText(file) || undefined} onPress={() => router.push({ pathname: "/file/[id]/edit", params: { id } })} />
                    <Row icon="clock" label={t("history.title")} onPress={() => router.push({ pathname: "/file/[id]/history", params: { id } })} />
                    <Row danger icon="trash" label={t("file.delete")} onPress={() => void remove()} />
                </Group>
            </Section>
        </Screen>
    );
}
