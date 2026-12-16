// Model tabel `bookings` (booking kunjungan rombongan).

import type { BookingStatus, Prisma } from "@prisma/client";
import { prisma } from "../config/db";

export type BookingRecord = Prisma.BookingGetPayload<object>;

export type BookingFilter = { query?: string; status?: BookingStatus };

const filterWhere = ({ query, status }: BookingFilter): Prisma.BookingWhereInput => ({
  status,
  ...(query ? { OR: [{ institution: { contains: query } }, { contactName: { contains: query } }] } : {}),
});

export const countBookings = (filter: BookingFilter) => prisma.booking.count({ where: filterWhere(filter) });

/** `id` ikut diurutkan supaya baris dengan waktu yang sama tidak muncul di dua halaman. */
export const listBookingRows = (filter: BookingFilter, page: { skip?: number; take?: number }) =>
  prisma.booking.findMany({
    where: filterWhere(filter),
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    skip: page.skip,
    take: page.take,
  });

export const groupBookingsByStatus = () => prisma.booking.groupBy({ by: ["status"], _count: { _all: true } });

export const updateBookingStatus = (id: string, status: BookingStatus) =>
  prisma.booking.update({ where: { id }, data: { status } });

export const groupBookingsByStatusSince = (since: Date) =>
  prisma.booking.groupBy({ by: ["status"], where: { createdAt: { gte: since } }, _count: { _all: true } });

export const listPendingBookings = () =>
  prisma.booking.findMany({ where: { status: "pending" }, orderBy: [{ visitDate: "asc" }, { createdAt: "asc" }] });

export const insertBooking = (data: Prisma.BookingCreateInput) => prisma.booking.create({ data });

export const listBookingsByIds = (ids: string[]) =>
  prisma.booking.findMany({ where: { id: { in: ids } }, orderBy: { createdAt: "desc" } });
