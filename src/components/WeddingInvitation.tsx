"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import type { GuestView, LocaleKey, WeddingPageData } from "@/lib/types";
import { formatDate, formatTime } from "@/lib/time";
import { mediaPath } from "@/lib/media";
import { FiArrowUp, FiCamera, FiMusic, FiPause, FiMapPin } from "react-icons/fi";
import { InvitationFilm } from "./InvitationFilm";
import { CoupleScrollScene } from "./CoupleScrollScene";
import { GuestPhotoShare } from "./GuestPhotoShare";
import { PetalWeather } from "./PetalWeather";
import { RSVPForm } from "./GuestRSVP";
import { formatDate as formatRsvpDate, formatTime as formatRsvpTime } from "@/lib/time";
import { getEffectiveRsvpDeadline } from "@/lib/rsvp";
import { WeddingAlbumGallery } from "./WeddingAlbumGallery";

type Props = {
  wedding: WeddingPageData;
  guest?: GuestView;
  inviteToken?: string;
  effectiveRsvpDeadline?: string;
  initialLocale?: LocaleKey;
};

function WeddingHeart({ className, sizes }: { className: string; sizes: string }) {
  return <Image src="/art/rose-heart-gold.webp" className={className} width={512} height={468} sizes={sizes} alt="" aria-hidden="true" />;
}

function venueMapLinks(venueName: string, address: string, mapsUrl: string) {
  const destination = [venueName, address].filter(Boolean).join(", ");
  if (!destination) return null;
  const query = encodeURIComponent(destination);
  return {
    embed: `https://maps.google.com/maps?q=${query}&output=embed`,
    location: mapsUrl || `https://www.google.com/maps/search/?api=1&query=${query}`,
    directions: `https://www.google.com/maps/dir/?api=1&destination=${query}`,
  };
}

const ui = {
  EN: {
    open: "Open our invitation",
    together: "A celebration of love",
    date: "The day we say yes",
    countdown: "The day is drawing near",
    days: "days",
    hours: "hours",
    minutes: "minutes",
    seconds: "seconds",
    story: "Our story",
    faith: "A blessing for our marriage",
    directions: "Open directions",
    openLocation: "Open location",
    saveDate: "Save the date",
    dress: "Dress with us in mind",
    kindly: "Kindly reply",
    privateLink: "Your personal invitation link contains your RSVP. Please open the link sent to you to reply.",
    music: "Play our song",
    pause: "Pause our song",
    home: "Home",
    moments: "Moments",
    details: "Details",
    reply: "RSVP",
    gallery: "Gallery",
    deadline: "Replies and changes close",
    day: "A day to remember",
  },
  SI: {
    open: "අපගේ ආරාධනය විවෘත කරන්න",
    together: "ආදරයේ සැමරුමක්",
    date: "අපි ඔව් කියන දිනය",
    countdown: "අපගේ දිනය ළං වෙමින්",
    days: "දින",
    hours: "පැය",
    minutes: "මිනිත්තු",
    seconds: "තත්පර",
    story: "අපගේ කතාව",
    faith: "අපගේ විවාහයට ආශීර්වාදයක්",
    directions: "මාර්ගය බලන්න",
    openLocation: "ස්ථානය බලන්න",
    saveDate: "දිනය සුරකින්න",
    dress: "ඇඳුම් පිළිවෙත",
    kindly: "කරුණාකර පිළිතුරු දෙන්න",
    privateLink: "ඔබගේ පුද්ගලික ආරාධනා සබැඳියෙන් පිළිතුරු දෙන්න.",
    music: "අපගේ ගීතය අසන්න",
    pause: "ගීතය නවත්වන්න",
    home: "මුල් පිටුව",
    moments: "මතකයන්",
    details: "විස්තර",
    reply: "පිළිතුර",
    gallery: "ඡායාරූප",
    deadline: "පිළිතුරු සහ වෙනස්කම් අවසන් වන්නේ",
    day: "මතකයේ රැඳෙන දිනයක්",
  },
} as const;

