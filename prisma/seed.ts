import { defaultWedding } from "../src/lib/default-content";
import { prisma } from "../src/lib/prisma";

async function seed() {
  const existingWedding = await prisma.wedding.findUnique({
    where: { id: "main" },
    select: { id: true },
  });
  if (existingWedding) {
    console.log("The wedding record already exists; existing invitation data was left unchanged.");
    return;
  }

  await prisma.wedding.create({
    data: {
      id: "main",
      timezone: defaultWedding.timezone,
      accentColor: defaultWedding.accentColor,
      isDemo: true,
      heroImageKey: defaultWedding.heroImageKey || null,
      musicKey: defaultWedding.musicKey || null,
      rsvpDeadline: defaultWedding.rsvpDeadline ? new Date(defaultWedding.rsvpDeadline) : null,
      translations: {
        create: (["EN", "SI"] as const).map((locale) => ({
          locale,
          ...defaultWedding.translations[locale],
          scriptureReference: defaultWedding.translations[locale].scriptureReference || null,
          scriptureText: defaultWedding.translations[locale].scriptureText || null,
          dressCode: defaultWedding.translations[locale].dressCode || null,
        })),
      },
      schedule: {
        create: defaultWedding.schedule.map((item) => ({
          startsAt: new Date(item.startsAt),
          venueName: item.venueName,
          address: item.address,
          mapsUrl: item.mapsUrl || null,
          sortOrder: item.sortOrder,
          translations: {
            create: (["EN", "SI"] as const).map((locale) => ({
              locale,
              ...item.translations[locale],
            })),
          },
        })),
      },
      gallery: {
        create: defaultWedding.gallery.map((image) => ({
          objectKey: image.objectKey,
          altEn: image.altEn,
          altSi: image.altSi,
          captionEn: image.captionEn || null,
          captionSi: image.captionSi || null,
          sortOrder: image.sortOrder,
        })),
      },
    },
  });
  console.log("Initial invitation details seeded. Update the couple and event details in /admin.");
}

seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
