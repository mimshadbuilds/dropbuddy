import { Suspense } from "react";
import { PaymentResult } from "@/components/payment/PaymentResult";

export const metadata = {
    title: "Payment Failed — dropbuddy",
};

export default function PaymentFailPage() {
    return (
        <Suspense fallback={null}>
            <PaymentResult expected="fail" />
        </Suspense>
    );
}
