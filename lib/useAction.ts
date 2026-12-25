import { useCallback, useState } from "react";

/** Runs one thing at a time and keeps its error, so buttons can show both. */
export function useAction() {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const run = useCallback(async (work: () => Promise<unknown>) => {
        setBusy(true);
        setError(null);
        try {
            await work();
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : String(caught));
        } finally {
            setBusy(false);
        }
    }, []);
    return { busy, error, setError, run };
}
