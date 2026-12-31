import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { FadeIn } from "react-native-reanimated";

import { CheckRows, inOrder, whatNext } from "@/components/CheckList";
import { openInMaps } from "@/components/LandForm";
import { LandPhoto } from "@/components/LandPhoto";
import { CheckProgress, ResultNotice, resultOf, type ResultWords } from "@/components/LandResult";
import { Enter } from "@/components/motion";
import { NoLandFile } from "@/components/NotFound";
import { Finished } from "@/components/Paper";
import { DraftNote } from "@/components/Sources";
import { SyncProblem, SyncSign } from "@/components/SyncStatus";
import { Body, Button, Card, Group, Heading, IconButton, LargeText, Point, Row, Screen, Section, SignIcon, Title } from "@/components/ui";
import { motion } from "@/constants/theme";
import { localized, t } from "@/i18n";
import { isSettled } from "@/lib/checks";
import { confirm } from "@/lib/confirm";
import { isVisible } from "@/lib/content";
import { checkName, describeLand, numbersText, shortPlace, type CheckLine } from "@/lib/landFile";
import { useApp } from "@/lib/session/AppProvider";
import { useLandFile } from "@/lib/useLandFile";

type Land = NonNullable<ReturnType<typeof useLandFile>>;

const FEW = 3;

export default function LandFileScreen() {
    const land = useLandFile();
    if (!land) return <NoLandFile />;
    const words = resultOf(land.summary);
    if (words.look === "stop") return <Stop land={land} words={words} />;
    if (words.look === "complete") return <Answered land={land} words={words} />;
    return <Open land={land} words={words} />;
}

const go = (id: string) => ({
    check: (checkId: string) => router.push({ pathname: "/file/[id]/check/[checkId]", params: { id, checkId } }),
    checks: () => router.push({ pathname: "/file/[id]/checks", params: { id } }),
    report: () => router.push({ pathname: "/file/[id]/report", params: { id } }),
    edit: () => router.push({ pathname: "/file/[id]/edit", params: { id } }),
});

const Share = ({ id }: { id: string }) => <IconButton icon="share" label={t("report.title")} onPress={go(id).report} />;

interface Props {
    land: Land;
    words: ResultWords;
}

/** Some checks are still open: what is left, and what to do next. */
function Open({ land, words }: Props) {
    const { file, summary } = land;
    const { id } = file;
    const settled = isSettled(file);
    const next = whatNext(summary.lines)[0];
    const waiting = inOrder(summary.lines).filter((line) => line.status === "warning" || line.status === "todo");
    return (
        <Screen
            back
            photo={<LandPhoto fileId={id} height={214} />}
            title={file.title}
            lead={shortPlace(file) || describeLand(file)}
            action={<Share id={id} />}
            footer={settled && next ? <Button label={t("result.next")} onPress={() => go(id).check(next.check.id)} /> : undefined}
        >
            <ResultNotice words={words} />
            <CheckProgress words={words} />
            {settled ? null : (
                <Card>
                    <Heading>{t("file.unsureTitle")}</Heading>
                    <Body muted>{t("file.unsureBody")}</Body>
                    <Button label={t("file.unsureLink")} onPress={() => router.push({ pathname: "/learn/[id]", params: { id: "land-types" } })} />
                    <Button kind="secondary" label={t("file.edit")} onPress={go(id).edit} />
                </Card>
            )}
            <Notes land={land} />
            <Section title={t("result.nextChecks")} more={{ label: t("result.allCount", { count: words.total }), onPress: go(id).checks }}>
                <CheckRows lines={waiting.slice(0, FEW)} onOpen={go(id).check} />
            </Section>
            <More land={land} />
        </Screen>
    );
}

/** A problem was found: that is said first, and what it is and why it matters come right after it. */
function Stop({ land, words }: Props) {
    const { file, summary, checks } = land;
    const { id } = file;
    const problems = summary.lines.filter((line) => line.status === "problem");
    return (
        <Screen
            back
            photo={<LandPhoto fileId={id} height={190} />}
            title={file.title}
            ownTitle
            action={<Share id={id} />}
            footer={
                <>
                    <Button kind="secondary" label={t("result.all")} after="chevron-right" onPress={go(id).checks} />
                    <Button label={t("next.title")} onPress={() => router.push({ pathname: "/file/[id]/next", params: { id } })} />
                </>
            }
        >
            {/* It is there at once, only a little softer: nobody should wait for the most important words of the app. */}
            <Enter entering={FadeIn.duration(motion.normal)}>
                <View accessibilityLiveRegion="polite" className="-mx-5.5 -mt-6 gap-3 rounded-sheet bg-notice px-5.5 pb-6 pt-6">
                    <View className="flex-row items-center gap-3.5">
                        <SignIcon sign="stop" size={30} />
                        <Text className="flex-1 text-xl font-bold text-destructive">{words.title}</Text>
                    </View>
                    <LargeText size="2xl" most={1.35} accessibilityRole="header" aria-level={1} className="font-bold text-foreground">
                        {problems.map((line) => checkName(line.check.id)).join(", ")}
                    </LargeText>
                    <Body muted>{[file.title, shortPlace(file)].filter(Boolean).join(". ")}</Body>
                </View>
            </Enter>
            {problems.map((line) => (
                <Found key={line.check.id} line={line} note={checks.find((one) => one.check_id === line.check.id)?.note ?? null} name={problems.length > 1} />
            ))}
            <CheckProgress words={words} />
            <Notes land={land} />
            <More land={land} />
        </Screen>
    );
}

