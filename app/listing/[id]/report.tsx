import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { Body, Button, Choices, FormError, Notice, Screen, TextField } from "@/components/ui";
import { t } from "@/i18n";
import { reportListing } from "@/lib/market/api";
import { REPORT_REASONS, type ReportReason } from "@/lib/market/types";
import { useAction } from "@/lib/useAction";

export default function ReportLand() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const [reason, setReason] = useState<ReportReason | null>(null);
    const [detail, setDetail] = useState("");
    const [sent, setSent] = useState(false);
    const [missing, setMissing] = useState(false);
    const { busy, error, run } = useAction();
    const send = () => {
        if (!reason) return setMissing(true);
        void run(async () => {
            await reportListing(id, reason, detail);
            setSent(true);
        });
    };
    if (sent) {
        return (
            <Screen title={t("reportLand.title")} footer={<Button label={t("common.close")} onPress={() => router.dismissTo("/find")} />}>
                <Notice icon="check-circle">{t("reportLand.thanks")}</Notice>
            </Screen>
        );
    }
    return (
        <Screen
            back
            title={t("reportLand.title")}
            error={error}
            footer={
                <>
                    {missing ? <FormError sign>{t("reportLand.choose")}</FormError> : null}
                    <Button label={t("reportLand.send")} busy={busy} onPress={send} />
                </>
            }
        >
            <Body>{t("reportLand.body")}</Body>
            <Choices value={reason} onChange={(next) => {
                setReason(next);
                setMissing(false);
            }} options={REPORT_REASONS.map((value) => ({ value, label: t(`reportLand.${value}`) }))} />
            <TextField label={t("reportLand.detail")} placeholder={t("example.report")} optional multiline maxLength={1000} value={detail} onChangeText={setDetail} />
        </Screen>
    );
}
