import { Router, type IRouter } from "express";
import healthRouter from "./health";
import bookingsRouter from "./bookings";
import paymentsRouter from "./payments";
import conversationsRouter from "./conversations";
import reviewsRouter from "./reviews";
import listingsRouter from "./listings";
import storageRouter from "./storage";
import geocodingRouter from "./geocoding";

const router: IRouter = Router();

router.use(healthRouter);
router.use(bookingsRouter);
router.use(paymentsRouter);
router.use(conversationsRouter);
router.use(reviewsRouter);
router.use(listingsRouter);
router.use(storageRouter);
router.use(geocodingRouter);

export default router;
