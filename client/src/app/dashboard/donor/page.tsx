import { redirect } from "next/navigation";

// The donor suite stays canonical at /dashboard (same DonorOverview page);
// this route only makes the role-symmetric URL /dashboard/donor resolve
// instead of 404ing, mirroring /dashboard/volunteer and /dashboard/admin.
export default function DashboardDonorPage() {
    redirect("/dashboard");
}
