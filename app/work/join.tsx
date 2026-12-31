import * as Location from "expo-location";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { FileRow } from "@/components/helpers/FileRow";
import { KeptNote } from "@/components/KeptNote";
import { Loading } from "@/components/Skeleton";
import { Button, Chips, ChoiceCards, ErrorNote, ErrorState, Group, Hint, Screen, Section, Switch, TextField, Toggle } from "@/components/ui";
import { t } from "@/i18n";
import { knownMe, rememberIdSent } from "@/lib/account";
import { formatNumber, parseAmount } from "@/lib/format";
import { addProPaper, myPro, savePro, submitPro } from "@/lib/helpers/api";
import { LANGUAGES, WORKS, type MyPro, type PaperKind, type ProKind, type Work } from "@/lib/helpers/types";
import { sendSellerId } from "@/lib/market/photos";
import type { ProofSource } from "@/lib/proof";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useDraft } from "@/lib/useDraft";
import { useLoad } from "@/lib/useLoad";

const TOTAL = 3;

/** For surveyors, companies and advocates. Three short steps, and later the same pages to change something. */
export default function Join() {
    const { data: pro, failed, reload, retry } = useLoad(myPro);
    if (pro === undefined) return <Screen back title={t("pro.join")}>{failed ? <ErrorState offline onRetry={retry} /> : <Loading shape="page" />}</Screen>;
    return <Steps pro={pro} reload={reload} />;
}

function Steps({ pro, reload }: { pro: MyPro | null; reload(): Promise<void> }) {
    const { part } = useLocalSearchParams<{ part?: string }>();
    const joined = pro !== null && pro.status !== "draft";
    const [at, setAt] = useState<1 | 2 | 3>(!pro ? 1 : joined && part !== "papers" ? 2 : 3);
    const [kind, setKind] = useState<ProKind>(pro?.kind ?? "surveyor");
    if (at === 1) {
        const cards = (["surveyor", "company", "advocate"] as const).map((value) => ({ value, label: t(`pro.${value}`), help: t(value === "company" ? "pro.withPapers" : "pro.withCertificate"), icon: value === "surveyor" ? ("ruler" as const) : value === "company" ? ("building" as const) : ("scale" as const) }));
        return (
            <Screen back large step={{ at: 1, total: TOTAL, back: false }} title={t("pro.join")} lead={t("pro.joinLead")} footer={<Button label={t("common.next")} onPress={() => setAt(2)} />}>
                <ChoiceCards<ProKind> label={t("pro.join")} value={kind} onChange={setKind} options={cards} />
                <Section title={t("pro.get")}>
                    <View className="gap-3">
                        <Hint icon="check">{t("pro.get1")}</Hint>
                        <Hint icon="check">{t("pro.get2")}</Hint>
                        <Hint icon="check">{t("pro.get3")}</Hint>
                    </View>
                </Section>
            </Screen>
        );
    }
    if (at === 2) return <About key={kind} kind={kind} pro={pro} joined={joined} onBack={joined ? undefined : () => setAt(1)} onSaved={async (again) => { await reload(); if (joined && !again) router.back(); else setAt(3); }} />;
    return pro ? <Papers pro={pro} reload={reload} onBack={() => setAt(2)} /> : null;
}

interface AboutForm {
    name: string;
    number: string;
    area: string;
    place: { latitude: number; longitude: number } | null;
    works: Work[];
    languages: string[];
    video: boolean;
    phone: string;
    showPhone: boolean;
    percent: string;
    visit: string;
}
type Wrong = Partial<Record<"name" | "number" | "area" | "works" | "phone" | "percent", string>>;

