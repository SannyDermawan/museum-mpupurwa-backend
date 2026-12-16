import { Router } from "express";
import { getBookingCounts, getBookings, updateBookingStatus } from "../controllers/bookings.controller";

const router = Router();

router.get("/", getBookings);
router.get("/counts", getBookingCounts);
router.patch("/:id/status", updateBookingStatus);

export default router;