function Countdown({ target, locale }: { target: string; locale: LocaleKey }) {
  const [remaining, setRemaining] = useState([0, 0, 0, 0]);
  useEffect(() => {
    const update = () => {
      const difference = new Date(target).getTime() - Date.now();
      if (difference <= 0) {
        setRemaining([0, 0, 0, 0]);
        return;
      }
      setRemaining([
        Math.floor(difference / 86400000),
        Math.floor((difference % 86400000) / 3600000),
        Math.floor((difference % 3600000) / 60000),
        Math.floor((difference % 60000) / 1000),
      ]);
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [target]);

  const labels = locale === "SI"
    ? [ui.SI.days, ui.SI.hours, ui.SI.minutes, ui.SI.seconds]
    : [ui.EN.days, ui.EN.hours, ui.EN.minutes, ui.EN.seconds];
  return (
    <div className="countdown" aria-label={locale === "SI" ? ui.SI.countdown : ui.EN.countdown}>
      {remaining.map((value, index) => (
        <div className="countdown-unit" key={labels[index]}>
          <span className="countdown-value">{String(value).padStart(2, "0")}</span>
          <span className="countdown-label">{labels[index]}</span>
        </div>
      ))}
    </div>
  );
}

export function WeddingInvitation({ wedding, guest, inviteToken, effectiveRsvpDeadline, initialLocale = "EN" }: Props) {
  const [locale, setLocale] = useState<LocaleKey>(initialLocale);
  const [opened, setOpened] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [prepared, setPrepared] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const musicRef = useRef<HTMLAudioElement | null>(null);

  const copy = wedding.translations[locale];
  const labels = ui[locale];

  const musicPath = mediaPath(wedding.musicKey);
  const galleryImages = wedding.gallery.filter((image) => Boolean(mediaPath(image.objectKey)));
  const firstEvent = wedding.schedule[0];
  const weddingDate = firstEvent?.startsAt ?? "2027-12-12T04:30:00.000Z";
  const rsvpDeadline = effectiveRsvpDeadline || getEffectiveRsvpDeadline(wedding.rsvpDeadline, firstEvent?.startsAt)?.toISOString() || "";
  const dateLabel = useMemo(() => formatDate(weddingDate, wedding.timezone, locale === "SI" ? "si" : "en"), [weddingDate, wedding.timezone, locale]);

  useEffect(() => {
    if (!opened) return;
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }),
      { threshold: 0.12 },
    );
    document.querySelectorAll(".invitation-content [data-reveal]").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [opened]);

  useEffect(() => {
    if (!opened) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const scene = document.querySelector<HTMLElement>(".story-scene");
    const vows = document.querySelector<HTMLElement>(".vow-interlude");
    const journey = document.querySelector<HTMLElement>(".schedule-section");
    const venue = document.querySelector<HTMLElement>(".venue-art");
    const showStaticScenes = () => {
      scene?.style.setProperty("--scene-progress", "1");
      const stageWidth = scene?.querySelector<HTMLElement>(".story-canvas")?.clientWidth ?? 540;
      const mobile = window.innerWidth < 700;
      const travel = Math.min(mobile ? 24 : 44, Math.round(stageWidth * (mobile ? 0.07 : 0.09)));
      scene?.style.setProperty("--character-travel-bride", `${travel}px`);
      scene?.style.setProperty("--character-travel-groom", `${-travel}px`);
      scene?.style.setProperty("--character-opacity", "1");
      scene?.style.setProperty("--story-shift", "0px");
      vows?.style.setProperty("--vow-progress", "1");
      vows?.style.setProperty("--vow-reveal", "1");
      journey?.style.setProperty("--journey-progress", "1");
      venue?.style.setProperty("--venue-progress", "1");
    };

    let frame = 0;
    const update = () => {
      frame = 0;
      if (motion.matches) { showStaticScenes(); return; }
      if (scene) {
        const bounds = scene.getBoundingClientRect();
        const distance = Math.max(bounds.height * 0.72, 1);
        const progress = Math.min(1, Math.max(0, (window.innerHeight * 0.82 - bounds.top) / distance));
        scene.style.setProperty("--scene-progress", progress.toFixed(3));
        const stageWidth = scene.querySelector<HTMLElement>(".story-canvas")?.clientWidth ?? 540;
        const mobile = window.innerWidth < 700;
        const travel = Math.round(progress * Math.min(mobile ? 24 : 44, stageWidth * (mobile ? 0.07 : 0.09)));
        scene.style.setProperty("--character-travel-bride", `${travel}px`);
        scene.style.setProperty("--character-travel-groom", `${-travel}px`);
        scene.style.setProperty("--character-opacity", Math.min(1, Math.max(0, (progress - 0.04) / 0.32)).toFixed(3));
        scene.style.setProperty("--story-shift", `${Math.round((1 - progress) * 32)}px`);
      }
      if (vows) {
        const bounds = vows.getBoundingClientRect();
        const progress = Math.min(1, Math.max(0, -bounds.top / Math.max(bounds.height - window.innerHeight, 1)));
        vows.style.setProperty("--vow-progress", progress.toFixed(3));
        vows.style.setProperty("--vow-reveal", Math.min(1, Math.max(0, (progress - 0.22) / 0.43)).toFixed(3));
      }
      if (journey) {
        const bounds = journey.getBoundingClientRect();
        const progress = Math.min(1, Math.max(0, (window.innerHeight * 0.85 - bounds.top) / (bounds.height + window.innerHeight * 0.65)));
        journey.style.setProperty("--journey-progress", progress.toFixed(3));
      }
      if (venue) {
        const bounds = venue.getBoundingClientRect();
        const distance = Math.max(Math.min(bounds.height * 0.8, window.innerHeight * 0.7), 1);
        const progress = Math.min(1, Math.max(0, (window.innerHeight * 0.85 - bounds.top) / distance));
        venue.style.setProperty("--venue-progress", progress.toFixed(3));
      }
    };
    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    motion.addEventListener("change", scheduleUpdate);
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      motion.removeEventListener("change", scheduleUpdate);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [opened]);

  useEffect(() => {
    document.documentElement.lang = locale === "SI" ? "si" : "en";
  }, [locale]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    if (!opened) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [opened]);

  useEffect(() => {
    if (!musicPath || !opened) return;
    const audio = new Audio(musicPath);
    audio.preload = "none";
    audio.loop = true;
    audio.volume = 0.45;
    musicRef.current = audio;
    return () => {
      audio.pause();
      musicRef.current = null;
    };
  }, [musicPath, opened]);

  const prepareInvitation = useCallback(() => setPrepared(true), []);
  const revealInvitation = useCallback(() => setRevealing(true), []);

  const openInvitation = useCallback(() => {
    window.scrollTo(0, 0);
    setOpened(true);
  }, []);

  async function toggleMusic() {
    if (!musicRef.current) return;
    if (musicPlaying) {
      musicRef.current.pause();
      setMusicPlaying(false);
      return;
    }
    try {
      await musicRef.current.play();
      setMusicPlaying(true);
    } catch {
      setMusicPlaying(false);
    }
  }

  return (
    <main className="wedding-site" style={{ "--rose": wedding.accentColor, "--wedding-accent": wedding.accentColor } as React.CSSProperties}>
      {!opened && <InvitationFilm locale={locale} wedding={wedding} onPrepare={prepareInvitation} onReveal={revealInvitation} onComplete={openInvitation} label={labels.open} />}
      {(prepared || opened || revealing) && <div className={opened || revealing ? "invitation-content invitation-content-open" : "invitation-content"} aria-hidden={!opened} inert={!opened}>
        <CoupleScrollScene wedding={wedding} active={opened || revealing}>
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-dot" />{labels.together}</p>
            {guest && <p className="personal-greeting">{locale === "SI" ? "ආදරණීය" : "Dear"} {guest.guestName}</p>}
            <h1><span className="hero-name hero-name-first">{copy.groomName}</span><span className="name-ampersand">&</span><span className="hero-name hero-name-last">{copy.brideName}</span></h1>
            <p className="hero-family">{copy.familyLine}</p>
            <p className="hero-invitation">{copy.invitationLine}</p>
            <div className="hero-date">
              <span className="date-line" />
              <span>{dateLabel}</span>
              <span className="date-line" />
            </div>
            <a href="#details" className="hero-scroll">
              <span className="scroll-dot" aria-hidden="true" />
              {locale === "SI" ? "පහළට යන්න" : "Scroll to discover"}
            </a>
            <a href="#gallery" className="hero-gallery-link"><FiCamera aria-hidden />{labels.gallery}</a>
          </div>
        </CoupleScrollScene>

        <header className="site-header">
          <a href="#home" className="brand-lockup" aria-label="Back to the invitation cover">
            <WeddingHeart className="brand-mark" sizes="(max-width: 700px) 22px, 32px" />
            <span>{copy.groomName} <i>&</i> {copy.brideName}</span>
          </a>
          <nav className="site-nav" aria-label="Invitation sections">
            <a href="#home">{labels.home}</a>
            <a href="#moments">{labels.moments}</a>
            <a href="#gallery">{labels.gallery}</a>
            <a href="#details">{labels.details}</a>
            <a href="#reply">{labels.reply}</a>
          </nav>
          <div className="header-actions">
            {musicPath && (
              <button className={musicPlaying ? "music-toggle playing" : "music-toggle"} onClick={toggleMusic} aria-label={musicPlaying ? labels.pause : labels.music}>
                {musicPlaying ? <FiPause aria-hidden /> : <FiMusic aria-hidden />}
                <span>{musicPlaying ? labels.pause : labels.music}</span>
              </button>
            )}
            <button className="language-button" onClick={() => setLocale(locale === "EN" ? "SI" : "EN")} aria-label="Change language">
              {locale === "EN" ? "සිං" : "EN"}
            </button>
          </div>
        </header>

        <section className="countdown-section reveal-section" data-reveal>
          <div className="countdown-inner">
            <div className="countdown-heading">
              <p className="eyebrow">{labels.countdown}</p>
              <h2>{labels.day}</h2>
              <div className="countdown-date">{dateLabel}</div>
            </div>
            <Countdown target={weddingDate} locale={locale} />
            <a className="countdown-calendar" href="/api/calendar">{labels.saveDate}</a>
          </div>
        </section>

        {copy.storyBody && (
          <section className="story-section reveal-section" id="moments" data-reveal>
            <div className="section-heading">
              <p className="eyebrow"><span className="eyebrow-dot" />{labels.story}</p>
              <h2>{copy.storyTitle}</h2>
            </div>
            <div className="story-scene">
              <div className="story-canvas" aria-hidden="true">
                <span className="story-canvas-glow" />
                <div className="story-stage-world">
                  <Image className="story-stage-art" src="/art/story/wedding-stage-gold.webp" alt="" width={1200} height={800} sizes="(max-width: 700px) 92vw, 520px" />
                  <div className="story-character story-character-bride">
                    <Image className="story-character-art story-bride-art" src="/art/story/bride-standing.webp" alt="" width={965} height={1629} sizes="(max-width: 700px) 46vw, 220px" />
                  </div>
                  <div className="story-character story-character-groom">
                    <Image className="story-character-art story-groom-art" src="/art/story/groom-standing.webp" alt="" width={965} height={1630} sizes="(max-width: 700px) 46vw, 220px" />
                  </div>
                </div>
              </div>
              <div className="story-body">
                <span className="story-number">01</span>
                <p>{copy.storyBody}</p>
                <WeddingHeart className="story-flower" sizes="(max-width: 700px) 30px, 38px" />
              </div>
            </div>
          </section>
        )}

        <section className="vow-interlude" aria-label={locale === "SI" ? "ඇදහිල්ලෙන් එක්ව" : "A lifetime together"}>
          <div className="vow-stage">
            <span className="vow-mobile-halo mobile-halo-one" aria-hidden="true" />
            <span className="vow-mobile-halo mobile-halo-two" aria-hidden="true" />
            <div className="vow-light" aria-hidden="true" />
            <div className="vow-content">
              <WeddingHeart className="vow-emblem" sizes="(max-width: 700px) 92px, 118px" />
              <p className="eyebrow">{locale === "SI" ? "අප ආදරය කරන අය සමඟ" : "Together, with everyone we love"}</p>
              <h2>{copy.groomName} <span>&</span> {copy.brideName}</h2>
              <p className="vow-date">{dateLabel}</p>
            </div>
            <div className="vow-curtain vow-curtain-left" aria-hidden="true"><span className="vow-curtain-rose" /><span className="vow-door-handle" /></div>
            <div className="vow-curtain vow-curtain-right" aria-hidden="true"><span className="vow-curtain-rose" /><span className="vow-door-handle" /></div>
          </div>
        </section>

        <section className="schedule-section reveal-section" id="details" data-reveal>
          <div className="section-heading centered">
            <p className="eyebrow"><span className="eyebrow-dot" />{labels.details}</p>
            <h2>{copy.scheduleTitle}</h2>
          </div>
          <Image className="journey-rose-garland" src="/art/rose-garland-gold.webp" width={1600} height={533} sizes="(max-width: 650px) 90vw, 760px" alt="" />
          <div className="schedule-thread" aria-hidden="true"><span /></div>
          <div className="schedule-list">
            <div className="schedule-path" aria-hidden="true"><span className="schedule-path-ink" /><span className="schedule-path-emblem"><WeddingHeart className="schedule-path-heart" sizes="21px" /></span></div>
            {wedding.schedule.map((item, index) => {
              const itemCopy = item.translations[locale];
              const mapLinks = venueMapLinks(item.venueName, item.address, item.mapsUrl);
              return (
                <article className={`schedule-card ${index % 2 === 0 ? "schedule-card-ceremony" : "schedule-card-celebration"}`} data-reveal key={item.id}>
                  <div className="schedule-card-top">
                    <span className="schedule-index">0{index + 1}</span>
                    <span className="schedule-date">{formatDate(item.startsAt, wedding.timezone, locale === "SI" ? "si" : "en")}</span>
                  </div>
                  <h3>{itemCopy.title}</h3>
                  <p className="schedule-time">{formatTime(item.startsAt, wedding.timezone, locale === "SI" ? "si" : "en")}</p>
                  <p className="schedule-venue">{item.venueName}</p>
                  <p className="schedule-address">{item.address}</p>
                  {index === 0 && wedding.showFaithNote && copy.scriptureText && <figure className="ceremony-blessing"><blockquote>{copy.scriptureText}</blockquote><figcaption>{copy.scriptureReference}</figcaption></figure>}
                  {itemCopy.description && <p className="schedule-description">{itemCopy.description}</p>}
                  {mapLinks && <div className="schedule-map">
                    <iframe src={mapLinks.embed} title={`${locale === "SI" ? "සිතියම" : "Map"} · ${item.venueName}`} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
                    <div className="schedule-map-actions">
                      <a className="schedule-map-action" href={mapLinks.location} target="_blank" rel="noopener noreferrer">{labels.openLocation}</a>
                      <a className="schedule-map-action schedule-map-action-primary" href={mapLinks.directions} target="_blank" rel="noopener noreferrer">{labels.directions}</a>
                    </div>
                  </div>}
                </article>
              );
            })}
          </div>
          {copy.dressCode && <p className="dress-code"><WeddingHeart className="tiny-heart" sizes="19px" />{labels.dress}: {copy.dressCode}</p>}
        </section>

        <WeddingAlbumGallery images={galleryImages} title={copy.galleryTitle} locale={locale} />

        <section className="venue-section reveal-section" id="directions" data-reveal>
          <div className="venue-copy">
            <p className="eyebrow"><span className="eyebrow-dot" />{copy.venueTitle}</p>
            <h2>{locale === "SI" ? "අපගේ විශේෂ ස්ථාන" : "Together, in the places we love"}</h2>
            <p>{locale === "SI" ? "අපගේ ආදරණීය මිනිසුන් සමඟ මෙම දිනය බෙදාගන්න." : "We look forward to sharing this day with the people we love most."}</p>
            <div className="venue-list">
              {wedding.schedule.map((item) => (
                <a className="venue-row" key={item.id} href={item.mapsUrl || "#details"} target={item.mapsUrl ? "_blank" : undefined} rel={item.mapsUrl ? "noreferrer" : undefined}>
                  <FiMapPin className="venue-pin-icon" aria-hidden />
                  <span><strong>{item.venueName}</strong><small>{item.address}</small></span>
                </a>
              ))}
            </div>
          </div>
          <div className="venue-art" aria-hidden="true">
            <div className="venue-circle venue-circle-one" />
            <div className="venue-circle venue-circle-two" />
            <Image className="venue-rose-arch" src="/art/rose-story-arch-gold.webp" width={900} height={675} sizes="(max-width: 650px) 85vw, 420px" alt="" />
            <WeddingHeart className="venue-cross" sizes="(max-width: 700px) 36px, 48px" />
            {firstEvent && <span className="venue-reveal-name">{firstEvent.venueName}</span>}
            <span className="venue-curtain venue-curtain-left" />
            <span className="venue-curtain venue-curtain-right" />
            <span className="venue-door venue-door-left"><span className="venue-door-handle"><WeddingHeart className="venue-door-heart" sizes="15px" /></span></span>
            <span className="venue-door venue-door-right"><span className="venue-door-handle"><WeddingHeart className="venue-door-heart" sizes="15px" /></span></span>
          </div>
        </section>

        <section className="reply-section reveal-section" id="reply" data-reveal aria-labelledby="reply-title">
          <p className="eyebrow">{labels.kindly}</p>
          <h2 id="reply-title">{copy.rsvpTitle}</h2>
          <p>{copy.rsvpIntro}</p>
          {rsvpDeadline && <p className="reply-deadline">{labels.deadline} {formatRsvpDate(rsvpDeadline, wedding.timezone, locale === "SI" ? "si" : "en")} · {formatRsvpTime(rsvpDeadline, wedding.timezone, locale === "SI" ? "si" : "en")}</p>}
          {guest && inviteToken
            ? <div className="reply-rsvp-panel"><RSVPForm locale={locale} token={inviteToken} guest={guest} deadline={rsvpDeadline} rsvpEnabled={guest.rsvpEnabled} /></div>
            : <p className="reply-private-note">{labels.privateLink}</p>}
        </section>

        {opened && guest && inviteToken && <GuestPhotoShare token={inviteToken} guestName={guest.guestName} locale={locale} />}

        <footer className="site-footer">
          <p className="eyebrow">{locale === "SI" ? "ආදරයෙන්" : "With love"}</p>
          <p className="footer-names">{copy.groomName} <span>&</span> {copy.brideName}</p>
          <p className="footer-closing">{copy.closingLine}</p>
          {guest?.rsvpEnabled !== false && <a className="button" href="#reply">{guest && guest.status !== "PENDING" ? (locale === "SI" ? "පිළිතුර බලන්න / වෙනස් කරන්න" : "View / update RSVP") : labels.reply}</a>}
          <a className="footer-back" href="#home" aria-label="Back to top"><FiArrowUp /></a>
        </footer>
      </div>}
      {opened && <PetalWeather groomName={copy.groomName} brideName={copy.brideName} locale={locale} />}
    </main>
  );
}
