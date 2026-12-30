import { Suspense } from "react";
import { PaymentResult } from "@/components/payment/PaymentResult";

export const metadata = {
    title: "Payment Processing — dropbuddy",
};

export default function PaymentPendingPage() {
    return (
        <Suspense fallback={null}>
            <PaymentResult expected="pending" />
        </Suspense>
    );
}
