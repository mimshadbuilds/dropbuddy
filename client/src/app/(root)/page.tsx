import type { Metadata } from "next";
import { Hero } from "@/components/home/Hero";
import { FeaturedContent } from "@/components/home/FeaturedContent";
import { ContactSection } from "@/components/home/ContactSection";
import { Chatbot } from "@/components/home/Chatbot";

export const metadata: Metadata = {
    title: "dropbuddy — Connecting Blood Donors with People in Need",
    description:
        "dropbuddy is a blood donation platform: register as a donor, browse and confirm available donation requests, and support the funding page.",
};

export default function Home() {
    return (
        <>
            <Hero />
            <FeaturedContent />
            <ContactSection />
            <Chatbot />
        </>
    );
}
