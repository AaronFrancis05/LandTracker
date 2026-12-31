import { Group, Row } from "@/components/ui";
import { t } from "@/i18n";
import { rememberIdSent } from "@/lib/account";
import { sendSellerId } from "@/lib/market/photos";
import type { ProofSource } from "@/lib/proof";
import { useApp } from "@/lib/session/AppProvider";

/** Only for sellers. The photo goes straight to storage that only a reviewer can open. */
export function SendId({ disabled, act }: { disabled: boolean; act(work: () => Promise<unknown>): void }) {
    const { user, store } = useApp();
    if (!user) return null;
    const send = (source: ProofSource) => () =>
        act(async () => {
            if (await sendSellerId(user.id, source)) await rememberIdSent(store, user.id);
        });
    return (
        <Group>
            <Row acts icon="camera" label={t("sell.idSend")} disabled={disabled} onPress={send("camera")} />
            <Row acts icon="image" label={t("sell.idChoose")} disabled={disabled} onPress={send("library")} />
        </Group>
    );
}
