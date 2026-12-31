import { Notice, Progress, StatusLine, type Sign } from "@/components/ui";
import { t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { checkName, type FileSummary, type ResultLook } from "@/lib/landFile";

const isDone = (status: DisplayStatus) => status !== "todo" && status !== "problem";

/** What the result of a land file says, in a few words. Only a problem is red, and nothing is green, so it never looks like a promise. */
export interface ResultWords {
    look: ResultLook;
    title: string;
    body: string;
    done: number;
    total: number;
}

const says = {
    stop: { sign: "stop", tone: "stop", title: "result.shortStop" },
    not_ready: { sign: "attention", tone: "attention", title: "result.shortNotReady" },
    careful: { sign: "attention", tone: "attention", title: "result.shortCareful" },
    complete: { sign: "done", tone: "done", title: "result.answered" },
} as const satisfies Record<ResultLook, { sign: Sign; tone: "stop" | "attention" | "done"; title: string }>;

const some = (count: number, one: "result.leftOne" | "result.warningOne", more: "result.left" | "result.warnings") => t(count === 1 ? one : more, { count });

/** `lines`: every check with how it stands. `names`: what each check is called. */
export function wordsOf(look: ResultLook, lines: { name: string; status: DisplayStatus }[]): ResultWords {
    const count = (status: DisplayStatus) => lines.filter((line) => line.status === status).length;
    const left = count("todo");
    const warnings = count("warning");
    const proof = count("ok");
    const body = {
        stop: () => `${lines.filter((line) => line.status === "problem").map((line) => line.name).join(", ")}.`,
        not_ready: () => (left === 0 ? t("result.findType") : `${warnings ? t("result.and", { first: some(left, "result.leftOne", "result.left"), second: some(warnings, "result.warningOne", "result.warnings") }) : some(left, "result.leftOne", "result.left")}.`),
        careful: () => t("result.carefulBody"),
        complete: () => t("result.onlyProof", { count: proof }),
    }[look]();
    return { look, title: t(says[look].title), body, done: lines.filter((line) => isDone(line.status)).length, total: lines.length };
}

export const resultOf = ({ result, lines }: FileSummary) =>
    wordsOf(result.kind === "complete" && result.warnings.length > 0 ? "careful" : result.kind, lines.map(({ check, status }) => ({ name: checkName(check.id), status })));

export const ResultNotice = ({ words: { look, title, body }, onPress }: { words: ResultWords; onPress?(): void }) => (
    <Notice tone={says[look].tone} title={title} onPress={onPress}>
        {body}
    </Notice>
);

/** The result on one line, in a list. */
export const ResultLine = ({ words: { look, title } }: { words: ResultWords }) => <StatusLine sign={says[look].sign}>{title}</StatusLine>;
export const resultSign = (look: ResultLook): Sign => says[look].sign;

/** "12 of 16 checks", with a line. */
export const CheckProgress = ({ words: { done, total } }: { words: ResultWords }) => <Progress label={t("result.checks", { done, total })} part={done / Math.max(1, total)} />;
