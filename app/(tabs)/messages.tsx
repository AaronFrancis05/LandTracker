import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { PhotoOfListing } from "@/components/market/ListingPhoto";
import { Press } from "@/components/motion";
import { Loading } from "@/components/Skeleton";
import { Button, EmptyState, ErrorState, Hint, IconButton, Screen, Segments, Small, StatusLine, TextField } from "@/components/ui";
import { t } from "@/i18n";
import { formatShortTime } from "@/lib/format";
import { myEnquiries } from "@/lib/market/api";
import { asksForDeposit } from "@/lib/market/deposit";
import { isRead } from "@/lib/market/read";
import type { EnquiryRow } from "@/lib/market/types";
import { useStore } from "@/lib/session/AppProvider";
import { useLoad } from "@/lib/useLoad";

export default function Messages() {
    const { data: enquiries, failed, reload, retry } = useLoad(myEnquiries, 30_000);
    const [part, setPart] = useState<"all" | "buyer" | "seller">("all");
    const [searching, setSearching] = useState(false);
    const [text, setText] = useState("");
    const empty = enquiries?.length === 0;
    const wanted = text.trim().toLowerCase();
    const shown = (enquiries ?? []).filter((enquiry) => (part === "all" || enquiry.i_am === part) && `${enquiry.area_name} ${enquiry.last_message ?? ""}`.toLowerCase().includes(wanted));
    return (
        <Screen
            tab
            middle={empty}
            title={t("messages.title")}
            onRefresh={reload}
            action={
                enquiries?.length ? (
                    <IconButton
                        icon={searching ? "x" : "search"}
                        size={28}
                        label={t(searching ? "common.close" : "messages.search")}
                        onPress={() => {
                            setText("");
                            setSearching(!searching);
                        }}
                    />
                ) : undefined
            }
            footer={empty ? <Button icon="search" label={t("messages.find")} onPress={() => router.navigate("/find")} /> : undefined}
        >
            {failed ? <ErrorState offline old={Boolean(enquiries)} onRetry={retry} /> : null}
            {!enquiries && !failed ? <Loading shape="photoRows" /> : null}
            {empty ? <EmptyState icon="message" title={t("messages.emptyTitle")} body={t("messages.emptyBody")} /> : null}
            {enquiries?.length ? (
                <>
                    {searching ? <TextField autoFocus icon="search" label={t("messages.search")} placeholder={t("example.message")} value={text} onChangeText={setText} returnKeyType="search" /> : null}
                    <Segments
                        value={part}
                        onChange={setPart}
                        options={[
                            { value: "all", label: t("messages.all") },
                            { value: "buyer", label: t("messages.buying") },
                            { value: "seller", label: t("messages.selling") },
                        ]}
                    />
                    <View className="gap-5.5 pt-1.5">
                        {shown.map((enquiry) => (
                            <Conversation key={enquiry.id} enquiry={enquiry} />
                        ))}
                        {shown.length === 0 ? <Small>{t("messages.noneHere")}</Small> : null}
                    </View>
                    <Hint icon="lock">{t("messages.phoneHidden")}</Hint>
                </>
            ) : null}
        </Screen>
    );
}

function Conversation({ enquiry }: { enquiry: EnquiryRow }) {
    const fresh = !isRead(useStore(), enquiry);
    const { stage } = enquiry;
    const own = enquiry.i_am === "seller";
    const deposit = !own && stage !== "cancelled" && asksForDeposit(enquiry.last_message ?? "");
    return (
        <Press accessibilityRole="button" onPress={() => router.push({ pathname: "/enquiry/[id]", params: { id: enquiry.id } })} className="flex-row items-center gap-3.5 active:opacity-70">
            <View className="overflow-hidden rounded-xl">
                <PhotoOfListing id={enquiry.listing_id} width={82} height={82} />
            </View>
            <View className="flex-1 gap-0.5">
                <View className="flex-row items-baseline justify-between gap-2">
                    <Text numberOfLines={1} className="shrink text-base font-semibold text-foreground">
                        {enquiry.area_name}
                    </Text>
                    <Text className="text-xs font-normal text-muted-foreground">{formatShortTime(enquiry.last_at)}</Text>
                </View>
                <View className="flex-row items-center gap-2">
                    <Text numberOfLines={1} className={fresh ? "flex-1 text-md font-semibold text-foreground" : "flex-1 text-md font-normal text-muted-foreground"}>
                        {enquiry.last_message ?? t("messages.start")}
                    </Text>
                    {fresh ? <View accessible accessibilityLabel={t("messages.new")} className="h-3 w-3 rounded-full bg-primary" /> : null}
                </View>
                {deposit ? <StatusLine sign="attention">{t("messages.askedDeposit")}</StatusLine> : stage && stage !== "talking" ? <StatusLine sign={stage === "cancelled" ? "attention" : "done"}>{`${own ? `${t("messages.yours")}. ` : ""}${t(`stage.${stage}`)}`}</StatusLine> : own ? <Small>{t("messages.yours")}</Small> : null}
            </View>
        </Press>
    );
}
