import { ReactNode } from "react";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";

export default function siteLayout({ children }: { children: ReactNode }) {
    return (
        <>
            <Navbar />
            <main className="flex-1">{ children }</main>
            <Footer />
        </>
    )
}
