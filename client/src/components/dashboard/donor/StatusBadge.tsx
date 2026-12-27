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

export function StatusBadge({ status }: { status: RequestStatus }) {
    return (
        <span className={`inline-flex items-center whitespace-nowrap px-2.5 py-0.5 rounded-full font-label text-label-sm ${STATUS_STYLES[status]}`}>
            {STATUS_LABELS[status]}
        </span>
    );
}
