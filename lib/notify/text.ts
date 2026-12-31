import { FunctionsHttpError } from "@supabase/supabase-js";

import { t } from "@/i18n";
import { supabase } from "@/lib/supabase";

import type { TextPage } from "./message";

/** Makes a new link and sends it by text message. The number is used once and never kept. */
export async function textLink(page: TextPage, id: string, phone: string): Promise<void> {
    const { error } = await supabase.functions.invoke("send-text", { body: { page, id, phone } });
    if (!error) return;
    // A reason that the database wrote for people. Anything else gets the general words.
    const answer = error instanceof FunctionsHttpError ? ((await (error.context as Response).json().catch(() => null)) as { say?: string } | null) : null;
    throw new Error(answer?.say ?? t("text.failed"));
}