function About({ kind, pro, joined, onBack, onSaved }: { kind: ProKind; pro: MyPro | null; joined: boolean; onBack?: () => void; onSaved(again: boolean): Promise<void> }) {
    const { store } = useApp();
    const { value: form, change, restored, clear, startAgain } = useDraft<AboutForm>(`work:${kind}`, () => {
        const same = pro?.kind === kind ? pro : null;
        return {
            name: same?.name ?? "", number: same?.registration_no ?? "", area: same?.area_name ?? "",
            place: same && same.latitude !== null && same.longitude !== null ? { latitude: same.latitude, longitude: same.longitude } : null,
            works: same?.works ?? [], languages: same?.languages ?? ["english"], video: same?.by_video ?? false, phone: same?.phone ?? knownMe(store)?.phone ?? "", showPhone: same?.show_phone ?? false,
            percent: same?.charges_percent != null ? String(same.charges_percent) : "", visit: same?.charges_visit != null ? String(same.charges_visit) : "",
        };
    }, JSON.stringify([pro?.name, pro?.registration_no, pro?.phone]));
    const [wrong, setWrong] = useState<Wrong>({});
    const { busy, error, run } = useAction();
    const finding = useAction();
    const set = (part: Partial<AboutForm>) => {
        change((now) => ({ ...now, ...part }));
        setWrong({});
    };
    const turn = <T extends string>(list: T[], one: T) => (list.includes(one) ? list.filter((item) => item !== one) : [...list, one]);
    const here = () =>
        void finding.run(async () => {
            const { granted } = await Location.requestForegroundPermissionsAsync();
            if (!granted) throw new Error(t("file.locationDenied"));
            const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }).catch(() => {
                throw new Error(t("file.locationFailed"));
            });
            // Two decimals is about a kilometre. Nothing closer leaves the phone.
            set({ place: { latitude: Number(coords.latitude.toFixed(2)), longitude: Number(coords.longitude.toFixed(2)) } });
        });
    const save = () => {
        const percent = form.percent.trim() ? Number(form.percent.replace(",", ".")) : null;
        const problems: Wrong = {
            ...(form.name.trim().length < 2 && { name: t("pro.nameNeeded") }),
            ...(!form.number.trim() && { number: t("pro.numberNeeded") }),
            ...(form.area.trim().length < 2 && { area: t("pro.areaNeeded") }),
            ...(form.works.length === 0 && { works: t("pro.worksNeeded") }),
            ...(form.phone.replace(/\D/g, "").length < 9 && { phone: t("pro.phoneNeeded") }),
            ...(percent !== null && !(percent >= 0 && percent <= 100) && { percent: t("pro.percentWrong") }),
        };
        setWrong(problems);
        if (Object.keys(problems).length > 0) return;
        void run(async () => {
            await savePro({
                kind, name: form.name, registration_no: form.number, area_name: form.area, latitude: form.place?.latitude ?? null, longitude: form.place?.longitude ?? null,
                works: form.works, languages: form.languages, by_video: form.video, phone: form.phone, show_phone: form.showPhone, charges_percent: percent, charges_visit: parseAmount(form.visit) || null,
            });
            await clear();
            // Another name, number or phone makes it a draft again, and then the papers page sends it.
            await onSaved(joined && (pro?.name !== form.name.trim() || pro.registration_no !== form.number.trim() || pro.phone !== form.phone.trim()));
        });
    };
    return (
        <Screen back large onBack={onBack} step={joined ? undefined : { at: 2, total: TOTAL, back: false }} title={t("pro.about")} lead={t(joined ? "pro.editWarn" : "pro.aboutLead")} error={error} footer={<Button label={t(joined ? "common.save" : "common.next")} busy={busy} onPress={save} />}>
            <KeptNote show={restored} onStartAgain={startAgain} />
            <TextField label={t("pro.name")} placeholder={t("example.certificate")} value={form.name} onChangeText={(name) => set({ name })} error={wrong.name} maxLength={120} />
            <TextField label={t("pro.number")} placeholder={t("example.certificate")} help={t("pro.numberHelp")} value={form.number} onChangeText={(number) => set({ number })} error={wrong.number} maxLength={60} autoCapitalize="characters" />
            <Section title={t("pro.works")}>
                <Group>
                    {WORKS[kind].map((one) => (
                        <Toggle key={one} label={t(kind === "company" && one === "sell" ? "helper.sell" : kind === "company" ? "helper.visit" : `work.${one}`)} value={form.works.includes(one)} onChange={() => set({ works: turn(form.works, one) })} />
                    ))}
                </Group>
                {wrong.works ? <ErrorNote>{wrong.works}</ErrorNote> : null}
            </Section>
            <TextField icon="map-pin" label={t("pro.area")} placeholder={t("example.area")} help={t("pro.placeHelp")} value={form.area} onChangeText={(area) => set({ area })} error={wrong.area} maxLength={80} />
            <Button small kind="plain" icon={form.place ? "check" : "locate"} label={t(form.place ? "pro.placeSet" : "pro.here")} busy={finding.busy} onPress={here} />
            {finding.error ? <ErrorNote>{finding.error}</ErrorNote> : null}
            <TextField icon="phone" label={t("pro.phone")} placeholder={t("example.phone")} help={t("pro.phoneHelp")} value={form.phone} onChangeText={(phone) => set({ phone })} error={wrong.phone} keyboardType="phone-pad" autoComplete="tel" maxLength={30} />
            <Group>
                <Switch label={t("pro.showPhone")} detail={t("pro.showPhoneHelp")} value={form.showPhone} onChange={(showPhone) => set({ showPhone })} />
                {kind === "company" ? null : <Switch label={t("pro.video")} value={form.video} onChange={(video) => set({ video })} />}
            </Group>
            <Section title={t("pro.languages")}>
                <Group>
                    {LANGUAGES.map((one) => (
                        <Toggle key={one} label={t(`language.${one}`)} value={form.languages.includes(one)} onChange={() => set({ languages: turn(form.languages, one) })} />
                    ))}
                </Group>
            </Section>
            {kind === "company" ? (
                <>
                    <TextField optional after="%" label={t("pro.percent")} placeholder="5" value={form.percent} onChangeText={(percent) => set({ percent })} error={wrong.percent} keyboardType="decimal-pad" maxLength={5} />
                    <TextField optional before="UGX" label={t("pro.visitPrice")} placeholder="150,000" value={parseAmount(form.visit) ? formatNumber(parseAmount(form.visit) ?? 0) : form.visit} onChangeText={(visit) => set({ visit })} keyboardType="number-pad" />
                </>
            ) : null}
        </Screen>
    );
}

