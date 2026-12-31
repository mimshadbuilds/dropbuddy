import { Router } from "express";
import { HealthRoutes } from "../modules/health/health.route.js";
import { DonationRequestRoutes } from "../modules/donationRequest/donationRequest.route.js";
import { UserRoutes } from "../modules/user/user.route.js";
import { AdminUserRoutes } from "../modules/user/user.admin.route.js";
import { DonorSearchRoutes } from "../modules/donorSearch/donorSearch.route.js";
import { LocationRoutes } from "../modules/location/location.route.js";
import { PaymentRoutes } from "../modules/payment/payment.route.js";
import { ChatRoutes } from "../modules/chat/chat.route.js";

interface ModuleRoute {
    path: string;
    route: Router;
}

const router = Router();

const moduleRoutes: ModuleRoute[] = [
    { path: "/health", route: HealthRoutes },
    { path: "/auth", route: UserRoutes },
    { path: "/requests", route: DonationRequestRoutes },
    { path: "/admin/users", route: AdminUserRoutes },
    { path: "/donors", route: DonorSearchRoutes },
    { path: "/locations", route: LocationRoutes },
    { path: "/payments", route: PaymentRoutes },
    { path: "/chat", route: ChatRoutes },
];

moduleRoutes.forEach(({ path, route }) => {
    router.use(path, route);
});

export default router;
