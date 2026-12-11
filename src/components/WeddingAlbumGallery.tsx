"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { FiArrowLeft, FiArrowRight, FiCamera, FiHeart } from "react-icons/fi";
import { mediaPath } from "@/lib/media";
import type { LocaleKey, WeddingPageData } from "@/lib/types";

type GuestPhoto = { id: string; uploaderName: string | null; createdAt: string };
type AlbumPage = { id: string; src: string; alt: string; caption: string };

export function WeddingAlbumGallery({
  images,
  title,
  locale,
}: {
  images: WeddingPageData["gallery"];
  title: string;
  locale: LocaleKey;
}) {
  const [guestPhotos, setGuestPhotos] = useState<GuestPhoto[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [turn, setTurn] = useState<"next" | "previous" | "">("");
  const si = locale === "SI";
  const pages = useMemo<AlbumPage[]>(() => [
    ...images.map((image) => ({
      id: `curated-${image.id}`,
      src: mediaPath(image.objectKey),
      alt: si ? image.altSi : image.altEn,
      caption: si ? image.captionSi : image.captionEn,
    })),
    ...guestPhotos.map((photo, index) => ({
      id: photo.id,
      src: `/api/gallery/${photo.id}`,
      alt: si ? "අපගේ විවාහයේ සුන්දර මොහොතක්" : "A moment from our wedding, shared by a guest",
      caption: photo.uploaderName || (si ? `අපගේ මතකය ${index + 1}` : `A shared memory · ${index + 1}`),
    })),
  ], [guestPhotos, images, si]);
  const spreadCount = Math.ceil(pages.length / 2);
  const visiblePages = pages.slice(spreadIndex * 2, spreadIndex * 2 + 2);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      fetch("/api/gallery", { cache: "no-store" })
        .then(async (response) => {
          if (!response.ok) throw new Error("Album unavailable");
          return response.json() as Promise<{ photos: GuestPhoto[] }>;
        })
        .then((result) => { if (active) { setGuestPhotos(result.photos); setFailed(false); } })
        .catch(() => { if (active) { setGuestPhotos([]); setFailed(true); } })
        .finally(() => { if (active) setLoaded(true); });
    };
    refresh();
    window.addEventListener("wedding-gallery-updated", refresh);
    return () => {
      active = false;
      window.removeEventListener("wedding-gallery-updated", refresh);
    };
  }, []);

  function turnPage(direction: "next" | "previous") {
    if (turn || !spreadCount) return;
    setTurn(direction);
    window.setTimeout(() => {
      setSpreadIndex((current) => (current + (direction === "next" ? 1 : -1) + spreadCount) % spreadCount);
      setTurn("");
    }, 320);
  }

  return (
    <section className="gallery-section wedding-album-section" id="gallery" aria-labelledby="wedding-album-title">
      <div className="section-heading wedding-album-heading">
        <p className="eyebrow"><span className="eyebrow-dot" />{si ? "අපගේ එකට බෙදාගත් මතකයන්" : "The moments we keep"}</p>
        <h2 id="wedding-album-title">{title}</h2>
        <p>{si ? "අපගේ ආදරණීයයන් විසින් බෙදාගත් ඡායාරූප." : "A living album of the moments our family and friends share."}</p>
      </div>

      {pages.length > 0 ? (
        <div className="album-stage" role="region" aria-label={si ? "විවාහ ඡායාරූප ඇල්බමය" : "Wedding photo album"} aria-roledescription="photo album">
          <div className={`album-book${turn ? ` album-turn-${turn}` : ""}`}>
            <div className="album-book-cover" aria-hidden="true" />
            <div className="album-spine" aria-hidden="true"><span /></div>
            {[0, 1].map((side) => {
              const page = visiblePages[side];
              return (
                <figure className={`album-page album-page-${side === 0 ? "left" : "right"}`} key={page?.id ?? `empty-${side}`}>
                  {page ? (
                    <>
                      <div className="album-photo-frame">
                        <Image src={page.src} alt={page.alt} width={960} height={720} unoptimized={page.src.startsWith("/api/gallery/")} />
                      </div>
                      <figcaption>{page.caption}</figcaption>
                    </>
                  ) : (
                    <div className="album-page-note"><FiHeart aria-hidden /><span>{si ? "සදාකාලික ආදරයෙන්" : "With love, always"}</span></div>
                  )}
                </figure>
              );
            })}
            <span className="album-leaf-turn" aria-hidden="true" />
          </div>
          <div className="album-controls">
            <button type="button" onClick={() => turnPage("previous")} disabled={spreadCount < 2 || Boolean(turn)} aria-label={si ? "පෙර පිටු" : "Previous album pages"}><FiArrowLeft aria-hidden /></button>
            <span>{si ? `පිටු ${spreadIndex + 1} / ${spreadCount}` : `${String(spreadIndex + 1).padStart(2, "0")} / ${String(spreadCount).padStart(2, "0")}`}</span>
            <button type="button" onClick={() => turnPage("next")} disabled={spreadCount < 2 || Boolean(turn)} aria-label={si ? "ඊළඟ පිටු" : "Next album pages"}><FiArrowRight aria-hidden /></button>
          </div>
        </div>
      ) : (
        <div className="album-empty-state">
          <span className="album-empty-emblem"><FiCamera aria-hidden /></span>
          <h3>{failed ? (si ? "ඇල්බමය දැන් විවෘත කළ නොහැක" : "The album is temporarily unavailable") : loaded ? (si ? "මතකයන් තවමත් එකතු වෙමින්" : "The album is waiting for its first memory") : (si ? "මතකයන් සකසමින්" : "Opening the album")}</h3>
          <p>{failed ? (si ? "කරුණාකර මොහොතකින් නැවත උත්සාහ කරන්න." : "Please try again in a little while.") : si ? "ඔබගේ ආදරණීයයන් බෙදාගන්නා මොහොත මෙහි දිස්වනු ඇත." : "Photos shared by our loved ones will find their place here."}</p>
        </div>
      )}
      {guestPhotos.length > 0 && <p className="album-memory-count">{si ? `මතකයන් ${guestPhotos.length}ක් ආදරණීයයන් විසින් බෙදාගෙන ඇත` : `${guestPhotos.length} ${guestPhotos.length === 1 ? "memory" : "memories"} shared by our guests`}</p>}
    </section>
  );
}
