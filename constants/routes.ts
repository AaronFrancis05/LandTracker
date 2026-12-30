/** Every page needs an account, except the ones here. __tests__/routes.test.ts checks that no page is forgotten. */
export const accountPages = [
    "(tabs)", "filters", "consent", "sample", "learn/[id]", "growth/index", "growth/[id]",
    "file/new", "file/[id]/index", "file/[id]/aerial", "file/[id]/check/[checkId]", "file/[id]/edit", "file/[id]/history", "file/[id]/people", "file/[id]/report", "file/[id]/sell",
    "listing/[id]/index", "listing/[id]/report", "enquiry/[id]", "review/index", "review/[id]",
    "profile/index", "profile/edit", "profile/password", "profile/id",
] as const;

/** Only for a person without an account. */
export const signedOutPages = ["welcome", "sign-in"] as const;

/** For everyone: a report that someone shared, and the two pages that the app stores ask for. */
export const openPages = ["r", "privacy", "delete-account", "+not-found"] as const;
