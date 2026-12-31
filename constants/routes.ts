/** Every page needs an account, except the ones here. __tests__/routes.test.ts checks that no page is forgotten. */
export const accountPages = [
    "(tabs)", "filters", "alerts", "consent", "start", "money", "saved", "sell", "learn/[id]", "growth/index", "growth/[id]",
    "file/new", "file/[id]/index", "file/[id]/aerial", "file/[id]/check/[checkId]", "file/[id]/edit", "file/[id]/checks", "file/[id]/next", "file/[id]/history", "file/[id]/people", "file/[id]/person", "file/[id]/preview", "file/[id]/report", "file/[id]/sell", "listing/[id]/shown",
    "listing/[id]/index", "listing/[id]/report", "enquiry/[id]", "review/index", "review/[id]",
    "helpers/index", "helpers/[kind]", "helper/[id]", "helper/ask", "helper/allow", "grant/[id]", "request/[id]", "request/rate",
    "work/index", "work/join", "work/[id]", "work/grant/[id]", "review/pro/[id]",
    "abroad/index", "abroad/rules", "abroad/sign", "abroad/[id]/index", "abroad/[id]/team", "abroad/[id]/person", "abroad/[id]/ask", "abroad/[id]/visit",
    "abroad/[id]/two", "abroad/[id]/live", "abroad/[id]/money", "abroad/[id]/after", "abroad/[id]/title",
    // These three open from a link that somebody sent.
    "visit", "agree", "r",
    "profile/index", "profile/edit", "profile/password", "profile/id",
] as const;

/** Only for a person without an account. */
export const signedOutPages = ["welcome", "sign-in"] as const;

/** For everyone: a made-up land file, and the two pages that the app stores ask for. */
export const openPages = ["sample", "privacy", "delete-account", "+not-found"] as const;
