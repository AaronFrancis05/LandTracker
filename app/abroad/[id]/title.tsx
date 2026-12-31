import { router, useLocalSearchParams } from "expo-router";

import { LandPhoto } from "@/components/LandPhoto";
import { NoLandFile } from "@/components/NotFound";
import { Button, Hint, Point, Screen, Section } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate, today } from "@/lib/format";
import { useStore } from "@/lib/session/AppProvider";

/** The end of the road. It says who marked it, because the app cannot know what the register says. */
export default function TitleYours() {
    const { id, on } = useLocalSearchParams<{ id: string; on?: string }>();
    const file = useStore().file(id);
    if (!file) return <NoLandFile />;
    return (
        <Screen
            back
            photo={<LandPhoto fileId={id} height={230} />}
            title={t("yours.title")}
            lead={t("yours.lead", { title: file.title, date: formatDate(on ?? today()) })}
            footer={
                <>
                    <Button label={t("yours.plan")} onPress={() => router.push({ pathname: "/abroad/[id]/ask", params: { id } })} />
                    <Button kind="secondary" label={t("yours.open")} onPress={() => router.push({ pathname: "/file/[id]", params: { id } })} />
                </>
            }
        >
            <Section title={t("yours.keep")}>
                <Point icon="calendar" title={t("yours.visit")}>{t("yours.visitHelp")}</Point>
                <Point icon="search" title={t("yours.search")}>{t("yours.searchHelp")}</Point>
                <Point icon="trees" title={t("yours.fence")}>{t("yours.fenceHelp")}</Point>
            </Section>
            <Hint icon="lock">{t("yours.real")}</Hint>
        </Screen>
    );
}
