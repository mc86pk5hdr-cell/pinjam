import { Router, type IRouter } from "express";
import healthRouter from "./health";
import bookingsRouter from "./bookings";
import paymentsRouter from "./payments";
import conversationsRouter from "./conversations";
import reviewsRouter from "./reviews";
import listingsRouter from "./listings";
import storageRouter from "./storage";
import geocodingRouter from "./geocoding";
import adminRouter from "./admin";
import notificationsRouter from "./notifications";
import aiRouter from "./ai";

const router: IRouter = Router();

router.use(healthRouter);
router.use(bookingsRouter);
router.use(paymentsRouter);
router.use(conversationsRouter);
router.use(reviewsRouter);
router.use(listingsRouter);
router.use(storageRouter);
router.use(geocodingRouter);
router.use(adminRouter);
router.use(notificationsRouter);
router.use(aiRouter);

export default router;
