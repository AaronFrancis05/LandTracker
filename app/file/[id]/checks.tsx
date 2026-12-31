import { router } from "expo-router";
import { useState } from "react";

import { CheckRows, inOrder, whatNext } from "@/components/CheckList";
import { CheckProgress, resultOf } from "@/components/LandResult";
import { NoLandFile } from "@/components/NotFound";
import { DraftLine } from "@/components/Sources";
import { Button, Screen, Segments, Small } from "@/components/ui";
import { isReviewed } from "@/content/types";
import { t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { isVisible } from "@/lib/content";
import { useLandFile } from "@/lib/useLandFile";

const PARTS = {
    todo: ["problem", "warning", "todo"],
    noProof: ["no_proof"],
    proof: ["ok", "not_applicable"],
} as const satisfies Record<string, DisplayStatus[]>;
type Part = keyof typeof PARTS;

/** Every check of a land file: what is still open, what was only said, and what has proof. */
export default function AllChecks() {
    const land = useLandFile();
    const [chosen, setChosen] = useState<Part | null>(null);
    if (!land) return <NoLandFile />;
    const { lines } = land.summary;
    const { id } = land.file;
    const within = (part: Part) => inOrder(lines).filter((line) => (PARTS[part] as readonly DisplayStatus[]).includes(line.status));
    const names = Object.keys(PARTS) as Part[];
    // The first part that has something in it is open.
    const part = chosen ?? names.find((name) => within(name).length > 0) ?? "todo";
    const open = (checkId: string) => router.push({ pathname: "/file/[id]/check/[checkId]", params: { id, checkId } });
    const next = whatNext(lines)[0];
    const shown = within(part);
    const hidden = lines.filter((line) => !isVisible(line.check)).length;
    return (
        <Screen back title={t("result.all")} footer={next ? <Button label={t(next.status === "problem" ? "result.solve" : "result.next")} onPress={() => open(next.check.id)} /> : undefined}>
            <CheckProgress words={resultOf(land.summary)} />
            <Segments value={part} onChange={setChosen} options={names.map((name) => ({ value: name, label: `${t(`result.part.${name}`)} ${within(name).length}` }))} />
            {shown.length > 0 ? <CheckRows lines={shown} onOpen={open} /> : <Small>{t(`result.none.${part}`)}</Small>}
            {hidden > 0 ? <Small>{t("file.hiddenNote", { count: hidden })}</Small> : null}
            {lines.some((line) => !isReviewed(line.check)) ? <DraftLine /> : null}
        </Screen>
    );
}
