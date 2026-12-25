import { asksForDeposit } from "@/lib/market/deposit";

it.each([
    "Pay a deposit today, someone else wants it",
    "Just send me 500,000 shs to hold the plot",
    "There is a small booking fee",
    "You can send money on MTN mobile money",
    "Bring the cash first then we see the title",
    "Down payment is 30%",
    "Weereza ssente",
])("warns about: %s", (message) => expect(asksForDeposit(message)).toBe(true));

it.each([
    "Can I visit on Saturday morning?",
    "The price is 50,000,000 UGX",
    "The search letter is from last week",
    "Is the landlord's consent signed?",
    "My wife will be there first",
])("says nothing about: %s", (message) => expect(asksForDeposit(message)).toBe(false));
