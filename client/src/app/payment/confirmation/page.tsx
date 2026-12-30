import { Suspense } from "react";
import { PaymentResult } from "@/components/payment/PaymentResult";

export const metadata = {
    title: "Payment Confirmation — dropbuddy",
};

export default function PaymentConfirmationPage() {
    return (
        <Suspense fallback={null}>
            <PaymentResult expected="confirmation" />
        </Suspense>
    );
}
