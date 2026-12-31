import { router } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";

import { Initials } from "@/components/Avatar";
import { KeptNote } from "@/components/KeptNote";
import { Photo } from "@/components/Photo";
import { Sheet, sheetGone } from "@/components/Sheet";
import { Button, Chips, ChoiceCards, Choices, Group, Hint, Row, Screen, Section, TextField, type FieldRef } from "@/components/ui";
import { t } from "@/i18n";
import type { Interest } from "@/lib/checks";
import { confirm } from "@/lib/confirm";
import { formatNumber, parseAmount } from "@/lib/format";
import { newId } from "@/lib/landFile";
import { addOrganisation, saveListing } from "@/lib/market/api";
import { addMustAgree, askMustAgree, removeMustAgree, saveListingAnswers } from "@/lib/market/selling";
import { LIVES_THERE, MUST_AGREE, PURPOSES, type LivesThere, type Measured, type MustAgree, type MustAgreeRelation, type MyListing, type Organisation, type Purpose } from "@/lib/market/types";
import { useApp } from "@/lib/session/AppProvider";
import { TextLink } from "@/components/TextLink";
import { needLink, shareWords } from "@/lib/share";
import type { LandFile } from "@/lib/store/types";
import { useAction } from "@/lib/useAction";
import { useDraft } from "@/lib/useDraft";

/** 2: details. 3: size. 4: who must agree. The first is app/sell.tsx and the last is the page that looks it over. */
export type SellStep = 2 | 3 | 4;
export const SELL_STEPS = 5;
const HOLDS = ["title", "kibanja", "lease", "customary"] as const satisfies Interest[];

interface Answers {
    area: string;
    interest: Interest;
    price: string;
    purpose: Purpose;
    description: string;
    size: string;
    measured: Measured | null;
    lives: LivesThere | null;
    seller: "me" | "company";
    company: string;
    number: string;
}
type Wrong = Partial<Record<"area" | "price" | "size" | "company" | "number", string>>;

interface Props {
    file: LandFile;
    listing: MyListing | null;
    organisations: Organisation[];
    people: MustAgree[];
    at: SellStep;
    /** One step after another. Otherwise somebody opened only this step to change it. */
    walking: boolean;
    onStep(step: SellStep): void;
    /** To the page that looks it over. */
    onDone(): void;
    reload(): Promise<unknown>;
}

