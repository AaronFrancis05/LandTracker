import { router } from "expo-router";
import { useCallback, useState } from "react";

import { Initials } from "@/components/Avatar";
import { grantStatus } from "@/components/helpers/parts";
import { Loading } from "@/components/Skeleton";
import { Button, EmptyState, ErrorState, Group, IconButton, Notice, Row, Screen, Segments, Small, Title } from "@/components/ui";
import { t } from "@/i18n";
import { formatNumber, formatUgx, today } from "@/lib/format";
import { myClients, myJobs, myPro } from "@/lib/helpers/api";
import { certificateNote } from "@/lib/helpers/rules";
import type { JobRow, MyPro } from "@/lib/helpers/types";
import { useLoad } from "@/lib/useLoad";

type Part = "new" | "booked" | "done";
/** What somebody else decided or stopped is kept under "Done", so it does not stand in the way. */
const partOf = (job: JobRow): Part => (job.status === "chosen" ? (job.request_status === "done" ? "done" : "booked") : job.request_status === "open" && (job.status === "asked" || job.status === "offered") ? "new" : "done");

function jobStatus(job: JobRow) {
    if (job.request_status === "cancelled") return { sign: "todo" as const, text: t("job.stopped") };
    if (job.status === "declined") return { sign: "todo" as const, text: t("job.declined") };
    if (job.status === "lost") return { sign: "todo" as const, text: t("job.lost") };
    if (job.status === "offered") return { sign: "attention" as const, text: t("job.answered", { price: formatUgx(job.price_ugx ?? 0) }) };
    if (job.status === "chosen") return { sign: "done" as const, text: job.price_ugx ? formatUgx(job.price_ugx) : t("req.booked") };
    return { text: t(job.from_abroad ? "job.abroad" : job.side === "owner" ? "job.owner" : "job.buyer") };
}

export default function Work() {
    const { data, failed, reload, retry } = useLoad(
        useCallback(async () => {
            const pro = await myPro();
            if (!pro) return { pro, jobs: [], clients: [] };
            const company = pro.kind === "company";
            const [jobs, clients] = await Promise.all([company ? [] : myJobs(), company ? myClients() : []]);
            return { pro, jobs, clients };
        }, []),
    );
    const [part, setPart] = useState<Part>("new");
    if (!data) return <Screen back title={t("job.title")}>{failed ? <ErrorState offline onRetry={retry} /> : <Loading shape="iconRows" />}</Screen>;
    const { pro, jobs, clients } = data;
    if (!pro) {
        return (
            <Screen back title={t("job.title")} footer={<Button label={t("common.next")} onPress={() => router.push("/work/join")} />}>
                <EmptyState icon="handshake" title={t("help.join")} body={t("pro.joinLead")} />
            </Screen>
        );
    }
    const open = pro.status === "approved";
    const of = (one: Part) => jobs.filter((job) => partOf(job) === one);
    const shown = of(part);
    return (
        <Screen
            back
            title={t(pro.kind === "company" ? "client.title" : "job.title")}
            onRefresh={reload}
            action={<IconButton icon="pencil" label={t("pro.edit")} onPress={() => router.push("/work/join")} />}
            footer={pro.status === "draft" || pro.status === "rejected" ? <Button label={t("pro.finish")} onPress={() => router.push({ pathname: "/work/join", params: { part: "papers" } })} /> : undefined}
        >
            {failed ? <ErrorState offline old onRetry={retry} /> : null}
            <Title size="2xl" lead={pro.area_name}>{pro.name}</Title>
            <Standing pro={pro} />
            {pro.kind === "company" ? (
                clients.length > 0 ? (
                    <Group>
                        {clients.map((client) => (
                            <Row key={client.id} leading={<Initials name={client.title} size={46} />} label={client.title} detail={client.area_name ?? undefined} status={client.status === "asked" ? { sign: "attention", text: t("job.owner") } : grantStatus(client)} onPress={() => router.push({ pathname: "/work/grant/[id]", params: { id: client.id } })} />
                        ))}
                    </Group>
                ) : open ? <EmptyState icon="handshake" title={t("client.none")} body={t("client.noneBody")} /> : null
            ) : open || jobs.length > 0 ? (
                <>
                    <Segments<Part> value={part} onChange={setPart} options={(["new", "booked", "done"] as const).map((value) => ({ value, label: t(`job.${value}`, { count: of(value).length }) }))} />
                    {shown.length > 0 ? (
                        <Group>
                            {shown.map((job) => (
                                <Row
                                    key={job.id}
                                    label={t(`work.${job.work}`)}
                                    detail={[job.area_name, job.size_m2 && t("ask.size", { size: formatNumber(job.size_m2) })].filter(Boolean).join(", ")}
                                    status={jobStatus(job)}
                                    end={job.km === null ? undefined : <Small>{t("job.km", { km: formatNumber(Math.round(job.km)) })}</Small>}
                                    onPress={() => router.push({ pathname: "/work/[id]", params: { id: job.id } })}
                                />
                            ))}
                        </Group>
                    ) : (
                        <EmptyState icon="calendar" title={t(part === "new" ? "job.noneNew" : "job.none")} body={t("job.noneBody")} />
                    )}
                </>
            ) : null}
            <Group>
                <Row icon="file-text" label={t("pro.editPapers")} onPress={() => router.push({ pathname: "/work/join", params: { part: "papers" } })} />
                {open ? <Row icon="eye" label={t("pro.see")} onPress={() => router.push({ pathname: "/helper/[id]", params: { id: pro.id } })} /> : null}
            </Group>
        </Screen>
    );
}

/** What they must know first: not looked at yet, sent back, or a certificate that ends. */
function Standing({ pro }: { pro: MyPro }) {
    const papers = () => router.push({ pathname: "/work/join", params: { part: "papers" } });
    if (pro.status === "pending") return <Notice title={t("pro.pending")}>{t("pro.pendingBody")}</Notice>;
    if (pro.status === "rejected") return <Notice title={t("pro.rejected")}>{pro.status_reason ?? undefined}</Notice>;
    if (pro.status === "stopped") return <Notice tone="stop" title={t("pro.stopped")}>{pro.status_reason ?? undefined}</Notice>;
    if (pro.status === "draft") return <Notice title={t("pro.draft")}>{t("pro.draftBody")}</Notice>;
    const note = certificateNote(pro, today());
    if (note.is === "soon") return (
            <Group>
                <Row icon="calendar" label={t("pro.certificateSoonTitle", { year: note.year })} detail={t("pro.certificateSoon")} onPress={papers} />
            </Group>
        );
    if (note.is === "missing") return <Notice title={t("pro.certificateMissing", { year: note.year })} onPress={papers} />;
    if (!pro.shows) return <Notice title={t("pro.waitingSeen")} />;
    return null;
}
