import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Linking, View } from "react-native";

import { DateField, TimeField } from "@/components/DateField";
import { FileRow } from "@/components/helpers/FileRow";
import { openInMaps } from "@/components/LandForm";
import { AreaMap } from "@/components/map/AreaMap";
import { inNumbers } from "@/components/market/SellSteps";
import { SurveyPlan } from "@/components/market/SurveyPlan";
import { NotFound } from "@/components/NotFound";
import { Loading } from "@/components/Skeleton";
import { Body, Button, Choices, ErrorNote, ErrorState, Facts, Group, Hint, Notice, Pair, Row, Screen, Section, Small, TextField, Title, Toggle } from "@/components/ui";
import { t } from "@/i18n";
import { callNumber } from "@/lib/call";
import { confirm } from "@/lib/confirm";
import { atTime, formatDate, formatDayTime, formatNumber, formatTime, formatUgx, parseAmount, today } from "@/lib/format";
import { answerJob, declineJob, finishJob, getJob, sendJobFile, sendPlan } from "@/lib/helpers/api";
import { INCLUDES, type Includes, type Job, type Outcome } from "@/lib/helpers/types";
import { checkName } from "@/lib/landFile";
import { signedUrl } from "@/lib/market/api";
import type { ProofSource } from "@/lib/proof";
import { useAction } from "@/lib/useAction";
import { useDraft } from "@/lib/useDraft";
import { useLoad } from "@/lib/useLoad";

type Page = "job" | "price" | "send";
interface PartProps {
    job: Job;
    onBack(): void;
    onDone(): Promise<void>;
}

/** One job, from the question to the plan or the answer. */
export default function JobScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { data: job, failed, reload, retry } = useLoad(useCallback(() => getJob(id), [id]));
    const [page, setPage] = useState<Page>("job");
    if (job === null) return <NotFound />;
    if (!job) return <Screen back title={t("job.title")}>{failed ? <ErrorState offline onRetry={retry} /> : <Loading shape="page" />}</Screen>;
    const parts = {
        job,
        onBack: () => setPage("job"),
        onDone: async () => {
            await reload();
            setPage("job");
        },
    };
    if (page === "price") return <Price {...parts} />;
    if (page === "send") return job.kind === "surveyor" ? <Plan {...parts} /> : <Finish {...parts} />;
    return <Look job={job} reload={reload} onPage={setPage} />;
}

/** About a kilometre around it. The exact place comes only when the owner chose them. */
const AROUND = 0.012;

