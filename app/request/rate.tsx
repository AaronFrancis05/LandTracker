import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Button, Chips, Icon, Screen, Section, TextField } from "@/components/ui";
import { t, type TextKey } from "@/i18n";
import { rateHelper } from "@/lib/helpers/api";
import type { RatingAnswer } from "@/lib/helpers/types";
import { useAction } from "@/lib/useAction";

const ANSWERS = ["yes", "no", "not_sure"] as const;

/** Only for work that was really done. The database checks that. */
export default function Rate() {
    const { request, grant, name = "", kind } = useLocalSearchParams<{ request?: string; grant?: string; name?: string; kind?: string }>();
    const [stars, setStars] = useState(0);
    const [onDay, setOnDay] = useState<RatingAnswer | null>(null);
    const [withNeighbours, setWithNeighbours] = useState<RatingAnswer | null>(null);
    const [askedMore, setAskedMore] = useState<RatingAnswer | null>(null);
    const [words, setWords] = useState("");
    const { busy, error, run } = useAction();
    const send = () =>
        void run(async () => {
            const of = request ? { requestId: request } : grant ? { grantId: grant } : null;
            if (!of) return;
            await rateHelper({ stars, onDay, withNeighbours, askedMore, words }, of);
            router.back();
        });
    const question = (key: TextKey, value: RatingAnswer | null, onChange: (value: RatingAnswer) => void) => (
        <Section title={t(key)}>
            <Chips<RatingAnswer> look="fill" label={t(key)} value={value} onChange={onChange} options={ANSWERS.map((one) => ({ value: one, label: t(`answer.${one}`) }))} />
        </Section>
    );
    return (
        <Screen back large title={t("rate.title")} lead={name} error={error} footer={<Button label={t("rate.send")} busy={busy} disabled={stars === 0} onPress={send} />}>
            <View accessibilityRole="radiogroup" accessibilityLabel={t("rate.title")} className="flex-row justify-between">
                {[1, 2, 3, 4, 5].map((count) => (
                    <Pressable key={count} accessibilityRole="radio" accessibilityState={{ checked: stars === count }} aria-checked={stars === count} accessibilityLabel={t("rate.star", { count })} onPress={() => setStars(count)} className="h-14.5 flex-1 items-center justify-center active:opacity-60">
                        <Icon name="star" color={count <= stars ? "primary" : "control"} size={40} filled={count <= stars} />
                    </Pressable>
                ))}
            </View>
            {question("rate.onDay", onDay, setOnDay)}
            {kind === "surveyor" ? question("rate.neighbours", withNeighbours, setWithNeighbours) : null}
            {question("rate.more", askedMore, setAskedMore)}
            <TextField multiline optional label={t("rate.words")} placeholder={t("rate.wordsExample")} help={t("rate.wordsHelp")} value={words} onChangeText={setWords} maxLength={500} />
        </Screen>
    );
}
