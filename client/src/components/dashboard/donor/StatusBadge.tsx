export type RequestStatus = "inprogress" | "pending" | "done" | "canceled";

const STATUS_STYLES: Record<RequestStatus, string> = {
    inprogress: "bg-tertiary-container text-on-tertiary-container",
    pending: "bg-warning-container text-on-warning-container",
    done: "bg-success-container text-on-success-container",
    canceled: "bg-error-container text-on-error-container",
};

const STATUS_LABELS: Record<RequestStatus, string> = {
    inprogress: "In Progress",
    pending: "Pending",
    done: "Done",
    canceled: "Canceled",
};

const STATUS_DOTS: Record<RequestStatus, string> = {
    inprogress: "bg-tertiary",
    pending: "bg-warning",
    done: "bg-success",
    canceled: "bg-error",
};

export function StatusBadge({ status, dot = false }: { status: RequestStatus; dot?: boolean }) {
    return (
        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-0.5 rounded-full font-label text-label-sm ${STATUS_STYLES[status]}`}>
            {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOTS[status]}`} aria-hidden="true" />}
            {STATUS_LABELS[status]}
        </span>
    );
}
