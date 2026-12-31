import { router } from "expo-router";
import { useState } from "react";

import { ChoiceCards, Button, Hint, Screen } from "@/components/ui";
import { t } from "@/i18n";
import { shortPlace } from "@/lib/landFile";
import { useStore } from "@/lib/session/AppProvider";

const NEW = "new";

/** Every listing starts from a land file, so buyers can see what was checked. */
export default function SellStart() {
    const files = useStore().files().filter((file) => !file.archived_at);
    const [chosen, setChosen] = useState(files[0]?.id ?? NEW);
    const next = () => (chosen === NEW ? router.replace("/file/new") : router.replace({ pathname: "/file/[id]/sell", params: { id: chosen } }));
    return (
        <Screen back large title={t("sell.which")} lead={t("sell.whichHelp")} footer={<Button label={t("common.next")} onPress={next} />}>
            <ChoiceCards
                label={t("sell.which")}
                value={chosen}
                onChange={setChosen}
                options={[...files.map((file) => ({ value: file.id, label: file.title, help: shortPlace(file) || undefined, icon: "map" as const })), { value: NEW, label: t("sell.newLand"), help: t("sell.newLandHelp"), icon: "plus" as const }]}
            />
            <Hint>{t("sell.notProof")}</Hint>
        </Screen>
    );
}