function Found({ line: { check }, note, name }: { line: CheckLine; note: string | null; name: boolean }) {
    if (!isVisible(check)) return null;
    const text = localized(check);
    return (
        <View className="gap-5">
            {name ? <Heading>{checkName(check.id)}</Heading> : null}
            <Point icon="search-check" title={t("result.found")}>
                {note ?? t("result.foundNo", { question: text.question })}
            </Point>
            <Point icon="circle-help" title={t("check.why")}>
                {text.why}
            </Point>
            <DraftNote item={check} />
        </View>
    );
}

const FINISHED = "finished";

/** Every check has an answer. That is not the same as proof, so it is said at once how many have proof. */
function Answered({ land, words }: Props) {
    const { store } = useApp();
    const { id, title } = land.file;
    const [first] = useState(() => !(store.meta<string[]>(FINISHED) ?? []).includes(id));
    useEffect(() => {
        const seen = store.meta<string[]>(FINISHED) ?? [];
        if (!seen.includes(id)) void store.setMeta(FINISHED, [...seen, id]);
    }, [store, id]);
    const told = land.summary.counts.noProof;
    return (
        <Screen
            back
            action={<SyncSign />}
            footer={
                <>
                    <Button label={t("report.view")} onPress={() => router.push({ pathname: "/file/[id]/preview", params: { id } })} />
                    <Button kind="plain" label={t("report.title")} onPress={go(id).report} />
                </>
            }
        >
            <Finished first={first} />
            <Title center lead={words.body}>
                {words.title}
            </Title>
            <View className="items-center gap-1 rounded-panel bg-done p-5">
                <LargeText size="2xl" most={1.4} className="font-bold text-foreground">
                    {t("result.progress", { done: words.done, total: words.total })}
                </LargeText>
                <Body>{t("result.progressAnswered")}</Body>
            </View>
            <Section title={title} help={told === 0 ? undefined : told === 1 ? t("result.toldOne") : t("result.told", { count: told })}>
                <View className="overflow-hidden rounded-photo">
                    <LandPhoto fileId={id} height={128} />
                </View>
                <Button kind="secondary" label={t("result.all")} after="chevron-right" onPress={go(id).checks} />
            </Section>
            <Notes land={land} />
            <More land={land} />
        </Screen>
    );
}

/** Things that need an answer before the rest: two phones that do not agree, or changes that did not go online. */
function Notes({ land: { file, checks } }: { land: Land }) {
    const conflicts = checks.filter((check) => check.conflict);
    return (
        <>
            <SyncProblem />
            {conflicts.length > 0 ? (
                <Section title={t("check.conflictTitle")}>
                    <Group>
                        {conflicts.map((check) => (
                            <Row key={check.check_id} icon="arrow-left-right" label={checkName(check.check_id)} onPress={() => go(file.id).check(check.check_id)} />
                        ))}
                    </Group>
                </Section>
            ) : null}
        </>
    );
}

function More({ land: { file, people } }: { land: Land }) {
    const { store, features } = useApp();
    const { id, latitude, longitude } = file;
    const remove = async () => {
        if (!(await confirm(t("file.deleteConfirm"), t("common.delete")))) return;
        await store.removeFile(id);
        router.replace("/");
    };
    return (
        <Section title={t("file.more")}>
            <Group>
                <Row icon="users" label={t("people.title")} detail={people.length ? people.map((person) => person.name).join(", ") : undefined} onPress={() => router.push({ pathname: "/file/[id]/people", params: { id } })} />
                <Row icon="pencil" label={t("file.edit")} detail={numbersText(file) || undefined} onPress={go(id).edit} />
                {latitude !== null && longitude !== null ? <Row icon="map-pin" label={t("file.locationOpen")} detail={t("file.locationSketch")} end={null} onPress={() => void openInMaps(latitude, longitude)} /> : null}
                {features.marketplace_enabled ? <Row icon="tag" label={t("sell.row")} onPress={() => router.push({ pathname: "/file/[id]/sell", params: { id } })} /> : null}
                <Row icon="clock" label={t("history.title")} onPress={() => router.push({ pathname: "/file/[id]/history", params: { id } })} />
                <Row danger icon="trash" label={t("file.delete")} onPress={() => void remove()} />
            </Group>
        </Section>
    );
}
