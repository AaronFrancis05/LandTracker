import { NotFound } from "@/components/NotFound";

/** Without this file people see the framework's own page. */
export default function NotFoundPage() {
    return <NotFound back={false} />;
}
