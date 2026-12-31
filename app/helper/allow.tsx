import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";

import { Limits, PickOne } from "@/components/helpers/parts";
import { Loading } from "@/components/Skeleton";
import { Button, EmptyState, ErrorState, Hint, Screen } from "@/components/ui";
import { t } from "@/i18n";
import { changeGrant, chooseCompany, getHelperLog } from "@/lib/helpers/api";
import { NOTHING_ALLOWED, type Grant } from "@/lib/helpers/types";
import { useApp, useStore } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

/** What a company, or a person, may do for the owner. Also for changing it later. */
export default function Allow() {
    const { grant: grantId } = useLocalSearchParams<{ grant?: string }>();
    return grantId ? <Change id={grantId} /> : <Choose />;
}

function Change({ id }: { id: string }) {
    const { data, failed, retry } = useLoad(useCallback(() => getHelperLog(id), [id]));
    if (data) return <Form grant={data} name={data.name} lead={t("can.sells", { title: data.title })} onSave={(can, endsOn) => changeGrant(id, can, endsOn).then(() => router.back())} />;
    return (
        <Screen back title={t("can.title")}>
            {failed || data === null ? <ErrorState offline onRetry={retry} /> : <Loading shape="page" />}
        </Screen>
    );
}

function Choose() {
    const { helper = "", name = "", land } = useLocalSearchParams<{ helper?: string; name?: string; land?: string }>();
    const { syncNow } = useApp();
    const store = useStore();
    const files = store.files().filter((file) => !file.archived_at);
    const [landId, setLandId] = useState(land ?? files[0]?.id ?? "");
    const file = store.file(landId);
    if (!file) {
        return (
            <Screen back title={t("can.title")} footer={<Button label={t("sell.newLand")} onPress={() => router.push("/file/new")} />}>
                <EmptyState icon="map" title={t("help.choose")} body={t("help.chooseHelp")} />
            </Screen>
        );
    }
    return (
        <Form
            name={name}
            lead={[name, t("can.sells", { title: file.title })].join(". ")}
            land={files.length > 1 && !land ? { value: landId, options: files.map((one) => ({ value: one.id, label: one.title })), onChange: setLandId } : undefined}
            onSave={async (can, endsOn) => {
                await syncNow();
                const id = await chooseCompany(file.id, helper, can, endsOn);
                router.replace({ pathname: "/grant/[id]", params: { id } });
            }}
        />
    );
}

interface FormProps {
    name: string;
    lead: string;
    grant?: Grant;
    land?: { value: string; options: { value: string; label: string }[]; onChange(id: string): void };
    onSave(can: typeof NOTHING_ALLOWED, endsOn: string): Promise<unknown>;
}

function Form({ name, lead, grant, land, onSave }: FormProps) {
    const kind = grant?.kind ?? "company";
    const [can, setCan] = useState(() => {
        if (!grant) return NOTHING_ALLOWED;
        const { can_visit, can_message, can_photo, can_change_price, can_video, can_see_price, can_read_messages } = grant;
        return { can_visit, can_message, can_photo, can_change_price, can_video, can_see_price, can_read_messages };
    });
    const [endsOn, setEndsOn] = useState<string | null>(grant?.ends_on ?? null);
    const [wrong, setWrong] = useState(false);
    const { busy, error, setError, run } = useAction();
    const save = () => {
        if (!Object.values(can).some(Boolean)) return setError(t("can.nothing"));
        if (!endsOn) return setWrong(true);
        void run(() => onSave(can, endsOn));
    };
    return (
        <Screen back large title={kind === "person" ? t("can.titlePerson", { name }) : t("can.title")} lead={lead} error={error} footer={<Button label={t(grant ? "can.save" : "can.start")} busy={busy} onPress={save} />}>
            {land ? <PickOne icon="map" label={t("ask.land")} {...land} /> : null}
            <Limits
                kind={kind}
                can={can}
                endsOn={endsOn}
                endsWrong={wrong && !endsOn ? t("can.endsNeeded") : null}
                onCan={(next) => {
                    setCan(next);
                    setError(null);
                }}
                onEnds={setEndsOn}
            />
            <Hint icon="handshake">{t(grant ? "can.clear" : "can.starts")}</Hint>
        </Screen>
    );
}
