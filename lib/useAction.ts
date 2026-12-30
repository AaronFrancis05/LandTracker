import { useCallback, useRef, useState } from "react";

import { t } from "@/i18n";

import { TemporaryError } from "./store/sync";

/** No answer from the internet is said in plain words, never as "TypeError: Network request failed". */
export function wordsFor(caught: unknown): string {
    const message = caught instanceof Error ? caught.message : String(caught);
    return caught instanceof TemporaryError || /network request failed|failed to fetch|network error/i.test(message) ? t("common.offline") : message;
}

/** Runs one thing at a time and keeps its error, so buttons can show both. A second tap while it runs does nothing. */
export function useAction() {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const running = useRef(false);
    const run = useCallback(async (work: () => Promise<unknown>) => {
        if (running.current) return;
        running.current = true;
        setBusy(true);
        setError(null);
        try {
            await work();
        } catch (caught) {
            setError(wordsFor(caught));
        } finally {
            running.current = false;
            setBusy(false);
        }
    }, []);
    return { busy, error, setError, run };
}
