import { useState } from "react";

import { Sheet, sheetGone } from "@/components/Sheet";
import { Group, Row } from "@/components/ui";
import { t } from "@/i18n";
import type { ProofSource } from "@/lib/proof";

interface Props {
    label: string;
    detail?: string;
    /** What is there already. Without it, it is still to do. */
    done: string | null;
    disabled: boolean;
    /** A paper may also be a PDF. A photo of a place may not. */
    pdf?: boolean;
    onAdd(source: ProofSource): void;
}

/** Something to photograph or to choose from the phone. */
export function FileRow({ label, detail, done, disabled, pdf = false, onAdd }: Props) {
    const [open, setOpen] = useState(false);
    const from = (source: ProofSource) => () => {
        setOpen(false);
        void sheetGone().then(() => onAdd(source));
    };
    return (
        <>
            <Row label={label} detail={detail} status={{ sign: done ? "done" : "todo", text: done ?? t("pro.toDo") }} disabled={disabled} onPress={() => setOpen(true)} />
            {open ? (
                <Sheet title={label} lead={detail} onClose={() => setOpen(false)}>
                    <Group>
                        <Row acts icon="camera" label={t("pro.take")} onPress={from("camera")} />
                        <Row acts icon="image" label={t("pro.choosePhoto")} onPress={from("library")} />
                        {pdf ? <Row acts icon="file" label={t("pro.chooseFile")} onPress={from("pdf")} /> : null}
                    </Group>
                </Sheet>
            ) : null}
        </>
    );
}
