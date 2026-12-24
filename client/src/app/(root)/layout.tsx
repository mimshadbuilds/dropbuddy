import { ReactNode } from "react";

export default function siteLayout({ children }: { children: ReactNode }) {
    return (
        <>
            <main className="flex-1">{ children }</main>
        </>
    )
}