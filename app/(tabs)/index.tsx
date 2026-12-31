import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { AskedOfMe, useAsked } from "@/components/AskedOfMe";
import { whatNext } from "@/components/CheckList";
import { FirstDownload } from "@/components/FirstDownload";
import { LandPhoto } from "@/components/LandPhoto";
import { CheckProgress, resultOf, ResultLine } from "@/components/LandResult";
import { Press } from "@/components/motion";
import { PhotoCard } from "@/components/PhotoCard";
import { Sheet } from "@/components/Sheet";
import { SyncProblem, SyncSign } from "@/components/SyncStatus";
import { Button, EmptyState, LargeText, Screen, Section, SignIcon, Small } from "@/components/ui";
import { t } from "@/i18n";
import { describeLand, shortPlace, proofIds, summarize } from "@/lib/landFile";
import { useApp, useStore } from "@/lib/session/AppProvider";
import { DOWNLOADED } from "@/lib/store/sync";
import type { LandFile } from "@/lib/store/types";

/** More than this many land files are shown only when someone asks for all of them. */
const FEW = 4;

export default function MyLand() {
    const store = useStore();
    const { features } = useApp();
    const [adding, setAdding] = useState(false);
    const [all, setAll] = useState(false);
    const files = store.files().filter((file) => !file.archived_at);
    const asked = useAsked();
    const arriving = files.length === 0 && !store.meta(DOWNLOADED);
    const check = () => router.push("/file/new");
    const add = () => (features.marketplace_enabled ? setAdding(true) : check());
    const then = (go: () => void) => () => {
        setAdding(false);
        go();
    };
    const [first, ...others] = files;
    return (
        <>
            <Screen
                tab
                title={t("land.title")}
                action={arriving ? undefined : <SyncSign />}
                middle={!arriving && !first && !asked}
                footer={
                    arriving ? undefined : (
                        <>
                            <Button icon="plus" label={t("land.add")} onPress={add} />
                            {first ? null : <Button kind="secondary" label={t("land.sample")} onPress={() => router.push("/sample")} />}
                        </>
                    )
                }
            >
                <SyncProblem />
                {asked ? <AskedOfMe asked={asked} /> : null}
                {arriving ? (
                    <FirstDownload shape="land" />
                ) : !first ? (
                    <EmptyState icon="map" title={t("land.emptyTitle")} body={t("land.emptyBody")} />
                ) : (
                    <>
                        <FirstFile file={first} />
                        {others.length > 0 ? (
                            <Section title={t("land.files")} more={others.length > FEW && !all ? { label: t("common.viewAll"), onPress: () => setAll(true) } : undefined}>
                                {others.slice(0, all ? undefined : FEW).map((file) => (
                                    <FileRow key={file.id} file={file} />
                                ))}
                            </Section>
                        ) : null}
                    </>
                )}
            </Screen>
            {adding ? (
                <Sheet title={t("land.add")} lead={t("land.addHelp")} onClose={() => setAdding(false)}>
                    <PhotoCard photo="grass" label={t("land.addCheck")} detail={t("land.addCheckHelp")} onPress={then(check)} />
                    <PhotoCard photo="gate" label={t("land.addSell")} detail={t("land.addSellHelp")} onPress={then(() => router.push("/sell"))} />
                    {features.helpers_enabled ? <PhotoCard photo="survey" label={t("help.row")} detail={t("help.detail")} onPress={then(() => router.push("/helpers"))} /> : null}
                </Sheet>
            ) : null}
        </>
    );
}

const openFile = (id: string) => router.push({ pathname: "/file/[id]", params: { id } });

function useSummary(file: LandFile) {
    const store = useStore();
    return summarize(file, store.checks(file.id), proofIds(store.documents(file.id)));
}

/** The newest land file, large, with how far it is and the way to go on. */
function FirstFile({ file }: { file: LandFile }) {
    const summary = useSummary(file);
    const words = resultOf(summary);
    const next = whatNext(summary.lines)[0];
    const place = shortPlace(file) || describeLand(file);
    const stop = words.look === "stop";
    return (
        <View className="gap-3.5">
            <Pressable accessibilityRole="button" accessibilityLabel={`${file.title}. ${words.title}`} onPress={() => openFile(file.id)} className="gap-3.5 active:opacity-85">
                <View className="overflow-hidden rounded-photo">
                    <LandPhoto fileId={file.id} height={138} />
                    <View className={stop ? "absolute right-3 top-3 min-h-8.5 flex-row items-center gap-1.5 rounded-[10px] bg-paper px-3" : "absolute right-3 top-3 min-h-8.5 justify-center rounded-[10px] bg-badge px-3"}>
                        {stop ? <SignIcon sign="stop" /> : null}
                        <Text className={stop ? "text-sm font-semibold text-destructive" : "text-sm font-semibold text-on-primary"}>{stop || words.look !== "not_ready" ? words.title : t("land.inProgress")}</Text>
                    </View>
                </View>
                <View className="gap-0.5">
                    <LargeText size="xl" most={1.4} numberOfLines={2} className="font-bold text-foreground">
                        {file.title}
                    </LargeText>
                    <Text numberOfLines={1} className="text-base font-normal text-muted-foreground">
                        {place}
                    </Text>
                </View>
                <CheckProgress words={words} />
            </Pressable>
            <Button
                kind="secondary"
                after="arrow-right"
                label={t(next?.status === "problem" ? "result.solve" : next ? "land.continue" : "land.open")}
                onPress={() => (next && next.status !== "problem" ? router.push({ pathname: "/file/[id]/check/[checkId]", params: { id: file.id, checkId: next.check.id } }) : openFile(file.id))}
            />
        </View>
    );
}

function FileRow({ file }: { file: LandFile }) {
    const words = resultOf(useSummary(file));
    return (
        <Press accessibilityRole="button" accessibilityLabel={`${file.title}. ${words.title}`} onPress={() => openFile(file.id)} className="flex-row items-center gap-4 active:opacity-70">
            <View className="overflow-hidden rounded-thumb">
                <LandPhoto fileId={file.id} width={88} height={76} />
            </View>
            <View className="flex-1 gap-0.5">
                <Text numberOfLines={2} className="text-base font-semibold text-foreground">
                    {file.title}
                </Text>
                <Small>{shortPlace(file) || describeLand(file)}</Small>
                <ResultLine words={words} />
            </View>
        </Press>
    );
}
