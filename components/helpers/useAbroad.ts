import { useCallback, useMemo } from "react";

import { myHelpers, myRequests, myVisits } from "@/lib/helpers/api";
import { beforeMoney, moneyResult } from "@/lib/helpers/rules";
import { isSent } from "@/lib/helpers/types";
import { proofIds, summarize } from "@/lib/landFile";
import { useStore } from "@/lib/session/AppProvider";
import { useLoad } from "@/lib/useLoad";

/** One piece of land that somebody buys from far away: who helps, what they found, and what is still missing before any money. */
export function useAbroad(id: string) {
    const store = useStore();
    const file = store.file(id);
    const { data, failed, reload, retry } = useLoad(
        useCallback(async () => {
            const [grants, requests, visits] = await Promise.all([myHelpers(id), myRequests(id), myVisits(id)]);
            return { grants: grants.filter((one) => one.side === "buyer"), requests, visits };
        }, [id]),
    );
    const money = useMemo(() => {
        if (!file || !data) return null;
        const checks = new Map(summarize(file, store.checks(id), proofIds(store.documents(id))).lines.map(({ check, status }) => [check.id, status]));
        const steps = beforeMoney({ visits: data.visits.filter(isSent), requests: data.requests, checks });
        return { steps, ...moneyResult(steps) };
    }, [file, data, store, id]);
    return { file, data, money, failed, reload, retry };
}
