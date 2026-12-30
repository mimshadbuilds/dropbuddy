import { Suspense } from "react";
import { RequestDetails } from "@/components/donation/RequestDetails";

export const metadata = {
    title: "Donation Request Details — dropbuddy",
};

export default function DonationRequestDetailsPage() {
    return (
        <Suspense fallback={null}>
            <RequestDetails />
        </Suspense>
    );
}
