import { redirect } from "next/navigation";
import { AdminEditor } from "@/components/AdminEditor";
import { defaultWedding } from "@/lib/default-content";
import { getWeddingData } from "@/lib/data";
import { getAdminEmail } from "@/lib/session";
import type { GuestView } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Wedding dashboard · Invitation admin",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const email = await getAdminEmail();
  if (!email) redirect("/admin/login");
  let wedding = defaultWedding;
  let guests: (GuestView & { phone: string | null; active: boolean; rsvpUpdatedAt: string | null })[] = [];
  let databaseReady = false;
  let photoCount = 0;
  if (process.env.DATABASE_URL) {
    try {
      wedding = await getWeddingData();
      const { prisma } = await import("@/lib/prisma");
      const rows = await prisma.guestInvitation.findMany({
        orderBy: { guestName: "asc" },
        select: {
          id: true,
          guestName: true,
          phone: true,
          maxGuests: true,
          active: true,
          rsvpEnabled: true,
          status: true,
          attendingCount: true,
          message: true,
          rsvpUpdatedAt: true,
        },
      });
      photoCount = await prisma.guestPhotoUpload.count({ where: { hiddenAt: null, deletedAt: null } });
      guests = rows.map((guest) => ({
        ...guest,
        status: guest.status,
        message: guest.message ?? "",
        rsvpUpdatedAt: guest.rsvpUpdatedAt?.toISOString() ?? null,
      }));
      databaseReady = true;
    } catch {
      console.error("Admin dashboard could not connect to PostgreSQL.");
    }
  }
  return <AdminEditor wedding={wedding} guests={guests} email={email} databaseReady={databaseReady} photoCount={photoCount} />;
}
