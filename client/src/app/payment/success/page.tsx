import { Suspense } from "react";
import { PaymentResult } from "@/components/payment/PaymentResult";

export const metadata = {
    title: "Payment Successful — dropbuddy",
};

export default function PaymentSuccessPage() {
    return (
        <Suspense fallback={null}>
            <PaymentResult expected="success" />
        </Suspense>
    );
}
