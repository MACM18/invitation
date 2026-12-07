import { defaultWedding } from "../src/lib/default-content";
import { prisma } from "../src/lib/prisma";

async function seed() {
  await prisma.wedding.upsert({
    where: { id: "main" },
    create: {
      id: "main",
      timezone: defaultWedding.timezone,
      accentColor: defaultWedding.accentColor,
      heroImageUrl: defaultWedding.heroImageUrl || null,
      musicUrl: defaultWedding.musicUrl || null,
      rsvpDeadline: new Date(defaultWedding.rsvpDeadline),
    },
    update: {},
  });

  await prisma.weddingTranslation.deleteMany({ where: { weddingId: "main" } });
  await prisma.weddingTranslation.createMany({
    data: (["EN", "SI"] as const).map((locale) => ({
      weddingId: "main",
      locale,
      ...defaultWedding.translations[locale],
      scriptureReference: defaultWedding.translations[locale].scriptureReference || null,
      scriptureText: defaultWedding.translations[locale].scriptureText || null,
      dressCode: defaultWedding.translations[locale].dressCode || null,
    })),
  });

  await prisma.weddingScheduleItem.deleteMany({ where: { weddingId: "main" } });
  for (const item of defaultWedding.schedule) {
    await prisma.weddingScheduleItem.create({
      data: {
        weddingId: "main",
        startsAt: new Date(item.startsAt),
        venueName: item.venueName,
        address: item.address,
        mapsUrl: item.mapsUrl,
        sortOrder: item.sortOrder,
        translations: {
          create: (["EN", "SI"] as const).map((locale) => ({
            locale,
            ...item.translations[locale],
          })),
        },
      },
    });
  }
  await prisma.galleryImage.deleteMany({ where: { weddingId: "main" } });
  console.log("Sample invitation seeded. Replace the demo couple and event details in /admin.");
}

seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
