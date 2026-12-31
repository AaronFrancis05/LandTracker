import { router } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";

import { checkIcons, whatNext } from "@/components/CheckList";
import { fromDraft, InterestPart, NumbersPart, PlacePart, sizeError, TenurePart, toDraft, type Draft } from "@/components/LandForm";
import { KeptNote } from "@/components/KeptNote";
import { StepIn } from "@/components/motion";
import { Body, Button, Chips, Disclosure, Group, Heading, Hint, Notice, Row, Screen, Section, TextField, type FieldRef } from "@/components/ui";
import { checkById } from "@/content/checks";
import { t, type TextKey } from "@/i18n";
import { isSettled, type CheckStatus } from "@/lib/checks";
import { today } from "@/lib/format";
import { checkName, emptyFile, newId, shortPlace, summarize } from "@/lib/landFile";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useDraft } from "@/lib/useDraft";

const SELLERS = ["owner", "family", "broker", "company", "unknown"] as const;
type Answer = "yes" | "no" | "unsure";
const CITIZEN = "buyer_citizenship";

const blank = () => ({
    draft: toDraft(emptyFile()),
    seller: { name: "", phone: "", is: "owner" as (typeof SELLERS)[number] },
    citizen: null as Answer | null,
    paid: null as Answer | null,
    step: 0,
});

const STEPS = ["what", "tenure", "where", "seller", "buyer", "ready"] as const;
type Step = (typeof STEPS)[number];
const titles: Record<Step, TextKey> = { what: "file.what", tenure: "file.tenure", where: "file.where", seller: "file.who", buyer: "file.you", ready: "file.ready" };
const leads: Partial<Record<Step, TextKey>> = { what: "file.whatHelp", tenure: "file.tenureHelp", where: "file.whereHelp", seller: "file.whoHelp", buyer: "file.youHelp" };

