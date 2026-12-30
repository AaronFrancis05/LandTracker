import { clsx } from "clsx";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { whatNext } from "@/components/CheckList";
import { FirstDownload } from "@/components/FirstDownload";
import { GuideList } from "@/components/GuideList";
import { CheckCount, countText, resultLook } from "@/components/LandResult";
import { Photo } from "@/components/Photo";
import { SyncProblem, SyncSign } from "@/components/SyncStatus";
import { Button, EmptyState, Group, Icon, LargeText, Row, Screen, Section } from "@/components/ui";
import { t } from "@/i18n";
import { checkName, describeLand, placeText, proofIds, resultText, summarize } from "@/lib/landFile";
import { useStore } from "@/lib/session/AppProvider";
import { DOWNLOADED } from "@/lib/store/sync";
import type { LandFile } from "@/lib/store/types";

export default function MyLand() {
    const store = useStore();
    const files = store.files().filter((file) => !file.archived_at);
    const arriving = files.length === 0 && !store.meta(DOWNLOADED);
    const start = () => router.push("/file/new");
    const [first, ...others] = files;
    return (
        <Screen tab title={t("land.title")} action={arriving ? undefined : <SyncSign />}>
            <SyncProblem />
            {arriving ? (
                <FirstDownload shape="land" />
            ) : !first ? (
                <>
                    <EmptyState title={t("land.emptyTitle")} body={t("land.emptyBody")}>
                        <Photo name="mark" height={200} />
                    </EmptyState>
                    <View className="gap-2">
                        <Button label={t("land.start")} onPress={start} />
                        <Button kind="quiet" label={t("land.sample")} onPress={() => router.push("/sample")} />
                    </View>
                </>
            ) : (
                <View className="gap-4">
                    <FirstFile file={first} />
                    <Group>
                        {others.map((file) => (
                            <FileRow key={file.id} file={file} />
                        ))}
                        <Row adds icon="plus" label={t("land.start")} onPress={start} />
                    </Group>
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

/** The newest land file, on the one green card of the page, with what to do next as its last line. */
function FirstFile({ file }: { file: LandFile }) {
    const { result, lines } = useSummary(file);
    const { look, title } = resultText(result);
    const next = whatNext(lines)[0];
    return (
        <View className="overflow-hidden rounded-panel bg-primary">
            <Pressable accessibilityRole="button" accessibilityLabel={`${file.title}. ${title}`} onPress={() => openFile(file.id)} className="gap-4 p-4 active:opacity-80">
                <View>
                    <LargeText size="lg" most={1.3} numberOfLines={2} className="font-semibold text-on-primary">
                        {file.title}
                    </LargeText>
                    <Text numberOfLines={1} className="text-sm font-normal text-on-dark-muted">
                        {placeText(file) || describeLand(file)}
                    </Text>
                </View>
                <CheckCount dark statuses={lines.map((line) => line.status)} />
                <Text className="text-base font-normal text-on-primary">{t(resultLook[look].short)}</Text>
            </Pressable>
            {next ? (
                <>
                    <View className="ml-4 h-px bg-on-dark/20" />
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${t("result.next")}: ${checkName(next.check.id)}. ${t(`status.${next.status}`)}`}
                        onPress={() => router.push({ pathname: "/file/[id]/check/[checkId]", params: { id: file.id, checkId: next.check.id } })}
                        className="min-h-14 flex-row items-center gap-3 px-4 py-3 active:opacity-80"
                    >
                        <View className="flex-1">
                            <Text className="text-sm font-normal text-on-dark-muted">{t(next.status === "problem" ? "result.solve" : "result.next")}</Text>
                            <Text className="text-base font-medium text-on-primary">{checkName(next.check.id)}</Text>
                        </View>
                        <Icon name="caret-right" color="onDarkMuted" size={18} />
                    </Pressable>
                </>
            ) : null}
        </View>
    );
}

function FileRow({ file }: { file: LandFile }) {
    const { result, lines } = useSummary(file);
    const { look, title } = resultText(result);
    return (
        <Row label={file.title} detail={placeText(file) || describeLand(file)} value={countText(lines.map((line) => line.status))} accessibilityLabel={`${file.title}. ${title}`} onPress={() => openFile(file.id)}>
            <Text className={clsx("text-sm font-normal", look === "stop" ? "text-destructive" : "text-muted-foreground")}>{t(resultLook[look].short)}</Text>
        </Row>
    );
}
