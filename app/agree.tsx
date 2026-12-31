import Head from "expo-router/head";
import { useCallback, useState, type ReactNode } from "react";

import { Loading } from "@/components/Skeleton";
import { Button, EmptyState, ErrorState, Facts, Hint, Screen } from "@/components/ui";
import { t } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { formatNumber } from "@/lib/format";
import { answerAgree, openAgree, type AgreeQuestion } from "@/lib/market/selling";
import { openToken } from "@/lib/report/link";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

/** For somebody who must agree to a sale. Opens from their own link, without an account. */
export default function Agree() {
    const [token] = useState(openToken);
    const { data: question, failed, reload, retry } = useLoad(useCallback(async () => (token ? openAgree(token) : null), [token]));
    const head = (
        <Head>
            <title>{t("agree.title")}</title>
            <meta name="robots" content="noindex" />
            <meta name="referrer" content="no-referrer" />
        </Head>
    );
    if (question) return <Question key={question.answer ?? "open"} head={head} question={question} token={token} reload={reload} />;
    return (
        <Screen middle={question === null || failed} lines={question === null ? "page" : undefined}>
            {head}
            {failed ? <ErrorState offline onRetry={retry} /> : question === null ? <EmptyState icon="unlink" title={t("link.gone")} body={t("link.goneBody")} /> : <Loading shape="page" />}
        </Screen>
    );
}

function Question({ question, token, head, reload }: { question: AgreeQuestion; token: string; head: ReactNode; reload(): Promise<void> }) {
    const [again, setAgain] = useState(false);
    const { busy, error, run } = useAction();
    const answer = (value: "yes" | "no") => async () => {
        if (value === "yes" && !(await confirm(t("agree.yesConfirm"), t("agree.yes")))) return;
        void run(async () => {
            await answerAgree(token, value);
            setAgain(false);
            await reload();
        });
    };
    if (question.answer && !again) {
        const yes = question.answer === "yes";
        return (
            <Screen middle lines="page" footer={<Button kind="secondary" label={t("agree.change")} onPress={() => setAgain(true)} />}>
                {head}
                <EmptyState icon={yes ? "circle-check" : "ban"} title={t(yes ? "agree.thanksYes" : "agree.thanksNo")} body={t(yes ? "agree.thanksYesBody" : "agree.thanksNoBody")} />
                <Hint>{t("agree.later")}</Hint>
            </Screen>
        );
    }
    return (
        <Screen
            large
            title={t("agree.title")}
            lead={question.seller_name ? t("agree.lead", { seller: question.seller_name }) : t("agree.leadNoName")}
            error={error}
            footer={
                <>
                    <Button label={t("agree.yes")} busy={busy} onPress={() => void answer("yes")()} />
                    <Button kind="secondary" label={t("agree.no")} disabled={busy} onPress={() => void answer("no")()} />
                </>
            }
        >
            {head}
            <Facts
                items={[
                    { label: t("agree.for"), value: question.name },
                    { label: t("agree.where"), value: question.area_name },
                    { label: t("listing.sizeLabel"), value: t("listing.size", { size: formatNumber(question.size_m2) }) },
                ]}
            />
            <Hint icon="user">{t("agree.own")}</Hint>
        </Screen>
    );
}