function Look({ job, reload, onPage }: { job: Job; reload(): Promise<void>; onPage(page: Page): void }) {
    const { busy, error, run } = useAction();
    const { approx_latitude: lat, approx_longitude: lng, latitude, longitude, phone, papers } = job;
    const live = job.status === "chosen" && job.request_status === "booked";
    const done = job.status === "chosen" && job.request_status === "done";
    const mayAnswer = job.request_status === "open" && (job.status === "asked" || job.status === "offered");
    const no = async () => {
        if (await confirm(t("job.notForMeConfirm"), t("job.notForMe"))) {
            void run(async () => {
                await declineJob(job.id);
                router.back();
            });
        }
    };
    const map = !live && lat !== null && lng !== null ? <AreaMap label={job.area_name ?? ""} height={190} areas={[{ id: "area", label: job.area_name ?? "", bounds: [lat - AROUND, lng - AROUND, lat + AROUND, lng + AROUND], color: "primary", fill: 0.16, line: 2, round: true }]} /> : null;
    const size = job.size_m2 ? `${t("ask.size", { size: formatNumber(job.size_m2) })}.` : `${t("ask.noSize")}.`;
    return (
        <Screen
            back
            title={t(`work.${job.work}`)}
            onRefresh={reload}
            error={error}
            footer={
                mayAnswer ? (
                    <Pair>
                        <Button kind="plain" label={t("job.notForMe")} disabled={busy} onPress={() => void no()} />
                        <Button label={t(job.status === "offered" ? "job.change" : "job.give")} onPress={() => onPage("price")} />
                    </Pair>
                ) : live ? (
                    <Button label={t(job.kind === "surveyor" ? "job.sendPlan" : "job.finish")} onPress={() => onPage("send")} />
                ) : undefined
            }
        >
            {map ? <View className="overflow-hidden rounded-photo">{map}</View> : null}
            <Title size="2xl" lead={[size, job.km === null ? "" : t("job.fromYou", { km: formatNumber(Math.round(job.km)) })].filter(Boolean).join(" ")}>
                {job.area_name ?? t("file.noLocation")}
            </Title>
            {job.status === "offered" && job.request_status === "open" ? <Notice title={t("job.answered", { price: formatUgx(job.price_ugx ?? 0) })} /> : null}
            {job.request_status === "cancelled" || job.status === "lost" || job.status === "declined" ? <Notice title={t(job.request_status === "cancelled" ? "job.stopped" : job.status === "lost" ? "job.lost" : "job.declined")} /> : null}
            <Facts
                items={[
                    { label: t("job.askedBy"), value: job.asker_name ?? t(job.from_abroad ? "job.abroad" : job.side === "owner" ? "job.owner" : "job.buyer") },
                    { label: t("job.needs"), value: t(`work.${job.work}`) },
                    { label: t("job.when"), value: job.visit_at && (live || done) ? formatDayTime(job.visit_at) : t(`wanted.${job.wanted}`) },
                    ...(live || done ? [{ label: t("req.agreed"), value: formatUgx(job.price_ugx ?? 0) }] : [{ label: t("job.others"), value: String(job.others) }]),
                ]}
            />
            {mayAnswer ? <Hint icon="lock">{t("job.hidden")}</Hint> : null}
            {live ? (
                <>
                    <Group>
                        {latitude != null && longitude != null ? <Row icon="navigation" label={t("job.directions")} onPress={() => void openInMaps(latitude, longitude)} /> : null}
                        {phone ? <Row acts icon="phone" label={t("job.call", { name: job.asker_name ?? phone })} onPress={() => void callNumber(phone)} /> : null}
                    </Group>
                    {job.guests && job.guests.length > 0 ? (
                        <Section title={t("req.who")}>
                            <Group>
                                {job.guests.map((guest, index) => (
                                    <Row key={index} icon={guest.kind === "lc1" ? "landmark" : "users"} label={guest.name} detail={t(`guest.${guest.state}`)} />
                                ))}
                            </Group>
                        </Section>
                    ) : null}
                    {job.kind === "advocate" ? (
                        <Section title={t("job.papers")} help={t("job.papersHelp")}>
                            {papers && papers.length > 0 ? (
                                <Group>
                                    {papers.map((paper) => (
                                        <Row key={paper.id} icon="file-text" label={paper.check_id ? checkName(paper.check_id) : t("check.proof")} disabled={busy} onPress={() => void run(async () => Linking.openURL(await signedUrl("land-documents", paper.path)))} />
                                    ))}
                                </Group>
                            ) : (
                                <Small>{t("job.noPapers")}</Small>
                            )}
                        </Section>
                    ) : null}
                    <Hint icon="hand-coins">{t("client.never")}</Hint>
                </>
            ) : null}
            {done && job.plan ? <SurveyPlan survey={job.plan} /> : null}
            {done && job.outcome ? (
                <>
                    <Body strong>{t(job.outcome === "problem" ? "job.problem" : "job.noProblem")}</Body>
                    {job.outcome_note ? <Body>{job.outcome_note}</Body> : null}
                </>
            ) : null}
        </Screen>
    );
}

