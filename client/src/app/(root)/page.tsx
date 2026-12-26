import { Hero } from "@/components/home/Hero";
import { FeaturedContent } from "@/components/home/FeaturedContent";
import { ContactSection } from "@/components/home/ContactSection";
import { Chatbot } from "@/components/home/Chatbot";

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