export function SellSteps({ file, listing, organisations, people, at, walking, onStep, onDone, reload }: Props) {
    const { store, features } = useApp();
    const known = organisations.find((item) => item.id === listing?.organisation_id) ?? organisations[0];
    const { value: form, change, restored, clear, startAgain } = useDraft<Answers>(
        `${file.id}:sell`,
        () => ({
            area: listing?.area_name ?? [file.village ?? file.parish, file.district].filter(Boolean).join(", "),
            interest: file.interest,
            price: listing ? String(listing.price_ugx) : "",
            purpose: listing?.purpose ?? "home",
            description: listing?.description ?? "",
            size: String(listing?.size_m2 ?? file.size_m2 ?? ""),
            measured: listing?.measured ?? null,
            lives: listing?.lives_there ?? null,
            seller: listing?.organisation_id ? "company" : "me",
            company: known?.name ?? "",
            number: known?.registration_no ?? "",
        }),
        listing ? JSON.stringify([listing.price_ugx, listing.size_m2, listing.purpose, listing.area_name, listing.description]) : "",
    );
    const area = useRef<FieldRef>(null);
    const price = useRef<FieldRef>(null);
    const size = useRef<FieldRef>(null);
    const company = useRef<FieldRef>(null);
    const number = useRef<FieldRef>(null);
    const [wrong, setWrong] = useState<Wrong>({});
    const [cameBack, setCameBack] = useState(false);
    const [adding, setAdding] = useState(false);
    const { busy, error, run } = useAction();
    const set = (part: Partial<Answers>) => {
        change((now) => ({ ...now, ...part }));
        // What was wrong is not said any more while it is being put right.
        setWrong((now) => Object.fromEntries(Object.entries(now).filter(([name]) => !(name in part))));
    };

    const amount = parseAmount(form.price);
    const metres = Number(form.size.replace(/[,\s]/g, ""));
    /** The first field to put right comes into view. */
    const stopAt = (problems: Wrong) => {
        setWrong(problems);
        const first = (Object.keys(problems) as (keyof Wrong)[])[0];
        if (first) ({ area, price, size, company, number })[first].current?.focus();
        return Boolean(first);
    };
    const detailsWrong = () =>
        stopAt({
            ...(form.area.trim().length >= 2 ? {} : { area: t("sell.areaNeeded") }),
            ...(amount ? {} : { price: t("sell.priceWrong") }),
        });
    const sizeWrong = () => stopAt(metres > 0 ? {} : { size: t("file.sizeWrong") });
    const sellerWrong = () =>
        stopAt(
            form.seller === "me"
                ? {}
                : {
                      ...(form.company.trim() ? {} : { company: t("sell.companyNeeded") }),
                      ...(form.number.trim() ? {} : { number: t("sell.numberNeeded") }),
                  },
        );

    const save = async () => {
        if (!amount) return;
        let organisationId: string | null = null;
        if (form.seller === "company") {
            const same = organisations.find((item) => item.name === form.company.trim() && item.registration_no === form.number.trim());
            organisationId = same?.id ?? newId();
            if (!same) await addOrganisation({ id: organisationId, name: form.company.trim(), registration_no: form.number.trim() });
        }
        if (form.interest !== file.interest) await store.saveFile({ ...file, interest: form.interest });
        const id = await saveListing({ landFileId: file.id, price: amount, size: metres, purpose: form.purpose, areaName: form.area, description: form.description, organisationId });
        await saveListingAnswers(id, form.measured, form.lives);
        await clear();
    };
    const next = (step: SellStep) => {
        setCameBack(false);
        onStep(step);
    };
    const back = () => {
        if (!walking || at === 2) return listing ? onDone() : router.back();
        setCameBack(true);
        onStep(at === 4 ? 3 : 2);
    };
    const step = walking ? { at, total: SELL_STEPS, back: cameBack } : undefined;
    const common = { back: true, onBack: back, large: true, step, error } as const;

    if (at === 2) {
        const go = () => {
            if (detailsWrong()) return;
            if (walking) return next(3);
            void run(async () => {
                await save();
                await reload();
                onDone();
            });
        };
        return (
            <Screen key="details" {...common} title={t("sell.tell")} footer={<Button label={t(walking ? "common.next" : "common.save")} busy={busy} onPress={go} />}>
                <KeptNote show={restored} onStartAgain={startAgain} />
                <TextField ref={area} icon="map-pin" label={t("sell.whereIs")} placeholder={t("example.area")} help={t("sell.areaHelp")} value={form.area} onChangeText={(area) => set({ area })} error={wrong.area} maxLength={80} />
                <Section title={t("sell.hold")}>
                    <Chips<Interest> label={t("sell.hold")} value={form.interest} onChange={(interest) => set({ interest })} options={HOLDS.map((value) => ({ value, label: t(`hold.${value}`) }))} />
                </Section>
                <TextField ref={price} before="UGX" label={t("sell.price")} placeholder={t("example.price")} value={inNumbers(form.price)} onChangeText={(price) => set({ price })} error={wrong.price} keyboardType="number-pad" />
                <Section title={t("listing.use")}>
                    <Chips label={t("listing.use")} value={form.purpose} onChange={(purpose) => set({ purpose })} options={PURPOSES.map((value) => ({ value, label: t(`purpose.${value}`) }))} />
                </Section>
                <TextField label={t("sell.near")} placeholder={t("example.near")} help={t("sell.descriptionHelp")} optional multiline value={form.description} onChangeText={(description) => set({ description })} maxLength={900} />
            </Screen>
        );
    }

    if (at === 3) {
        const go = (then?: () => void) => {
            if (sizeWrong()) return;
            // Without a price nothing can be saved. That is the step before.
            if (!amount) return onStep(2);
            void run(async () => {
                await save();
                if (walking) next(4);
                await reload();
                if (!walking) onDone();
                then?.();
            });
        };
        const looks = form.measured === "surveyor" && !listing?.survey_request_id && features.helpers_enabled;
        const plan = () => router.push({ pathname: "/file/[id]/check/[checkId]", params: { id: file.id, checkId: file.interest === "title" || file.interest === "lease" ? "boundary_survey" : "plot_size" } });
        return (
            <Screen
                key="size"
                {...common}
                title={t("sell.measuredTitle")}
                lead={t("sell.measuredLead")}
                footer={
                    looks ? (
                        <>
                            <Button label={t("sell.seeSurveyors")} busy={busy} onPress={() => go(() => router.push({ pathname: "/helpers/[kind]", params: { kind: "surveyor", land: file.id } }))} />
                            <Button kind="secondary" label={t("sell.skip")} disabled={busy} onPress={() => go()} />
                        </>
                    ) : (
                        <Button label={t(walking ? "common.next" : "common.save")} busy={busy} onPress={() => go()} />
                    )
                }
            >
                <TextField ref={size} after="m²" label={t("sell.size")} placeholder={t("example.minSize")} help={t("file.sizeHelp")} value={form.size} onChangeText={(size) => set({ size })} error={wrong.size} keyboardType="decimal-pad" />
                <ChoiceCards<Measured>
                    label={t("sell.measuredTitle")}
                    value={form.measured}
                    onChange={(measured) => set({ measured })}
                    options={[
                        { value: "plan", label: t("sell.havePlan"), help: t("sell.havePlanHelp"), icon: "file-text" },
                        ...(features.helpers_enabled || form.measured === "surveyor" ? [{ value: "surveyor" as const, label: t(listing?.survey_request_id ? "sell.wasMeasured" : "sell.findSurveyor"), help: t(listing?.survey_request_id ? "sell.wasMeasuredHelp" : "sell.findSurveyorHelp"), icon: "ruler" as const }] : []),
                        { value: "not_yet", label: t("sell.notNow"), help: t("sell.notNowHelp"), icon: "circle-help" },
                    ]}
                />
                {form.measured === "plan" ? <Button small kind="plain" icon="camera" label={t("sell.addPlan")} onPress={plan} /> : null}
                {looks ? (
                    <View className="overflow-hidden rounded-photo">
                        <Photo name="survey" height={150} />
                    </View>
                ) : null}
            </Screen>
        );
    }

    if (adding && listing) {
        return (
            <AddPerson
                onBack={() => setAdding(false)}
                onAdd={async (name, relation) => {
                    await addMustAgree(listing.id, name, relation);
                    await reload();
                    setAdding(false);
                }}
            />
        );
    }
    const go = () => {
        if (sellerWrong()) return;
        if (!amount) return onStep(2);
        void run(async () => {
            await save();
            await reload();
            onDone();
        });
    };
    return (
        <Screen key="rights" {...common} title={t("sell.agreeTitle")} lead={t("sell.agreeLead")} footer={<Button label={t(walking ? "common.next" : "common.save")} busy={busy} onPress={go} />}>
            <People people={people} area={form.area} reload={reload} />
            <Button small kind="plain" icon="user-plus" label={t("sell.addSomeone")} disabled={!listing} onPress={() => setAdding(true)} />
            <Section title={t("sell.lives")}>
                <Chips label={t("sell.lives")} value={form.lives} onChange={(lives) => set({ lives })} options={LIVES_THERE.map((value) => ({ value, label: t(`lives.${value}`) }))} />
            </Section>
            <Section title={t("sell.who")}>
                <Choices value={form.seller} onChange={(seller) => set({ seller })} options={[{ value: "me", label: t("sell.me") }, { value: "company", label: t("sell.company") }]} />
            </Section>
            {form.seller === "company" ? (
                <>
                    <TextField ref={company} label={t("sell.companyName")} placeholder={t("example.certificate")} value={form.company} onChangeText={(company) => set({ company })} error={wrong.company} maxLength={120} />
                    <TextField ref={number} label={t("sell.companyNumber")} placeholder={t("example.certificate")} value={form.number} onChangeText={(number) => set({ number })} error={wrong.number} maxLength={60} autoCapitalize="characters" />
                    <Hint icon="file-text">{t("sell.companyHelp")}</Hint>
                </>
            ) : null}
            <Hint icon="message">{t("sell.agreeHow")}</Hint>
        </Screen>
    );
}

