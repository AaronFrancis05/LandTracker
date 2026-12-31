import { router } from "expo-router";
import { useState } from "react";

import { NoLandFile } from "@/components/NotFound";
import { ReportBody } from "@/components/ReportBody";
import { Button, Screen } from "@/components/ui";
import { t } from "@/i18n";
import { buildReport } from "@/lib/report/build";
import { useLandFile } from "@/lib/useLandFile";

/** The report as other people would see it, made on the phone. Nothing is shared yet. */
export default function ReportPreview() {
    const land = useLandFile();
    const [now] = useState(() => new Date().toISOString());
    if (!land) return <NoLandFile />;
    const { file, checks, documents, people } = land;
    const view = buildReport({ file: { ...file, latitude: null, longitude: null }, checks, documents, people: people.map(({ name, relation }) => ({ name, relation })) }, now);
    return (
        <Screen back title={t("report.name")} footer={<Button icon="share" label={t("report.title")} onPress={() => router.push({ pathname: "/file/[id]/report", params: { id: file.id } })} />}>
            <ReportBody view={view} />
        </Screen>
    );
}
