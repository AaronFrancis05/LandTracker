import { router } from "expo-router";
import { useCallback, useState } from "react";
import { useWindowDimensions, View } from "react-native";

import { CornerMarker } from "@/components/market/CornerMarker";
import { NoLandFile, NotFound } from "@/components/NotFound";
import { Body, Button, ErrorState, Icon, Loading, Notice, Screen, Small } from "@/components/ui";
import { t } from "@/i18n";
import { myListing } from "@/lib/market/api";
import { crosses, MIN_CORNERS, toPoints, type Point } from "@/lib/market/outline";
import { aerialPicture, chooseAerial, moveCorners, myAerial, saveAerial, type AerialPicture } from "@/lib/market/photos";
import { useAction } from "@/lib/useAction";
import { useLandFile } from "@/lib/useLandFile";
import { useLoad } from "@/lib/useLoad";

/** The seller adds a photo from above and marks the corners of the land on it. */
export default function AerialScreen() {
    const land = useLandFile();
    const fileId = land?.file.id ?? "";
    const read = useCallback(async () => {
        const listing = await myListing(fileId);
        const saved = listing && (await myAerial(listing.id));
        return { listing, saved, picture: saved && (await aerialPicture(saved)) };
    }, [fileId]);
    const { data, failed, reload } = useLoad(read);
    if (!land) return <NoLandFile />;
    if (!data) {
        return (
            <Screen back title={t("aerial.title")}>
                {failed ? <ErrorState message={t("common.offline")} onRetry={() => void reload()} /> : <Loading />}
            </Screen>
        );
    }
    // Only a draft can be changed, so that buyers see what the reviewer saw.
    if (data.listing?.status !== "draft") return <NotFound />;
    return <Editor listingId={data.listing.id} saved={data.picture} savedCorners={data.saved ? toPoints(data.saved.outline) : []} />;
}

function Editor({ listingId, saved, savedCorners }: { listingId: string; saved: AerialPicture | null; savedCorners: Point[] }) {
    // The first one stays, so that reading again does not look like a new photo.
    const [original] = useState(saved);
    const [picture, setPicture] = useState(original);
    const [corners, setCorners] = useState(savedCorners);
    const { busy, error, run } = useAction();
    const screen = useWindowDimensions();

    const choose = () =>
        void run(async () => {
            const chosen = await chooseAerial();
            if (!chosen) return;
            setPicture(chosen);
            setCorners([]);
        });
    if (!picture) {
        return (
            <Screen back title={t("aerial.title")} footer={<Button icon="image" label={t("aerial.choose")} busy={busy} onPress={choose} />}>
                <Body>{t("aerial.help")}</Body>
                <Notice>{t("aerial.public")}</Notice>
                {error ? <ErrorState message={error} /> : null}
            </Screen>
        );
    }
    const crossed = crosses(corners);
    const save = () =>
        void run(async () => {
            if (picture === original) await moveCorners(listingId, corners);
            else await saveAerial(listingId, picture, corners);
            if (router.canGoBack()) router.back();
            else router.replace("/");
        });
    // The whole photo has to be on the screen at once, or a corner could be missed.
    const room = Math.min(screen.width, 640) - 32;
    const scale = Math.min(room / picture.width, (screen.height * 0.48) / picture.height);
    return (
        <Screen
            back
            title={t("aerial.mark")}
            footer={
                <>
                    <Button kind="secondary" icon="arrow-counter-clockwise" label={t("aerial.undo")} disabled={busy || corners.length === 0} onPress={() => setCorners(corners.slice(0, -1))} />
                    <Button label={t("common.save")} busy={busy} disabled={corners.length < MIN_CORNERS || crossed} onPress={save} />
                </>
            }
        >
            {/* In the same place as the help, so that the photo does not move under the finger. */}
            <View accessibilityLiveRegion="polite" className="min-h-14 flex-row items-center gap-3">
                {crossed ? <Icon name="warning-circle-fill" color="warning" /> : null}
                <View className="flex-1">
                    <Body strong={crossed}>{t(crossed ? "aerial.crossed" : "aerial.markHelp")}</Body>
                </View>
            </View>
            <View className="items-center">
                <CornerMarker uri={picture.uri} width={picture.width * scale} height={picture.height * scale} corners={corners} onChange={setCorners} />
            </View>
            {error ? <ErrorState message={error} /> : null}
            <Button kind="quiet" label={t("aerial.other")} disabled={busy} onPress={choose} />
            <Small>{t("listing.aerialNote")}</Small>
        </Screen>
    );
}
