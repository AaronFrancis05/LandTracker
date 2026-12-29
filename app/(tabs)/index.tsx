import { clsx } from "clsx";
import { router } from "expo-router";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { whatNext } from "@/components/CheckList";
import { FirstDownload } from "@/components/FirstDownload";
import { GuideList } from "@/components/GuideList";
import { PlotCount, resultLook } from "@/components/LandResult";
import { Appear, Press } from "@/components/motion";
import { Photo } from "@/components/Photo";
import { SyncProblem, SyncSign } from "@/components/SyncStatus";
import { Button, EmptyState, Icon, Screen, Section, Small } from "@/components/ui";
import { t } from "@/i18n";
import { checkName, describeLand, placeText, proofIds, resultText, summarize } from "@/lib/landFile";
import { useStore } from "@/lib/session/AppProvider";
import { DOWNLOADED } from "@/lib/store/sync";
import type { LandFile } from "@/lib/store/types";

export default function MyLand() {
    const store = useStore();
    const large = useWindowDimensions().fontScale > 1.25;

    const files = store.files().filter((file) => !file.archived_at);
    const arriving = files.length === 0 && !store.meta(DOWNLOADED);
    const start = () => router.push("/file/new");
    const [first, ...others] = files;
    return (
        <Screen tab title={t("land.title")} action={arriving ? undefined : <SyncSign />}>
            <SyncProblem />
            {arriving ? (
                <FirstDownload />
            ) : !first ? (
                <>
                    <EmptyState title={t("land.emptyTitle")} body={t("land.emptyBody")}>
                        <Photo name="mark" height={220} />
                    </EmptyState>
                    <View className="gap-3">
                        <Button icon="plus" label={t("land.start")} onPress={start} />
                        <Button kind="secondary" label={t("land.sample")} onPress={() => router.push("/sample")} />
                    </View>
                </>
            ) : (
                <View className="gap-3">
                    <Appear>
                        <FirstFile file={first} />
                    </Appear>
                    <View className="flex-row flex-wrap justify-between gap-y-3">
                        <Appear index={1} style={large ? styles.whole : styles.half}>
                            <Press accessibilityRole="button" onPress={start} className="min-h-52 grow justify-between gap-6 rounded-panel bg-beacon p-5 active:opacity-85">
                                <View className="h-14 w-14 items-center justify-center rounded-full bg-paper">
                                    <Icon name="plus" size={28} />
                                </View>
                                <Text className="text-lg font-display text-foreground">{t("land.start")}</Text>
                            </Press>
                        </Appear>
                        {others.map((file, index) => (
                            <Appear key={file.id} index={index + 2} style={large ? styles.whole : styles.half}>
                                <FileTile file={file} />
                            </Appear>
                        ))}
                    </View>
                </View>
            )}
            <Section title={t("land.read")}>
                <GuideList slide />
            </Section>
        </Screen>
    );
}

const openFile = (id: string) => router.push({ pathname: "/file/[id]", params: { id } });

function useSummary(file: LandFile) {
    const store = useStore();
    return summarize(file, store.checks(file.id), proofIds(store.documents(file.id)));
}

/** The newest land file, large, with what to do next. */
function FirstFile({ file }: { file: LandFile }) {
    const { result, lines } = useSummary(file);
    const { look, title } = resultText(result);
    const statuses = lines.map((line) => line.status);
    const next = whatNext(lines)[0];
    return (
        <View className="overflow-hidden rounded-panel bg-primary">
            <Press accessibilityRole="button" accessibilityLabel={`${file.title}. ${title}`} onPress={() => openFile(file.id)} className="gap-5 p-5 active:opacity-85">
                <View className="gap-1">
                    <Text numberOfLines={2} maxFontSizeMultiplier={1.3} className="text-2xl font-display text-on-primary">
                        {file.title}
                    </Text>
                    <Text numberOfLines={1} className="text-base font-sans text-on-primary">{placeText(file) || describeLand(file)}</Text>
                </View>
                <View className="items-center">
                    <PlotCount ground="dark" statuses={statuses} size={230} />
                </View>
                <Text className="text-lg font-display text-on-primary">{t(resultLook[look].short)}</Text>
            </Press>
            {next ? (
                <View className="p-3 pt-0">
                    <Press
                        accessibilityRole="button"
                        accessibilityLabel={`${t("result.next")}: ${checkName(next.check.id)}. ${t(`status.${next.status}`)}`}
                        onPress={() => router.push({ pathname: "/file/[id]/check/[checkId]", params: { id: file.id, checkId: next.check.id } })}
                        className="min-h-16 flex-row items-center gap-3 rounded-panel bg-paper px-5 py-3 active:opacity-85"
                    >
                        <View className="flex-1">
                            <Small>{t(next.status === "problem" ? "result.solve" : "result.next")}</Small>
                            <Text className="text-base font-sans-bold text-foreground">{checkName(next.check.id)}</Text>
                        </View>
                        <Icon name="arrow-right" />
                    </Press>
                </View>
            ) : null}
        </View>
    );
}

function FileTile({ file }: { file: LandFile }) {
    const { result, lines } = useSummary(file);
    const { look, title } = resultText(result);
    return (
        <Press accessibilityRole="button" accessibilityLabel={`${file.title}. ${title}`} onPress={() => openFile(file.id)} className="min-h-52 grow justify-between gap-3 rounded-panel bg-surface p-4 active:opacity-85">
            <View className="items-start">
                <PlotCount walk={false} statuses={lines.map((line) => line.status)} size={104} />
            </View>
            <View className="gap-1">
                <Text numberOfLines={2} className="text-lg font-display text-foreground">
                    {file.title}
                </Text>
                <Text numberOfLines={2} className="text-sm font-sans text-muted-foreground">
                    {placeText(file) || describeLand(file)}
                </Text>
                <Text className={clsx("text-sm font-sans-bold", resultLook[look].text)}>{t(resultLook[look].short)}</Text>
            </View>
        </Press>
    );
}

const styles = StyleSheet.create({ half: { width: "48%" }, whole: { width: "100%" } });
