import { router } from "expo-router";

import { EmptyState, ErrorState, Group, Loading, Row, Screen, Small } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/lib/format";
import { myEnquiries } from "@/lib/market/api";
import { useLoad } from "@/lib/useLoad";

export default function Messages() {
    const { data: enquiries, failed, reload } = useLoad(myEnquiries, 30_000);
    return (
        <Screen tab title={t("messages.title")}>
            {failed ? <ErrorState message={t("common.offline")} onRetry={() => void reload()} /> : null}
            {!enquiries && !failed ? <Loading /> : null}
            {enquiries?.length === 0 ? <EmptyState icon="chat-circle" title={t("messages.emptyTitle")} body={t("messages.emptyBody")} /> : null}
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

const shorten = (text: string) => (text.length > 56 ? `${text.slice(0, 56)}...` : text);