/** One question on each screen. "I am not sure" is always allowed. */
export default function NewFile() {
    const { store } = useApp();
    const { value: form, change: setForm, restored, clear, startAgain } = useDraft("newCheck", blank);
    const { draft, seller, citizen, paid, step } = form;
    const [back, setBack] = useState(false);
    const [areaError, setAreaError] = useState<string | null>(null);
    const { busy, error, run } = useAction();
    const areaField = useRef<FieldRef>(null);
    const setSeller = (part: Partial<typeof seller>) => setForm((now) => ({ ...now, seller: { ...now.seller, ...part } }));

    const change = (part: Partial<Draft>) => {
        if (part.village !== undefined) setAreaError(null);
        setForm((now) => {
            const next = { ...now.draft, ...part };
            // Customary land is the only type that fits a customary sale, so do not ask twice.
            if (part.interest === "customary") next.tenure = "customary";
            else if (part.interest && next.tenure === "customary") next.tenure = "unsure";
            return { ...now, draft: next };
        });
    };
    const steps = STEPS.filter((name) => name !== "tenure" || draft.interest !== "customary");
    const at = Math.min(step, steps.length - 1);
    const name = steps[at] ?? "what";
    const move = (by: 1 | -1) => {
        setBack(by < 0);
        setForm((now) => ({ ...now, step: at + by }));
    };
    const next = () => {
        if (name === "where") {
            if (!draft.village?.trim()) {
                areaField.current?.focus();
                return setAreaError(t("file.areaNeeded"));
            }
            if (sizeError(draft)) return;
        }
        move(1);
    };
    // Someone who is not a citizen can take a lease, so with a lease this is asked on the page of the check itself.
    const asksCitizen = draft.interest !== "lease";
    const known: { check_id: string; status: CheckStatus; reason: null }[] =
        asksCitizen && (citizen === "yes" || citizen === "no") ? [{ check_id: CITIZEN, status: citizen === "yes" ? "ok" : "problem", reason: null }] : [];
    const { lines } = summarize(draft, known, new Set());
    const first = whatNext(lines);

    const create = () =>
        run(async () => {
            const file = fromDraft(draft);
            await store.saveFile({ ...file, title: file.title || t("file.landIn", { place: file.village ?? "" }) });
            if (seller.name.trim()) {
                await store.savePerson({ id: newId(), land_file_id: file.id, name: seller.name.trim(), relation: "seller", phone: seller.phone.trim() || null, note: seller.is === "unknown" ? null : t("file.says", { who: t(`file.is.${seller.is}`) }) });
            }
            for (const { check_id, status } of known) {
                await store.saveCheck({ land_file_id: file.id, check_id, status, note: null, reason: null, checked_by_name: null, checked_on: today(), rule_version: checkById.get(check_id)?.version ?? 1 });
            }
            await clear();
            router.replace({ pathname: "/file/[id]", params: { id: file.id } });
            const start = isSettled(file) ? first[0] : undefined;
            if (start) router.push({ pathname: "/file/[id]/check/[checkId]", params: { id: file.id, checkId: start.check.id } });
        });

    const answers = (["yes", "no", "unsure"] as const).map((value) => ({ value, label: t(`answer.${value}`) }));
    const lead = leads[name];
    return (
        <Screen
            key={name}
            back={at === 0}
            onBack={at > 0 ? () => move(-1) : undefined}
            step={{ at: at + 1, total: steps.length, back }}
            title={t(titles[name])}
            lead={name === "ready" ? t("file.readyBody", { count: lines.length, place: shortPlace(fromDraft(draft)) }) : lead && t(lead)}
            error={Boolean(error)}
            footer={name === "ready" ? <Button label={t(isSettled(draft) ? "file.startFirst" : "file.create")} busy={busy} onPress={() => void create()} /> : <Button label={t("common.next")} onPress={next} />}
        >
            <StepIn back={back}>
                <View className="gap-5">
                    <KeptNote show={restored} onStartAgain={startAgain} />
                    {name === "what" ? <InterestPart draft={{ ...draft, tenure: "unsure" }} change={change} /> : null}
                    {name === "tenure" ? <TenurePart draft={draft} change={change} /> : null}
                    {name === "where" ? (
                        <>
                            <PlacePart draft={draft} change={change} error={areaError} areaField={areaField} />
                            <Group>
                                <Disclosure icon="file-text" title={t("file.haveTitle")}>
                                    <Body muted>{t("file.numbersHelp")}</Body>
                                    <NumbersPart draft={draft} change={change} />
                                </Disclosure>
                            </Group>
                        </>
                    ) : null}
                    {name === "seller" ? (
                        <>
                            <TextField label={t("file.sellerName")} placeholder={t("example.sellerName")} optional maxLength={80} value={seller.name} onChangeText={(text) => setSeller({ name: text })} />
                            <TextField label={t("file.sellerPhone")} placeholder={t("example.phone")} optional maxLength={30} keyboardType="phone-pad" value={seller.phone} onChangeText={(text) => setSeller({ phone: text })} />
                            <Section title={t("people.relation")}>
                                <Chips label={t("people.relation")} value={seller.is} onChange={(is) => setSeller({ is })} options={SELLERS.map((value) => ({ value, label: t(`file.is.${value}`) }))} />
                            </Section>
                            <Hint icon="user-round">{t("file.meetOwner")}</Hint>
                        </>
                    ) : null}
                    {name === "buyer" ? (
                        <>
                            {asksCitizen ? (
                                <View className="gap-3">
                                    <Heading>{t("file.citizen")}</Heading>
                                    <Chips look="fill" label={t("file.citizen")} value={citizen} onChange={(value) => setForm((now) => ({ ...now, citizen: value }))} options={answers} />
                                    <Hint>{t("file.citizenHelp")}</Hint>
                                </View>
                            ) : null}
                            <View className="gap-3">
                                <Heading>{t("file.paid")}</Heading>
                                <Chips look="fill" label={t("file.paid")} value={paid} onChange={(value) => setForm((now) => ({ ...now, paid: value }))} options={answers} />
                            </View>
                            {paid === "yes" ? (
                                <Notice title={t("file.paidTitle")} onPress={() => router.push("/money")}>
                                    {t("file.paidBody")}
                                </Notice>
                            ) : null}
                        </>
                    ) : null}
                    {name === "ready" ? (
                        <>
                            <Section title={t("file.startWith")}>
                                <Group>
                                    {first.slice(0, 3).map(({ check: { id } }) => (
                                        <Row key={id} icon={checkIcons[id] ?? "list"} label={checkName(id)} />
                                    ))}
                                </Group>
                            </Section>
                            {isSettled(draft) ? null : <Hint icon="search">{t("file.unsureBody")}</Hint>}
                            <Hint>{t("file.dontPay")}</Hint>
                        </>
                    ) : null}
                </View>
            </StepIn>
        </Screen>
    );
}
