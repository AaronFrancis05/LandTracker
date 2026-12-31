import { useState } from "react";
import { View } from "react-native";

import { Avatar } from "@/components/Avatar";
import { Press } from "@/components/motion";
import { Sheet, sheetGone } from "@/components/Sheet";
import { Group, Icon, Row } from "@/components/ui";
import { t } from "@/i18n";
import { changeMyPhoto, myPhoto, removeMyPhoto } from "@/lib/account";
import { useApp, useStore } from "@/lib/session/AppProvider";

/** The large picture on the profile page. A tap changes it, and it is saved at once. */
export function PhotoChooser({ name, busy, run }: { name: string | null; busy: boolean; run(work: () => Promise<unknown>): Promise<void> }) {
    const { store } = useApp();
    const has = Boolean(myPhoto(useStore()));
    const [open, setOpen] = useState(false);
    const then = (work: () => Promise<unknown>) => () => {
        setOpen(false);
        void run(async () => {
            await sheetGone();
            await work();
        });
    };
    const label = t(has ? "profile.photoChange" : "profile.photoAdd");
    return (
        <>
            <Press accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy }} disabled={busy} onPress={() => setOpen(true)}>
                <Avatar name={name} size={124} />
                <View className="absolute -bottom-1 -right-1 h-[50px] w-[50px] items-center justify-center rounded-full border-[3px] border-background bg-primary">
                    <Icon name="camera" color="onPrimary" size={22} />
                </View>
            </Press>
            {open ? (
                <Sheet title={t("profile.photo")} lead={t("profile.photoHelp")} onClose={() => setOpen(false)}>
                    <Group>
                        <Row acts icon="camera" label={t("profile.photoTake")} onPress={then(() => changeMyPhoto(store, "camera"))} />
                        <Row acts icon="image" label={t("profile.photoChoose")} onPress={then(() => changeMyPhoto(store, "library"))} />
                        {has ? <Row danger icon="trash" label={t("profile.photoRemove")} onPress={then(() => removeMyPhoto(store))} /> : null}
                    </Group>
                </Sheet>
            ) : null}
        </>
    );
}
