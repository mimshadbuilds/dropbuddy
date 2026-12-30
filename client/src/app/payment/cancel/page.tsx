import { Suspense } from "react";
import { PaymentResult } from "@/components/payment/PaymentResult";

export const metadata = {
    title: "Payment Canceled — dropbuddy",
};

export default function PaymentCancelPage() {
    return (
        <Suspense fallback={null}>
            <PaymentResult expected="cancel" />
        </Suspense>
    );
}
