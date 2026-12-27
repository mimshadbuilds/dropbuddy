import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { DonorOverview } from "@/components/dashboard/DonorOverview";

export const metadata = {
    title: "Overview — dropbuddy",
};

export default function DashboardPage() {
    return (
        <DashboardShell current="Overview">
            <DonorOverview />
        </DashboardShell>
    );
}
