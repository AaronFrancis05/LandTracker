import { useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";

import { LinkState } from "@/components/LinkState";
import { Button, EmptyState, Facts, Hint, Screen } from "@/components/ui";
import { t } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { formatNumber } from "@/lib/format";
import { answerAgree, openAgree, takeAgree, type AgreeQuestion } from "@/lib/market/selling";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

/** For somebody who must agree to a sale. The link gives the question to their account, and after that they find it on the first page. */
export default function Agree() {
    const { link, id } = useLocalSearchParams<{ link?: string; id?: string }>();
    const read = useCallback(async () => {
        const mine = link ? await takeAgree(link) : id ? { id } : null;
        if (!mine) return null;
        if ("refused" in mine) return mine.refused;
        const question = await openAgree(mine.id);
        return question && { ...question, id: mine.id };
    }, [link, id]);
    const { data, failed, reload, retry } = useLoad(read);
    if (!data || typeof data === "string") return <LinkState state={data ?? (failed ? "offline" : data === null ? "gone" : "loading")} onRetry={retry} />;
    return <Question key={data.answer ?? "open"} question={data} reload={reload} />;
}

function Question({ question, reload }: { question: AgreeQuestion & { id: string }; reload(): Promise<void> }) {
    const [again, setAgain] = useState(false);
    const { busy, error, run } = useAction();
    const answer = (value: "yes" | "no") => async () => {
        if (value === "yes" && !(await confirm(t("agree.yesConfirm"), t("agree.yes")))) return;
        void run(async () => {
            await answerAgree(question.id, value);
            setAgain(false);
            await reload();
        });
    };
    if (question.answer && !again) {
        const yes = question.answer === "yes";
        return (
            <Screen back middle lines="page" footer={<Button kind="secondary" label={t("agree.change")} onPress={() => setAgain(true)} />}>
                <EmptyState icon={yes ? "circle-check" : "ban"} title={t(yes ? "agree.thanksYes" : "agree.thanksNo")} body={t(yes ? "agree.thanksYesBody" : "agree.thanksNoBody")} />
                <Hint>{t("agree.later")}</Hint>
            </Screen>
        );
    }
    return (
        <Screen
            back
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
