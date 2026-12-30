// Shared display formatting for payment amounts (backend stores integer poisha)
// and timestamps.

export function formatBDT(poisha: number): string {
    return `${(poisha / 100).toFixed(2)} BDT`;
}

export function formatDateTime(iso: string): string {
    const date = new Date(iso);
    return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    }) + " • " + date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
    });
}
