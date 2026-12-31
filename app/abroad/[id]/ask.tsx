import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { DateField, TimeField } from "@/components/DateField";
import { abroadPage, type AbroadProps } from "@/components/helpers/AbroadPage";
import { LandRow, PickOne } from "@/components/helpers/parts";
import { Button, EmptyState, ErrorNote, Group, Hint, Screen, Section, TextField, Toggle } from "@/components/ui";
import { t } from "@/i18n";
import { formatDay, formatTime } from "@/lib/format";
import { askVisit } from "@/lib/helpers/api";
import { atKampala, isElsewhere } from "@/lib/helpers/kampala";
import { VISIT_ASKS, type VisitAsk } from "@/lib/helpers/types";
import { needLink, shareWords } from "@/lib/share";
import { useAction } from "@/lib/useAction";

export default abroadPage(AskVisit);

function AskVisit({ file, data, reload }: AbroadProps) {
    const { id } = file;
    const { grant } = useLocalSearchParams<{ grant?: string }>();
    const people = data.grants.filter((one) => one.status === "active" && one.can_visit);
    const [who, setWho] = useState(grant ?? people[0]?.id ?? "");
    const [day, setDay] = useState<string | null>(null);
    const [time, setTime] = useState("10:00");
    // Everything is asked until somebody takes it away.
    const [asks, setAsks] = useState<VisitAsk[]>([...VISIT_ASKS]);
    const [extra, setExtra] = useState("");
    const [wrong, setWrong] = useState<{ day?: string; time?: string; asks?: string }>({});
    const { busy, error, run } = useAction();
    const helper = people.find((one) => one.id === who);
    if (!helper) {
        return (
            <Screen back title={t("visitAsk.title")} footer={<Button label={t("home.addHelper")} onPress={() => router.replace({ pathname: "/abroad/[id]/team", params: { id } })} />}>
                <EmptyState icon="users" title={t("visitAsk.nobody")} body={t("visitAsk.nobodyBody")} />
            </Screen>
        );
    }
    const name = helper.kind === "person" ? (helper.name.split(/\s+/)[0] ?? helper.name) : helper.name;
    const at = day ? atKampala(day, time) : null;
    const send = () => {
        const problems = {
            ...(!day && { day: t("visit.dayNeeded") }),
            ...(at && at <= new Date() && { time: t("visit.past") }),
            ...(asks.length === 0 && { asks: t("visitAsk.whatNeeded") }),
        };
        setWrong(problems);
        if (!at || Object.keys(problems).length > 0) return;
        void run(async () => {
            // Somebody without an account needs a link. If it could not open, nothing is asked.
            if (helper.kind === "person") needLink("visit", "x");
            const { id: visit, token } = await askVisit(helper.id, at, VISIT_ASKS.filter((one) => asks.includes(one)), extra);
            if (token) await shareWords(t("visitAsk.message", { name, link: needLink("visit", token) }));
            await reload();
            router.replace({ pathname: "/abroad/[id]/visit", params: { id, visit } });
        });
    };
    const clear = () => setWrong({});
    return (
        <Screen back title={t("visitAsk.title")} error={error} footer={<Button icon="send" label={t("visitAsk.send", { name })} busy={busy} onPress={send} />}>
            <LandRow file={file} />
            {people.length > 1 ? <PickOne icon="user" label={t("visitAsk.who")} value={who} onChange={setWho} options={people.map((one) => ({ value: one.id, label: one.name, help: one.relation ?? undefined }))} /> : null}
            <DateField future label={t("job.day")} value={day} onChange={(next) => (setDay(next), clear())} error={wrong.day} />
            <TimeField label={t("job.time")} value={time} onChange={(next) => (setTime(next), clear())} error={wrong.time} />
            <Hint icon="clock">{[t("visitAsk.whenHelp"), at && isElsewhere(at) && t("visitAsk.whenHere", { time: `${formatDay(at.toISOString())}, ${formatTime(at.toISOString())}` })].filter(Boolean).join(" ")}</Hint>
            <Section title={t("visitAsk.what", { name })}>
                <Group>
                    {VISIT_ASKS.map((one) => (
                        <Toggle
                            key={one}
                            label={t(`visitAsk.${one}`)}
                            value={asks.includes(one)}
                            onChange={(on) => {
                                setAsks((now) => (on ? [...now, one] : now.filter((item) => item !== one)));
                                clear();
                            }}
                        />
                    ))}
                </Group>
                {wrong.asks ? <ErrorNote>{wrong.asks}</ErrorNote> : null}
            </Section>
            <TextField multiline optional label={t("visitAsk.extra")} placeholder={t("visitAsk.extraExample")} value={extra} onChangeText={setExtra} maxLength={300} />
        </Screen>
    );
}
