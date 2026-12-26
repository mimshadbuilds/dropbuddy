import { Hero } from "@/components/home/Hero";
import { FeaturedContent } from "@/components/home/FeaturedContent";
import { ContactSection } from "@/components/home/ContactSection";

export default function Home() {
    return (
        <>
            <Hero />
            <FeaturedContent />
            <ContactSection />
        </>
    );
}
