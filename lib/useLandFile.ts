import { useLocalSearchParams } from "expo-router";

import { proofIds, summarize } from "./landFile";
import { useStore } from "./session/AppProvider";

/** The land file named in the address, or null if this phone does not have it. */
export function useLandFile() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const store = useStore();
    const file = store.file(id);
    if (!file) return null;
    const checks = store.checks(id);
    const documents = store.documents(id);
    return { file, checks, documents, people: store.people(id), summary: summarize(file, checks, proofIds(documents)) };
}
