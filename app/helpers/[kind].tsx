import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useDeferredValue, useState } from "react";

import { HelperRow } from "@/components/helpers/parts";
import { NotFound } from "@/components/NotFound";
import { Loading } from "@/components/Skeleton";
import { Button, Chips, EmptyState, ErrorState, Group, Hint, Screen, TextField } from "@/components/ui";
import { t } from "@/i18n";
import { findHelpers, HELPERS_PAGE } from "@/lib/helpers/api";
import { PRO_KINDS, WORKS, type HelperCard, type ProKind, type Work } from "@/lib/helpers/types";
import { useStore } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

const ALL = "all";
const VIDEO = "video";
const notes = { surveyor: "help.surveyorNote", company: "help.companyNote", advocate: "help.advocateNote" } as const;

export default function HelperList() {
    const { kind } = useLocalSearchParams<{ kind: string }>();
    const known = PRO_KINDS.find((one) => one === kind);
    return known ? <List kind={known} /> : <NotFound />;
}

function List({ kind }: { kind: ProKind }) {
    const { land, abroad } = useLocalSearchParams<{ land?: string; abroad?: string }>();
    const file = useStore().file(land ?? "");
    const [area, setArea] = useState("");
    const search = useDeferredValue(area.trim().length >= 2 ? area : "");
    const { data, failed, reload, retry } = useLoad(useCallback(() => findHelpers(kind, search, land ?? null), [kind, search, land]));
    const [more, setMore] = useState<{ search: string; rows: HelperCard[]; end: boolean }>({ search: "", rows: [], end: false });
    const { busy, error, run } = useAction();
    const [only, setOnly] = useState<Work | typeof ALL | typeof VIDEO>(ALL);

    const added = more.search === search ? more.rows : [];
    const rows = [...(data ?? []), ...added.filter((row) => !data?.some((one) => one.id === row.id))];
    const shown = rows.filter((row) => only === ALL || (only === VIDEO ? row.by_video : row.works.includes(only)));
    const ends = !data || data.length < HELPERS_PAGE || (more.search === search && more.end);
    const next = () =>
        void run(async () => {
            const page = await findHelpers(kind, search, land ?? null, (data?.length ?? 0) + added.length);
            setMore({ search, rows: [...added, ...page], end: page.length < HELPERS_PAGE });
        });
    // The nearest three that do this work.
    const first = shown.slice(0, 3).map((row) => row.id);
    const passed = { ...(land && { land }), ...(abroad && { abroad }) };
    const ask = () => router.push({ pathname: "/helper/ask", params: { kind, to: first.join(","), ...(only !== ALL && only !== VIDEO && { work: only }), ...passed } });
    return (
        <Screen
            back
            title={t(`help.${kind}`)}
            onRefresh={reload}
            error={error}
            footer={kind !== "company" && first.length > 0 ? <Button label={first.length === 1 ? t("help.askOne") : t("help.askMany", { count: first.length })} onPress={ask} /> : undefined}
        >
            <TextField icon="search" label={t("help.search")} placeholder={file?.district ?? t("example.area")} value={area} onChangeText={setArea} maxLength={60} autoCorrect={false} returnKeyType="search" />
            <Chips<typeof only>
                look="slide"
                label={t("helper.does")}
                value={only}
                onChange={setOnly}
                options={[{ value: ALL, label: t("help.all") }, ...WORKS[kind].map((work) => ({ value: work, label: t(`work.${work}`) })), ...(kind === "advocate" ? [{ value: VIDEO, label: t("gets.video_call") } as const] : [])]}
            />
            {failed ? <ErrorState offline old={Boolean(data)} onRetry={retry} /> : null}
            {!data && !failed ? <Loading shape="iconRows" /> : null}
            {shown.length > 0 ? (
                <Group>
                    {shown.map((helper) => (
                        <HelperRow key={helper.id} helper={helper} onPress={() => router.push({ pathname: "/helper/[id]", params: { id: helper.id, ...passed } })} />
                    ))}
                </Group>
            ) : null}
            {data && shown.length === 0 ? (
                <EmptyState icon="users" title={t(search || only !== ALL ? "help.noneFound" : "help.none")} body={t(search || only !== ALL ? "help.noneFoundBody" : "help.noneBody")} />
            ) : null}
            {ends ? null : <Button kind="plain" label={t("help.more")} busy={busy} onPress={next} />}
            <Hint icon="info">{t(notes[kind])}</Hint>
        </Screen>
    );
}