const PAPERS: Record<ProKind, PaperKind[]> = { surveyor: ["certificate", "office"], advocate: ["certificate", "office"], company: ["registration", "authority", "tax", "office"] };
const OPTIONAL: PaperKind[] = ["office", "tax"];

function Papers({ pro, reload, onBack }: { pro: MyPro; reload(): Promise<void>; onBack(): void }) {
    const { user, store } = useApp();
    const { busy, error, setError, run } = useAction();
    const [month] = useState(() => new Date().getMonth());
    // From November people already have the one for next year.
    const years = month >= 10 ? ([pro.year, pro.year + 1] as const) : ([pro.year] as const);
    const [year, setYear] = useState<number>(years.find((one) => !pro.papers.some((paper) => paper.kind === "certificate" && paper.year === one)) ?? pro.year);
    if (!user) return null;
    const add = (kind: PaperKind) => (source: ProofSource) =>
        void run(async () => {
            if (await addProPaper(user.id, kind, kind === "certificate" ? year : null, source)) await reload();
        });
    const addId = (source: ProofSource) =>
        void run(async () => {
            if (!(await sendSellerId(user.id, source))) return;
            await rememberIdSent(store, user.id);
            await reload();
        });
    const done = (kind: PaperKind) => {
        const paper = pro.papers.filter((one) => one.kind === kind && (kind !== "certificate" || one.year === year)).at(-1);
        return paper ? (paper.year ? t("pro.addedYear", { year: paper.year }) : t("pro.added")) : null;
    };
    const waiting = pro.status === "draft" || pro.status === "rejected";
    const send = () => {
        if (pro.missing.some((code) => code.startsWith("paper:"))) return setError(t("pro.stillMissing"));
        void run(async () => {
            await submitPro();
            router.dismissTo("/work");
        });
    };
    return (
        <Screen
            back
            large
            onBack={waiting ? onBack : undefined}
            step={waiting ? { at: 3, total: TOTAL, back: false } : undefined}
            title={t("pro.papers")}
            lead={t("pro.papersLead")}
            error={error}
            footer={waiting ? <Button label={t("pro.send")} busy={busy} onPress={send} /> : <Button kind="secondary" label={t("common.close")} onPress={() => router.back()} />}
        >
            {pro.kind !== "company" && years.length > 1 ? (
                <Section title={t("pro.forYear")}>
                    <Chips look="fill" label={t("pro.forYear")} value={String(year)} onChange={(next) => setYear(Number(next))} options={years.map((one) => ({ value: String(one), label: String(one) }))} />
                </Section>
            ) : null}
            <Group>
                {PAPERS[pro.kind].map((kind) => (
                    <FileRow key={kind} pdf={kind !== "office"} label={t(`pro.paper.${kind}`)} detail={OPTIONAL.includes(kind) ? t("common.optional") : undefined} done={done(kind)} disabled={busy} onAdd={add(kind)} />
                ))}
                <FileRow label={t("pro.paper.id")} detail={t("pro.idPrivate")} done={pro.missing.includes("paper:id") ? null : t("pro.added")} disabled={busy} onAdd={addId} />
            </Group>
            {pro.kind === "company" ? null : <Hint icon="calendar">{t("pro.ends")}</Hint>}
        </Screen>
    );
}
