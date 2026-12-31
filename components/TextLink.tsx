import { useState } from "react";

import { Button, Hint, Section, TextField } from "@/components/ui";
import { t } from "@/i18n";
import type { TextPage } from "@/lib/notify/message";
import { ugandaMobile } from "@/lib/notify/message";
import { textLink } from "@/lib/notify/text";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";

/** Ttaka sends the link itself. Hidden until text messages are switched on (version 2). */
export function TextLink({ page, id, onSent }: { page: TextPage; id: string; onSent(): Promise<unknown> }) {
    const { features } = useApp();
    const [phone, setPhone] = useState("");
    const [wrong, setWrong] = useState<string | null>(null);
    const [sent, setSent] = useState(false);
    const { busy, error, run } = useAction();
    if (!features.texts_enabled) return null;
    const send = () => {
        const number = ugandaMobile(phone);
        if (!number) return setWrong(t("text.wrong"));
        void run(async () => {
            await textLink(page, id, number);
            setSent(true);
            setPhone("");
            await onSent();
        });
    };
    return (
        <Section title={t("text.title")}>
            <TextField
                label={t("text.phone")}
                placeholder={t("example.phone")}
                value={phone}
                onChangeText={(next) => {
                    setPhone(next);
                    setWrong(null);
                    setSent(false);
                }}
                error={wrong ?? error}
                keyboardType="phone-pad"
                autoComplete="off"
                maxLength={20}
            />
            {sent ? <Hint icon="check">{t("text.sent")}</Hint> : null}
            <Button kind="secondary" icon="message" label={t("text.send")} busy={busy} onPress={send} />
        </Section>
    );
}
