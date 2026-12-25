import { router } from "expo-router";

import { Button, EmptyState, ErrorState, Group, Icon, Loading, Row, Screen, Small } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/lib/format";
import { myEnquiries } from "@/lib/market/api";
import { useApp } from "@/lib/session/AppProvider";
import { useLoad } from "@/lib/useLoad";

export default function Messages() {
    const { user } = useApp();
    return user ? (
        <Conversations />
    ) : (
        <Screen title={t("messages.title")} footer={<Button label={t("land.signIn")} onPress={() => router.push("/sign-in")} />}>
            <EmptyState title={t("messages.signIn")}>
                <Icon name="chat-circle" size={48} color="mutedForeground" />
            </EmptyState>
        </Screen>
    );
}

function Conversations() {
    const { data: enquiries, failed, reload } = useLoad(myEnquiries, 30_000);
    return (
        <Screen title={t("messages.title")}>
            {failed ? <ErrorState message={t("common.offline")} onRetry={() => void reload()} /> : null}
            {!enquiries && !failed ? <Loading /> : null}
            {enquiries?.length === 0 ? <EmptyState title={t("messages.emptyTitle")} body={t("messages.emptyBody")}><Icon name="chat-circle" size={48} color="mutedForeground" /></EmptyState> : null}
            {enquiries?.length ? (
                <Group>
                    {enquiries.map((enquiry) => (
                        <Row
                            key={enquiry.id}
                            icon={enquiry.i_am === "buyer" ? "chat-circle-text" : "house-line"}
                            label={enquiry.area_name}
                            detail={enquiry.last_message ? shorten(enquiry.last_message) : t("messages.start")}
                            onPress={() => router.push({ pathname: "/enquiry/[id]", params: { id: enquiry.id } })}
                        >
                            <Small>{`${t(enquiry.i_am === "buyer" ? "messages.buying" : "messages.selling")}, ${formatDate(enquiry.last_at)}`}</Small>
                        </Row>
                    ))}
                </Group>
            ) : null}
        </Screen>
    );
}

const shorten = (text: string) => (text.length > 90 ? `${text.slice(0, 90)}...` : text);
