import { z } from "zod";
import { BOOKING_STATUSES } from "../services/bookings.service";
import { oneOf } from "./common";

export const bookingStatusSchema = z.object({
  status: oneOf(BOOKING_STATUSES, "Status tidak valid. Gunakan pending, confirmed, completed, atau rejected."),
});
