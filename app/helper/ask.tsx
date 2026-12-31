import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";

import { HelperRow, LandRow, PickOne } from "@/components/helpers/parts";
import { NotFound } from "@/components/NotFound";
import { Loading } from "@/components/Skeleton";
import { Button, Chips, EmptyState, ErrorState, Group, Hint, Icon, Screen, Section } from "@/components/ui";
import { t } from "@/i18n";
import { askHelpers, findHelpers } from "@/lib/helpers/api";
import { WANTED, WORKS, type RequestKind, type Wanted, type Work } from "@/lib/helpers/types";
import { useApp, useStore } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

const MOST = 5;

/** One question to several people at once, so prices can be compared. */
export default function Ask() {
    const { kind } = useLocalSearchParams<{ kind: string }>();
    return kind === "surveyor" || kind === "advocate" ? <Form kind={kind} /> : <NotFound />;
}

function Form({ kind }: { kind: RequestKind }) {
    const { land, to = "", work: asked, abroad } = useLocalSearchParams<{ land?: string; to?: string; work?: string; abroad?: string }>();
    const { syncNow } = useApp();
    const store = useStore();
    const files = store.files().filter((file) => !file.archived_at);
    const [landId, setLandId] = useState(land ?? files[0]?.id ?? "");
    const file = store.file(landId);
    const works: readonly Work[] = WORKS[kind];
    const [work, setWork] = useState<Work>(works.find((one) => one === asked) ?? works[0] ?? "measure");
    const [wanted, setWanted] = useState<Wanted>("next_week");
    const [chosen, setChosen] = useState(() => new Set(to.split(",").filter(Boolean)));
    const { data, failed, retry } = useLoad(useCallback(() => findHelpers(kind, "", landId || null), [kind, landId]));
    const { busy, error, run } = useAction();

    if (!file) {
        return (
            <Screen back title={t("ask.title")} footer={<Button label={t("sell.newLand")} onPress={() => router.push("/file/new")} />}>
                <EmptyState icon="map" title={t("help.choose")} body={t("help.chooseHelp")} />
            </Screen>
        );
    }
    const able = (data ?? []).filter((one) => one.works.includes(work));
    const ids = able.filter((one) => chosen.has(one.id)).map((one) => one.id);
    const turn = (id: string) =>
        setChosen((now) => {
            const next = new Set(now);
            if (!next.delete(id) && ids.length < MOST) next.add(id);
            return next;
        });
    const send = () =>
        void run(async () => {
            // The land must be online before somebody can be asked about it.
            await syncNow();
            const id = await askHelpers(file.id, work, wanted, ids, Boolean(abroad));
            router.replace({ pathname: "/request/[id]", params: { id } });
        });
    return (
        <Screen back title={t("ask.title")} error={error} footer={<Button label={ids.length === 1 ? t("ask.sendOne") : t("ask.send", { count: ids.length })} busy={busy} disabled={ids.length === 0} onPress={send} />}>
            {files.length > 1 && !land ? <PickOne icon="map" label={t("ask.land")} value={landId} onChange={setLandId} options={files.map((one) => ({ value: one.id, label: one.title }))} /> : null}
            <LandRow file={file} />
            <Section title={t("ask.need")}>
                <Chips<Work> label={t("ask.need")} value={work} onChange={setWork} options={works.map((value) => ({ value, label: t(`work.${value}`) }))} />
            </Section>
            <PickOne<Wanted> icon="calendar" label={t("ask.when")} value={wanted} onChange={setWanted} options={WANTED.map((value) => ({ value, label: t(`wanted.${value}`) }))} />
            <Section title={t("ask.to")} help={t("ask.toHelp")}>
                {failed ? <ErrorState offline old={Boolean(data)} onRetry={retry} /> : null}
                {!data && !failed ? <Loading shape="iconRows" /> : null}
                {data && able.length === 0 ? <Hint icon="users">{t("ask.noneFor")}</Hint> : null}
                {able.length > 0 ? (
                    <Group>
                        {able.map((helper) => (
                            <HelperRow key={helper.id} helper={helper} end={<Icon name={ids.includes(helper.id) ? "circle-check" : "circle"} color={ids.includes(helper.id) ? "primary" : "control"} size={26} />} onPress={() => turn(helper.id)} />
                        ))}
                    </Group>
                ) : null}
            </Section>
            <Hint icon="lock">{t("ask.private")}</Hint>
        </Screen>
    );
}