/** Many zeros are easy to get wrong, so the commas are put in while it is typed. */
export const inNumbers = (text: string) => {
    const amount = parseAmount(text);
    return amount ? formatNumber(amount) : text;
};

/** How one of them stands: "Spouse, agreed". */
export const agreeWords = ({ relation, answer, asked_at }: MustAgree) =>
    t(answer === "yes" ? "agree.didAgree" : answer === "no" ? "agree.saidNo" : asked_at ? "agree.waiting" : "agree.notAsked", { who: t(`mustAgree.${relation}`) });

function People({ people, area, reload }: { people: MustAgree[]; area: string; reload(): Promise<unknown> }) {
    const { busy, error, run } = useAction();
    const [openId, setOpenId] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    /** Whose number is being written. */
    const [textId, setTextId] = useState<string | null>(null);
    const { features } = useApp();
    const person = people.find((one) => one.id === openId);
    const send = (one: MustAgree) =>
        void run(async () => {
            // Without a web address the link could not open, so nothing is asked then.
            needLink("agree", "x");
            const link = needLink("agree", await askMustAgree(one.id));
            await sheetGone();
            setCopied(await shareWords(t("agree.message", { name: one.name, area, link })));
            await reload();
        });
    const remove = async (one: MustAgree) => {
        await sheetGone();
        if (await confirm(t("agree.removeConfirm", { name: one.name }), t("sell.photosRemove"))) {
            void run(async () => {
                await removeMustAgree(one.id);
                await reload();
            });
        }
    };
    const then = (go: () => void) => () => {
        setOpenId(null);
        go();
    };
    return (
        <>
            <Group>
                <Row icon="user" label={t("agree.you")} detail={t("agree.youHelp")} />
            </Group>
            {people.length > 0 ? (
                <Group>
                    {people.map((one) => (
                        <Row
                            key={one.id}
                            leading={<Initials name={one.name} size={42} />}
                            label={one.name}
                            status={{ sign: one.answer === "yes" ? "done" : one.answer === "no" ? "stop" : "attention", text: agreeWords(one) }}
                            disabled={busy}
                            onPress={one.answer === "yes" ? undefined : () => setOpenId(one.id)}
                        />
                    ))}
                </Group>
            ) : (
                <Hint icon="users">{t("sell.agreeWho")}</Hint>
            )}
            {error ? <Hint icon="circle-alert">{error}</Hint> : null}
            {copied ? <Hint icon="check">{t("link.copied")}</Hint> : null}
            {textId ? <TextLink key={textId} page="agree" id={textId} onSent={reload} /> : null}
            {person ? (
                <Sheet title={person.name} lead={agreeWords(person)} onClose={() => setOpenId(null)}>
                    <Group>
                        <Row acts icon="send" label={t(person.asked_at ? "agree.sendAgain" : "agree.send")} detail={t("agree.sendHelp")} onPress={then(() => send(person))} />
                        {features.texts_enabled ? <Row acts icon="message" label={t("text.title")} onPress={then(() => setTextId(person.id))} /> : null}
                        {person.answer === "no" ? null : <Row danger icon="trash" label={t("agree.remove")} onPress={then(() => void remove(person))} />}
                    </Group>
                </Sheet>
            ) : null}
        </>
    );
}

function AddPerson({ onBack, onAdd }: { onBack(): void; onAdd(name: string, relation: MustAgreeRelation): Promise<void> }) {
    const [name, setName] = useState("");
    const [relation, setRelation] = useState<MustAgreeRelation | null>(null);
    const [wrong, setWrong] = useState<string | null>(null);
    const { busy, error, run } = useAction();
    const add = () => {
        if (name.trim().length < 2) return setWrong(t("agree.nameNeeded"));
        if (relation) void run(() => onAdd(name.trim(), relation));
    };
    return (
        <Screen back large onBack={onBack} title={t("sell.addSomeone")} lead={t("agree.addLead")} error={error} footer={<Button label={t("common.save")} busy={busy} disabled={!relation} onPress={add} />}>
            <TextField label={t("agree.name")} placeholder={t("example.name")} value={name} onChangeText={(text) => (setName(text), setWrong(null))} error={wrong} maxLength={80} autoCapitalize="words" autoComplete="off" />
            <Section title={t("agree.relation")}>
                <Choices value={relation} onChange={(next) => setRelation(next)} options={MUST_AGREE.map((value) => ({ value, label: t(`mustAgree.${value}`) }))} />
            </Section>
        </Screen>
    );
}
