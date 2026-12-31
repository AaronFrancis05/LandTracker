import { useLocalSearchParams } from "expo-router";
import type { ComponentType } from "react";

import { useAbroad } from "@/components/helpers/useAbroad";
import { NoLandFile } from "@/components/NotFound";
import { Loading } from "@/components/Skeleton";
import { ErrorState, Screen } from "@/components/ui";
import { t } from "@/i18n";

type Abroad = ReturnType<typeof useAbroad>;
export interface AbroadProps {
    file: NonNullable<Abroad["file"]>;
    data: NonNullable<Abroad["data"]>;
    money: NonNullable<Abroad["money"]>;
    /** What is shown was read earlier. */
    old: boolean;
    reload(): Promise<void>;
}

/** Loading, no internet and land that is not there, for every page about one piece of land. */
export function abroadPage(Page: ComponentType<AbroadProps>) {
    return function AbroadScreen() {
        const { id } = useLocalSearchParams<{ id: string }>();
        const { file, data, money, failed, reload, retry } = useAbroad(id);
        if (!file) return <NoLandFile />;
        if (data && money) return <Page file={file} data={data} money={money} old={failed} reload={reload} />;
        return (
            <Screen back title={t("abroad.title")}>
                {failed ? <ErrorState offline onRetry={retry} /> : <Loading shape="page" />}
            </Screen>
        );
    };
}
