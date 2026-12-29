import { codeIn, emailFrom, failureText } from "@/lib/session/signInRules";

it("cleans an email address and refuses half of one", () => {
    expect(emailFrom("  Sarah@Example.COM ")).toBe("sarah@example.com");
    for (const half of ["", "sarah", "sarah@", "sarah@example", "sarah nakabuye@example.com"]) expect(emailFrom(half)).toBeNull();
});

it.each([
    [{ name: "AuthRetryableFetchError", status: 0 }, "common.offline"],
    [{ status: 429, code: "over_email_send_rate_limit" }, "signIn.tooMany"],
    [{ status: 400, code: "invalid_credentials" }, "signIn.wrongPassword"],
    [{ status: 403, code: "otp_expired" }, "signIn.wrongCode"],
    [{ status: 422, code: "weak_password" }, "signIn.weakPassword"],
    [{ status: 422, code: "user_already_exists" }, "signIn.exists"],
    [{ status: 500, code: "unexpected_failure" }, "signIn.failed"],
    [{ status: 400 }, "signIn.failed"],
] as const)("says in plain words what %j means", (failure, text) => {
    expect(failureText(failure)).toBe(text);
});

it("finds the code that Google sends back", () => {
    expect(codeIn("ttaka://sign-in?code=ab-12")).toBe("ab-12");
    expect(codeIn("ttaka://sign-in?state=x&code=ab-12#")).toBe("ab-12");
    expect(codeIn("ttaka://sign-in?error=access_denied&error_code=1")).toBeNull();
});
