import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { Body, Button, Choices, ErrorState, Notice, Screen, TextField } from "@/components/ui";
import { t } from "@/i18n";
import { reportListing } from "@/lib/market/api";
import { REPORT_REASONS, type ReportReason } from "@/lib/market/types";
import { useAction } from "@/lib/useAction";

export default function ReportLand() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const [reason, setReason] = useState<ReportReason | null>(null);
    const [detail, setDetail] = useState("");
    const [sent, setSent] = useState(false);
    const { busy, error, setError, run } = useAction();
    const send = () => {
        if (!reason) return setError(t("reportLand.choose"));
        void run(async () => {
            await reportListing(id, reason, detail);
            setSent(true);
        });
    };
    if (sent) {
        return (
            <Screen title={t("reportLand.title")} footer={<Button label={t("common.close")} onPress={() => router.dismissTo("/find")} />}>
                <Notice icon="check-circle-fill">{t("reportLand.thanks")}</Notice>
            </Screen>
        );
    }
    return (
        <Screen back title={t("reportLand.title")} footer={<Button label={t("reportLand.send")} busy={busy} onPress={send} />}>
            <Body>{t("reportLand.body")}</Body>
            <Choices value={reason} onChange={(next) => setReason(next)} options={REPORT_REASONS.map((value) => ({ value, label: t(`reportLand.${value}`) }))} />
            <TextField label={t("reportLand.detail")} optional multiline maxLength={1000} value={detail} onChangeText={setDetail} />
            {error ? <ErrorState message={error} /> : null}
        </Screen>
    );
}
