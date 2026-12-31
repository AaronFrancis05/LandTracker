import { router } from "expo-router";
import { useState } from "react";

import { findGuides, GuideCard, GuideHero, visibleGuides } from "@/components/GuideList";
import { PhotoCard } from "@/components/PhotoCard";
import { EmptyState, IconButton, LinkCard, Screen, Section, Small, TextField } from "@/components/ui";
import { t } from "@/i18n";
import { useApp } from "@/lib/session/AppProvider";

export default function Learn() {
    const { features } = useApp();
    const [searching, setSearching] = useState(false);
    const [text, setText] = useState("");
    const all = visibleGuides();
    const found = text.trim() ? findGuides(text) : null;
    const [first, ...others] = all;
    return (
        <Screen
            tab
            title={t("learn.title")}
            lead={searching ? undefined : t("learn.lead")}
            action={
                all.length > 0 ? (
                    <IconButton
                        icon={searching ? "x" : "search"}
                        size={28}
                        label={t(searching ? "common.close" : "learn.search")}
                        onPress={() => {
                            setText("");
                            setSearching(!searching);
                        }}
                    />
                ) : undefined
            }
        >
            {searching ? <TextField autoFocus icon="search" label={t("learn.search")} placeholder={t("example.guide")} value={text} onChangeText={setText} returnKeyType="search" /> : null}
            {all.length === 0 ? <EmptyState icon="book-open" title={t("learn.none")} /> : null}
            {found ? (
                found.length > 0 ? (
                    found.map((guide) => <GuideCard key={guide.id} guide={guide} />)
                ) : (
                    <Small>{t("learn.notFound")}</Small>
                )
            ) : (
                <>
                    {first ? <GuideHero guide={first} /> : null}
                    {others.length > 0 ? (
                        <Section title={t("learn.essential")}>
                            {others.map((guide) => (
                                <GuideCard key={guide.id} guide={guide} />
                            ))}
                        </Section>
                    ) : null}
                    <Section title={t("learn.more")}>
                        <PhotoCard photo="banana" label={t("sample.title")} detail={t("learn.exampleHelp")} onPress={() => router.push("/sample")} />
                        <LinkCard icon="siren" label={t("money.title")} detail={t("money.row")} onPress={() => router.push("/money")} />
                        {features.growth_enabled ? <LinkCard icon="trending-up" label={t("growth.title")} detail={t("growth.row")} onPress={() => router.push("/growth")} /> : null}
                    </Section>
                </>
            )}
        </Screen>
    );
}
