import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import costCentersRouter from "./costCenters";
import projectsRouter from "./projects";
import vendorsRouter from "./vendors";
import receiptsRouter from "./receipts";
import expenseReportsRouter from "./expenseReports";
import travelRequestsRouter from "./travelRequests";
import allowancesRouter from "./allowances";
import dashboardRouter from "./dashboard";
import reportsRouter from "./reports";
import auditRouter from "./audit";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/users", usersRouter);
router.use("/cost-centers", costCentersRouter);
router.use("/projects", projectsRouter);
router.use("/vendors", vendorsRouter);
router.use("/receipts", receiptsRouter);
router.use("/expense-reports", expenseReportsRouter);
router.use("/travel-requests", travelRequestsRouter);
router.use("/allowances", allowancesRouter);
router.use("/dashboard", dashboardRouter);
router.use("/reports", reportsRouter);
router.use("/audit-trail", auditRouter);

export default router;