function Price({ job, onBack, onDone }: PartProps) {
    const [price, setPrice] = useState(job.price_ugx ? String(job.price_ugx) : "");
    const [gets, setGets] = useState<Includes[]>(job.includes);
    const [day, setDay] = useState<string | null>(job.visit_at ? today(new Date(job.visit_at)) : null);
    const [time, setTime] = useState(job.visit_at ? formatTime(job.visit_at) : "09:00");
    const [wrong, setWrong] = useState<{ price?: string; gets?: string; day?: string; time?: string }>({});
    const { busy, error, run } = useAction();
    const amount = parseAmount(price);
    const send = () => {
        const at = day ? atTime(day, time) : null;
        const problems = {
            ...(!amount && { price: t("job.priceNeeded") }),
            ...(gets.length === 0 && { gets: t("job.getsNeeded") }),
            ...(!day && { day: t("visit.dayNeeded") }),
            ...(at && at <= new Date() && { time: t("visit.past") }),
        };
        setWrong(problems);
        if (Object.keys(problems).length > 0 || !amount || !at) return;
        void run(async () => {
            await answerJob(job.id, amount, gets, at);
            await onDone();
        });
    };
    return (
        <Screen back onBack={onBack} title={t("job.price")} error={error} footer={<Button label={t("job.sendPrice")} busy={busy} onPress={send} />}>
            <TextField large before="UGX" label={t("job.priceLabel")} placeholder="900,000" value={inNumbers(price)} onChangeText={(text) => (setPrice(text), setWrong({}))} error={wrong.price} keyboardType="number-pad" />
            <Section title={t("job.gets")}>
                <Group>
                    {INCLUDES[job.kind].map((one) => (
                        <Toggle
                            key={one}
                            label={t(`gets.${one}`)}
                            value={gets.includes(one)}
                            onChange={(on) => {
                                setGets((now) => (on ? [...now, one] : now.filter((item) => item !== one)));
                                setWrong({});
                            }}
                        />
                    ))}
                </Group>
                {wrong.gets ? <ErrorNote>{wrong.gets}</ErrorNote> : null}
            </Section>
            <Section title={t(job.kind === "surveyor" ? "job.come" : "job.start")}>
                <DateField future label={t("job.day")} value={day} onChange={(next) => (setDay(next), setWrong({}))} error={wrong.day} />
                <TimeField label={t("job.time")} value={time} onChange={(next) => (setTime(next), setWrong({}))} error={wrong.time} />
            </Section>
            <Hint icon="hand-coins">{t("job.keep")}</Hint>
        </Screen>
    );
}

interface PlanForm {
    size: string;
    corners: string;
    sides: string;
    there: string;
    total: string;
    plan: string | null;
    photos: string[];
}
const numbersIn = (text: string) => text.split(/[,;\s]+/).filter(Boolean).map(Number);

