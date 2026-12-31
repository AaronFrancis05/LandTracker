import { pageForLink } from "@/lib/report/link";
import { keepLink } from "@/lib/session/waitingLink";

/** Another app opened Ttaka with an address. A link that somebody sent waits until the person is signed in. */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
    const page = pageForLink(path);
    if (!page) return path;
    keepLink(page);
    return initial ? "/" : null;
}
