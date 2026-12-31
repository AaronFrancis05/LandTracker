import type { TaskKey } from "@/lib/helpers/api";
import { call } from "@/lib/market/api";
import { supabase } from "@/lib/supabase";

import type { CallSide, CallWords, IceServer } from "./types";

const keyOf = (key: TaskKey) => ({ p_token: "token" in key ? key.token : null, p_task_id: "taskId" in key ? key.taskId : null });

/** Says "I am here" and gives back what the other side left. Null: the call is not allowed, or not any more. */
export const callStep = (key: TaskKey, mine: CallWords) =>
    call<{ side: CallSide; other: CallWords | null } | null>("call_step", { p_session: mine.session, p_to: mine.to, p_sdp: mine.sdp, ...keyOf(key) });
export const leaveCall = (key: TaskKey) => call("call_step", keyOf(key));

/** Finds the way from one phone to the other. Free for everyone, and it never sees the call. */
const FIND_WAY: IceServer = { urls: "stun:stun.cloudflare.com:3478" };

/** On many mobile networks two phones cannot reach each other directly, and a relay passes the locked call on. Without one it is still tried directly. */
export async function iceServers(key: TaskKey): Promise<IceServer[]> {
    try {
        const { data } = await supabase.functions.invoke<{ iceServers: IceServer[] }>("call-relay", { body: keyOf(key), timeout: 6000 });
        return data?.iceServers?.length ? data.iceServers : [FIND_WAY];
    } catch {
        return [FIND_WAY];
    }
}