function Plan({ job, onBack, onDone }: PartProps) {
    const { value: form, change, clear } = useDraft<PlanForm>(`plan:${job.id}`, () => ({ size: "", corners: "4", sides: "", there: "", total: "", plan: null, photos: [] }));
    const [declared, setDeclared] = useState(false);
    const [wrong, setWrong] = useState<Partial<Record<"size" | "corners" | "sides" | "plan" | "photos" | "neighbours" | "declared", string>>>({});
    const { busy, error, run } = useAction();
    const set = (part: Partial<PlanForm>) => {
        change((now) => ({ ...now, ...part }));
        setWrong({});
    };
    const size = Number(form.size.replace(/[,\s]/g, ""));
    const corners = Number(form.corners);
    const rightCorners = Number.isInteger(corners) && corners >= 3 && corners <= 60;
    const add = (then: (path: string) => Partial<PlanForm>) => (source: ProofSource) =>
        void run(async () => {
            const path = await sendJobFile(job.request_id, source);
            if (path) set(then(path));
        });
    const send = async () => {
        const sides = numbersIn(form.sides);
        const there = Number(form.there || 0);
        const total = Number(form.total || 0);
        const problems = {
            ...(!(size > 0) && { size: t("file.sizeWrong") }),
            ...(!rightCorners && { corners: t("job.cornersWrong") }),
            ...(sides.length > 0 && (sides.length !== corners || sides.some((side) => !(side > 0))) && { sides: t("job.sidesWrong") }),
            ...(!form.plan && { plan: t("job.planNeeded") }),
            ...(form.photos.length < corners && { photos: t("job.photosNeeded") }),
            ...((!Number.isInteger(there) || !Number.isInteger(total) || there < 0 || there > total) && { neighbours: t("job.neighboursWrong") }),
            ...(!declared && { declared: t("job.declareNeeded") }),
        };
        setWrong(problems);
        const { plan } = form;
        if (Object.keys(problems).length > 0 || !plan || !(await confirm(t("job.final"), t("job.sendOwner")))) return;
        void run(async () => {
            await sendPlan(job.id, { size, corners, sides, planPath: plan, cornerPaths: form.photos, neighboursThere: there, neighboursTotal: total, declared });
            await clear();
            await onDone();
        });
    };
    const problem = wrong.plan ?? wrong.photos ?? wrong.neighbours ?? wrong.declared;
    return (
        <Screen back onBack={onBack} title={t("job.sendPlan")} error={error ?? problem} footer={<Button label={t("job.sendOwner")} busy={busy} onPress={() => void send()} />}>
            <Pair>
                <TextField after="m²" label={t("job.size")} placeholder="405" value={form.size} onChangeText={(next) => set({ size: next })} error={wrong.size} keyboardType="decimal-pad" />
                <TextField label={t("job.corners")} placeholder="4" value={form.corners} onChangeText={(next) => set({ corners: next })} error={wrong.corners} keyboardType="number-pad" maxLength={2} />
            </Pair>
            <TextField optional label={t("job.sides")} placeholder="20, 21, 19.5, 20" help={t("job.sidesHelp")} value={form.sides} onChangeText={(next) => set({ sides: next })} error={wrong.sides} keyboardType="numbers-and-punctuation" />
            <Group>
                <FileRow pdf label={t("job.planFile")} done={form.plan ? t("pro.added") : null} disabled={busy} onAdd={add((path) => ({ plan: path }))} />
                <FileRow label={t("job.cornerPhotos")} detail={rightCorners ? t("job.count", { done: form.photos.length, total: corners }) : undefined} done={rightCorners && form.photos.length >= corners ? t("pro.added") : null} disabled={busy} onAdd={add((path) => ({ photos: [...form.photos, path] }))} />
            </Group>
            <Pair>
                <TextField label={t("job.signed")} placeholder="3" value={form.there} onChangeText={(next) => set({ there: next })} keyboardType="number-pad" maxLength={2} />
                <TextField label={t("job.neighbours")} placeholder="3" value={form.total} onChangeText={(next) => set({ total: next })} keyboardType="number-pad" maxLength={2} />
            </Pair>
            <Group>
                <Toggle label={t("job.declare")} value={declared} onChange={(on) => (setDeclared(on), setWrong({}))} />
            </Group>
        </Screen>
    );
}

function Finish({ job, onBack, onDone }: PartProps) {
    const [outcome, setOutcome] = useState<Outcome | null>(null);
    const { value: note, change, clear } = useDraft(`finish:${job.id}`, () => "");
    const [wrong, setWrong] = useState<string | null>(null);
    const { busy, error, run } = useAction();
    const send = async () => {
        if (!outcome) return;
        if (outcome === "problem" && !note.trim()) return setWrong(t("job.noteNeeded"));
        if (!(await confirm(t("job.final"), t("job.sendAnswer")))) return;
        void run(async () => {
            await finishJob(job.id, outcome, note);
            await clear();
            await onDone();
        });
    };
    return (
        <Screen back large onBack={onBack} title={t("job.finish")} lead={[job.area_name, job.visit_at && formatDate(job.visit_at)].filter(Boolean).join(", ")} error={error} footer={<Button label={t("job.sendAnswer")} busy={busy} disabled={!outcome} onPress={() => void send()} />}>
            <Choices<Outcome> value={outcome} onChange={setOutcome} options={[{ value: "no_problem_seen", label: t("job.noProblem") }, { value: "problem", label: t("job.problem") }]} />
            <TextField multiline optional={outcome !== "problem"} label={t("job.note")} placeholder={t("example.report")} help={t("job.noteHelp")} value={note} onChangeText={(text) => (change(() => text), setWrong(null))} error={wrong} maxLength={2000} />
        </Screen>
    );
}
