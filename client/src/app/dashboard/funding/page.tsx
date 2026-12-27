import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Funding } from "@/components/funding/Funding";

export const metadata = {
    title: "Funding & Contributions — dropbuddy",
};

export default function FundingPage() {
    return (
        <DashboardShell current="Funding">
            <Funding />
        </DashboardShell>
    );
}
