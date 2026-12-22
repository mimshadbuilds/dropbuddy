import { Router } from "express";
import { HealthRoutes } from "../modules/health/health.route.js";

interface ModuleRoute {
    path: string;
    route: Router;
}

const router = Router();

const moduleRoutes: ModuleRoute[] = [
    { path: "/health", route: HealthRoutes },
];

moduleRoutes.forEach(({ path, route }) => {
    router.use(path, route);
});

export default router;
