import { View } from "react-native";

import { CheckGroups } from "@/components/CheckMark";
import { DraftLine } from "@/components/Sources";
import { Heading, Small } from "@/components/ui";
import { isReviewed } from "@/content/types";
import { t } from "@/i18n";
import { isVisible } from "@/lib/content";
import { formatDate } from "@/lib/format";
import type { CheckLine } from "@/lib/landFile";
import type { CheckResult } from "@/lib/store/types";

/** Problems first, then the checks that must be done before anyone pays. */
export const whatNext = (lines: CheckLine[]) => [...lines.filter((line) => line.status === "problem"), ...lines.filter((line) => line.status === "todo" && line.check.critical)];

/** Every check of a land file, with who checked it and when. */
export function CheckList({ lines, saved = [], onOpen }: { lines: CheckLine[]; saved?: CheckResult[]; onOpen?(checkId: string): void }) {
    const hidden = lines.filter((line) => !isVisible(line.check)).length;
    const draft = lines.some((line) => isVisible(line.check) && !isReviewed(line.check));
    // The ones that must be done before paying come first in their group.
    const ordered = [...lines].sort((a, b) => Number(b.check.critical) - Number(a.check.critical));
    const checks = ordered.map(({ check, status }) => {
        const row = saved.find((one) => one.check_id === check.id);
        const facts = status === "todo" || !row ? [] : [row.checked_by_name, row.checked_on && formatDate(row.checked_on)];
        return { id: check.id, status, detail: facts.filter(Boolean).join(", ") || undefined };
    });
    return (
        <View className="gap-4">
            <Heading>{t("result.all")}</Heading>
            <CheckGroups checks={checks} onOpen={onOpen} />
            {hidden > 0 ? <Small>{t("file.hiddenNote", { count: hidden })}</Small> : null}
            {draft ? <DraftLine /> : null}
        </View>
    );
}
