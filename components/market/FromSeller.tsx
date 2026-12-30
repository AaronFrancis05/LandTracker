import { useCallback } from "react";
import { Linking } from "react-native";

import { Body, Button, Card, ErrorNote, Heading, Small, StatusLabel } from "@/components/ui";
import { t } from "@/i18n";
import { displayStatus } from "@/lib/checks";
import { sellerProof, signedUrl } from "@/lib/market/api";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

/** What the seller showed, inside the buyer's own file. It never changes the buyer's answer. */
export function FromSeller({ landFileId, checkId }: { landFileId: string; checkId: string }) {
    const { data } = useLoad(useCallback(() => sellerProof(landFileId), [landFileId]));
    const { busy, error, run } = useAction();
    // Empty when this file did not come from a listing.
    if (!data?.length) return null;
    const shown = data.find((item) => item.check_id === checkId && item.status !== "todo");
    return (
        <Card>
            <Heading>{t("sellerProof.title")}</Heading>
            {shown ? (
                <>
                    <Body>{t("sellerProof.body")}</Body>
                    <StatusLabel status={displayStatus({ checkId, status: shown.status, reason: " - " }, shown.has_proof)} />
                    {shown.has_proof && shown.documents.length === 0 ? <Small>{t("sellerProof.visit")}</Small> : null}
                    {shown.documents.map((document) => (
                        <Button
                            key={document.path}
                            kind="secondary"
                            icon="arrow-square-out"
                            busy={busy}
                            label={t("sellerProof.open")}
                            onPress={() => void run(async () => Linking.openURL(await signedUrl("land-documents", document.path)))}
                        />
                    ))}
                    {error ? <ErrorNote inCard>{t("common.offline")}</ErrorNote> : null}
                </>
            ) : (
                <Body muted>{t("sellerProof.none")}</Body>
            )}
        </Card>
    );
}
