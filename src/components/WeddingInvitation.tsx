"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import type { GuestView, LocaleKey, WeddingPageData } from "@/lib/types";
import { formatDate, formatTime } from "@/lib/time";
import { mediaPath } from "@/lib/media";
import { OliveFlourish, Petal, SacredEmblem } from "@/components/WeddingOrnaments";

type Props = {
  wedding: WeddingPageData;
  guest?: GuestView;
  inviteToken?: string;
};

const ui = {
  EN: {
    open: "Open our invitation",
    together: "A celebration of love & faith",
    date: "The day we say yes",
    countdown: "The day is drawing near",
    days: "days",
    hours: "hours",
    minutes: "minutes",
    seconds: "seconds",
    story: "Our story",
    faith: "A blessing for our marriage",
    directions: "Open directions",
    saveDate: "Save the date",
    dress: "Dress with us in mind",
    kindly: "Kindly reply",
    attendance: "Will you be joining us?",
    accept: "Joyfully accept",
    decline: "Regretfully decline",
    guests: "Guests attending",
    note: "A note for the couple (optional)",
    notePlaceholder: "Write a message...",
    send: "Send my reply",
    saving: "Sending...",
    success: "Your reply has been received. Thank you.",
    privateLink: "Your personal invitation link contains your RSVP. Please open the link sent to you to reply.",
    notResponded: "Your reply has not been recorded yet.",
    accepted: "You have joyfully accepted.",
    declined: "You have let us know you cannot attend.",
    music: "Play our song",
    pause: "Pause our song",
    home: "Home",
    moments: "Moments",
    details: "Details",
    reply: "RSVP",
    deadline: "Kindly reply by",
    day: "A day to remember",
  },
  SI: {
    open: "අපගේ ආරාධනය විවෘත කරන්න",
    together: "ආදරයේ හා ඇදහිල්ලේ සැමරුමක්",
    date: "අපි ඔව් කියන දිනය",
    countdown: "අපගේ දිනය ළං වෙමින්",
    days: "දින",
    hours: "පැය",
    minutes: "මිනිත්තු",
    seconds: "තත්පර",
    story: "අපගේ කතාව",
    faith: "අපගේ විවාහයට ආශීර්වාදයක්",
    directions: "මාර්ගය බලන්න",
    saveDate: "දිනය සුරකින්න",
    dress: "ඇඳුම් පිළිවෙත",
    kindly: "කරුණාකර පිළිතුරු දෙන්න",
    attendance: "ඔබ පැමිණෙනවාද?",
    accept: "සතුටින් පිළිගනිමි",
    decline: "පැමිණිය නොහැක",
    guests: "පැමිණෙන අමුත්තන්",
    note: "යුවළට පණිවිඩයක් (අත්‍යවශ්‍ය නැත)",
    notePlaceholder: "පණිවිඩයක් ලියන්න...",
    send: "මගේ පිළිතුර යවන්න",
    saving: "යවමින්...",
    success: "ඔබගේ පිළිතුර ලැබුණි. ස්තුතියි.",
    privateLink: "ඔබගේ පුද්ගලික ආරාධනා සබැඳියෙන් පිළිතුරු දෙන්න.",
    notResponded: "ඔබගේ පිළිතුර තවම සටහන් කර නැත.",
    accepted: "ඔබ සතුටින් පැමිණෙන බව පිළිගෙන ඇත.",
    declined: "ඔබට පැමිණිය නොහැකි බව අපට දන්වා ඇත.",
    music: "අපගේ ගීතය අසන්න",
    pause: "ගීතය නවත්වන්න",
    home: "මුල් පිටුව",
    moments: "මතකයන්",
    details: "විස්තර",
    reply: "පිළිතුර",
    deadline: "පිළිතුරු දිනය",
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

function RSVPForm({
  locale,
  token,
  guest,
}: {
  locale: LocaleKey;
  token: string;
  guest: GuestView;
}) {
  const labels = ui[locale];
  const [status, setStatus] = useState<"ACCEPTED" | "DECLINED">(guest.status === "DECLINED" ? "DECLINED" : "ACCEPTED");
  const [count, setCount] = useState(guest.attendingCount ?? 1);
  const [message, setMessage] = useState(guest.message);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [saved, setSaved] = useState(guest.status !== "PENDING");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFeedback("");
    try {
      const response = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          token,
          status,
          attendingCount: status === "DECLINED" ? 0 : count,
          message,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Your reply could not be saved.");
      setSaved(true);
      setFeedback(labels.success);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Your reply could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="rsvp-form" onSubmit={submit}>
      <p className="guest-name">{guest.guestName}</p>
      <fieldset className="attendance-choice">
        <legend>{labels.attendance}</legend>
        <label className={status === "ACCEPTED" ? "choice selected" : "choice"}>
          <input type="radio" name="attendance" checked={status === "ACCEPTED"} onChange={() => setStatus("ACCEPTED")} />
          <span className="choice-check" aria-hidden="true" />
          {labels.accept}
        </label>
        <label className={status === "DECLINED" ? "choice selected" : "choice"}>
          <input type="radio" name="attendance" checked={status === "DECLINED"} onChange={() => setStatus("DECLINED")} />
          <span className="choice-check" aria-hidden="true" />
          {labels.decline}
        </label>
      </fieldset>
      {status === "ACCEPTED" && (
        <label className="field-label">
          {labels.guests}
          <span className="stepper">
            <button type="button" aria-label="Remove one guest" disabled={count <= 1} onClick={() => setCount((value) => Math.max(1, value - 1))}>−</button>
            <input aria-label={labels.guests} type="number" min={1} max={guest.maxGuests} value={Math.min(count, guest.maxGuests)} onChange={(event) => setCount(Math.max(1, Math.min(guest.maxGuests, Number(event.target.value) || 1)))} />
            <button type="button" aria-label="Add one guest" disabled={count >= guest.maxGuests} onClick={() => setCount((value) => Math.min(guest.maxGuests, value + 1))}>+</button>
          </span>
          <span className="field-help">{guest.maxGuests} {locale === "SI" ? "දක්වා" : "invited"}</span>
        </label>
      )}
      <label className="field-label">
        {labels.note}
        <textarea maxLength={500} rows={3} value={message} placeholder={labels.notePlaceholder} onChange={(event) => setMessage(event.target.value)} />
      </label>
      <button className="button button-outline" type="submit" disabled={busy}>
        {busy ? labels.saving : labels.send}
      </button>
      <p className={feedback ? "form-feedback" : "form-feedback empty"} role="status">
        {feedback || (saved ? (status === "ACCEPTED" ? labels.accepted : labels.declined) : labels.notResponded)}
      </p>
    </form>
  );
}

export function WeddingInvitation({ wedding, guest, inviteToken }: Props) {
  const [locale, setLocale] = useState<LocaleKey>("EN");
  const [opened, setOpened] = useState(false);
  const [openingPhase, setOpeningPhase] = useState<"sealed" | "flap" | "letter" | "leaving">("sealed");
  const [musicPlaying, setMusicPlaying] = useState(false);
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const openingTimer = useRef<number | null>(null);
  const copy = wedding.translations[locale];
  const labels = ui[locale];
  const heroImagePath = mediaPath(wedding.heroImageKey);
  const musicPath = mediaPath(wedding.musicKey);
  const galleryImages = wedding.gallery.filter((image) => Boolean(mediaPath(image.objectKey)));
  const firstEvent = wedding.schedule[0];
  const weddingDate = firstEvent?.startsAt ?? "2027-12-12T04:30:00.000Z";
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
    const scene = document.querySelector<HTMLElement>(".story-scene");
    const vows = document.querySelector<HTMLElement>(".vow-interlude");
    const journey = document.querySelector<HTMLElement>(".schedule-section");
    const venue = document.querySelector<HTMLElement>(".venue-art");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      scene?.style.setProperty("--scene-progress", "1");
      scene?.style.setProperty("--story-shift", "0px");
      scene?.style.setProperty("--arch-left", "0px");
      scene?.style.setProperty("--arch-right", "0px");
      vows?.style.setProperty("--vow-progress", "1");
      vows?.style.setProperty("--vow-reveal", "1");
      journey?.style.setProperty("--journey-progress", "1");
      venue?.style.setProperty("--venue-progress", "1");
      return;
    }

    let frame = 0;
    const update = () => {
      frame = 0;
      if (scene) {
        const bounds = scene.getBoundingClientRect();
        const distance = Math.max(bounds.height * 0.72, 1);
        const progress = Math.min(1, Math.max(0, (window.innerHeight * 0.82 - bounds.top) / distance));
        scene.style.setProperty("--scene-progress", progress.toFixed(3));
        scene.style.setProperty("--story-shift", `${Math.round((1 - progress) * 32)}px`);
        scene.style.setProperty("--arch-left", `${Math.round((progress - 1) * 42)}px`);
        scene.style.setProperty("--arch-right", `${Math.round((1 - progress) * 42)}px`);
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
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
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

  useEffect(() => () => {
    if (openingTimer.current) window.clearTimeout(openingTimer.current);
  }, []);

  useEffect(() => {
    if (opened && openingTimer.current) {
      window.clearTimeout(openingTimer.current);
      openingTimer.current = null;
    }
  }, [opened]);

  useEffect(() => {
    if (!musicPath) return;
    const audio = new Audio(musicPath);
    audio.loop = true;
    audio.volume = 0.45;
    musicRef.current = audio;
    return () => {
      audio.pause();
      musicRef.current = null;
    };
  }, [musicPath]);

  function openInvitation() {
    if (openingPhase !== "sealed" || opened) return;
    window.scrollTo(0, 0);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setOpened(true);
      return;
    }
    setOpeningPhase("flap");
    openingTimer.current = window.setTimeout(() => setOpened(true), 3200);
  }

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
      {!opened && (
        <div
          className={`opening-screen opening-phase-${openingPhase}`}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget && event.animationName === "opening-leave" && openingPhase === "leaving") setOpened(true);
          }}
        >
          <div className="opening-grain" aria-hidden="true" />
          <Image className="opening-bloom opening-bloom-left" src="/art/floral-lilies.webp" width={1200} height={800} alt="" unoptimized priority />
          <Image className="opening-bloom opening-bloom-right" src="/art/floral-jasmine.webp" width={1100} height={733} alt="" unoptimized priority />
          <div className="opening-petals" aria-hidden="true">
            {Array.from({ length: 9 }, (_, index) => <Petal className="opening-petal" key={index} />)}
          </div>
          <div className="opening-stage">
            <p className="opening-overline">{locale === "SI" ? "විශ්වාසයෙන් හා ආදරයෙන්" : "In faith & in love"}</p>
            <h1 className="opening-names">{copy.brideName} <span>&</span> {copy.groomName}</h1>
            <OliveFlourish className="opening-flourish" />
            <p className="opening-date">{dateLabel}</p>
            <div className="opening-envelope" aria-hidden="true">
              <div className="opening-envelope-back" />
              <div
                className="opening-letter"
                onTransitionEnd={(event) => {
                  if (event.target === event.currentTarget && event.propertyName === "transform" && openingPhase === "letter") setOpeningPhase("leaving");
                }}
              >
                <SacredEmblem className="opening-letter-emblem" />
                <span className="opening-letter-line">{labels.together}</span>
                <span className="opening-letter-names">{copy.brideName} <i>&</i> {copy.groomName}</span>
                <span className="opening-letter-date">{dateLabel}</span>
              </div>
              <div className="opening-envelope-front" />
              <div
                className="opening-envelope-flap"
                onTransitionEnd={(event) => {
                  if (event.target === event.currentTarget && event.propertyName === "transform" && openingPhase === "flap") setOpeningPhase("letter");
                }}
              />
              <div className="opening-wax-seal"><SacredEmblem /></div>
            </div>
            <button className="open-button" onClick={openInvitation} disabled={openingPhase !== "sealed"}>
              <span className="open-button-line" aria-hidden="true" />
              {labels.open}
              <span className="open-button-line" aria-hidden="true" />
            </button>
            <p className="opening-note">{guest ? (locale === "SI" ? `ආදරණීය ${guest.guestName}` : `Dear ${guest.guestName}`) : (locale === "SI" ? "අප සමඟ සැමරීමට ආරාධනා කරමු" : "We are so glad you are here")}</p>
          </div>
          <div className="opening-bottom">
            <button className="language-button" onClick={() => setLocale(locale === "EN" ? "SI" : "EN")} aria-label="Change language">
              {locale === "EN" ? "සිංහල" : "English"}
            </button>
          </div>
        </div>
      )}

      <div className={opened ? "invitation-content invitation-content-open" : "invitation-content"} aria-hidden={!opened} inert={!opened}>
        <header className="site-header">
          <a href="#home" className="brand-lockup" aria-label="Back to the invitation cover">
            <SacredEmblem className="brand-mark" />
            <span>{copy.brideName} <i>&</i> {copy.groomName}</span>
          </a>
          <nav className="site-nav" aria-label="Invitation sections">
            <a href="#home">{labels.home}</a>
            <a href="#moments">{labels.moments}</a>
            <a href="#details">{labels.details}</a>
            <a href="#rsvp">{labels.reply}</a>
          </nav>
          <div className="header-actions">
            {musicPath && (
              <button className={musicPlaying ? "music-toggle playing" : "music-toggle"} onClick={toggleMusic} aria-label={musicPlaying ? labels.pause : labels.music}>
                <span className="music-bars" aria-hidden="true"><i /><i /><i /></span>
                <span>{musicPlaying ? labels.pause : labels.music}</span>
              </button>
            )}
            <button className="language-button" onClick={() => setLocale(locale === "EN" ? "SI" : "EN")} aria-label="Change language">
              {locale === "EN" ? "සිං" : "EN"}
            </button>
          </div>
        </header>

        <section className="hero-section" id="home">
          <div className="hero-copy" data-reveal>
            <p className="eyebrow"><span className="eyebrow-dot" />{labels.together}</p>
            {guest && <p className="personal-greeting">{locale === "SI" ? "ආදරණීය" : "Dear"} {guest.guestName}</p>}
            <h1><span className="hero-name hero-name-first">{copy.brideName}</span><span className="name-ampersand">&</span><span className="hero-name hero-name-last">{copy.groomName}</span></h1>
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
          </div>
          <div className="hero-art" data-reveal>
            <span className="hero-light" aria-hidden="true" />
            <Image className="hero-bloom" src="/art/rose-garland.webp" width={2172} height={724} sizes="(max-width: 650px) 95vw, 540px" alt="" aria-hidden="true" />
            <div className="hero-petals" aria-hidden="true">
              {Array.from({ length: 6 }, (_, index) => <Petal className="hero-petal" key={index} />)}
            </div>
            {heroImagePath ? (
              <div className="hero-photo-frame">
                <Image src={heroImagePath} alt={locale === "SI" ? "යුවළගේ ඡායාරූපය" : "The couple"} width={1100} height={1400} unoptimized />
                <span className="photo-corner photo-corner-top" />
                <span className="photo-corner photo-corner-bottom" />
              </div>
            ) : (
              <div className="hero-art-frame">
                <div className="hero-art-caption">{labels.day}</div>
                <Image className="hero-rose-chapel" src="/art/rose-chapel.webp" width={1054} height={1492} sizes="(max-width: 650px) 82vw, 410px" alt={locale === "SI" ? "රතු රෝස මල්වලින් සැරසූ පල්ලියේ පූජාසනය" : "Catholic chapel altar framed by red roses"} />
                <span className="art-stamp" aria-hidden="true">♡</span>
              </div>
            )}
            <span className="hero-side-caption">{dateLabel}</span>
          </div>
          <span className="hero-index" aria-hidden="true">01 <i>—</i> 05</span>
        </section>

        <section className="welcome-section reveal-section" data-reveal>
          <span className="faith-halo" aria-hidden="true" />
          <div className="faith-light" aria-hidden="true">
            {Array.from({ length: 5 }, (_, index) => <span className="faith-light-ray" key={index} />)}
            <span className="faith-light-ring" />
          </div>
          <p className="eyebrow">{copy.faithTitle}</p>
          <SacredEmblem className="faith-mark" />
          {copy.scriptureText && (
            <figure className="scripture">
              <blockquote>“{copy.scriptureText}”</blockquote>
              {copy.scriptureReference && <figcaption>{copy.scriptureReference}</figcaption>}
            </figure>
          )}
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
                <div className="story-book">
                  <div className="story-book-inside">
                    <span className="story-book-cross">✝</span>
                    <span>{copy.brideName} <i>&</i> {copy.groomName}</span>
                  </div>
                  <div className="story-book-cover">
                    <span>{locale === "SI" ? "අපගේ කතාව" : "Our story"}</span>
                    <span className="story-book-seal">✦</span>
                  </div>
                </div>
                <div className="story-arch-stage">
                  <Image className="story-rose-wing story-rose-wing-left" src="/art/rose-story-arch.webp" width={1448} height={1086} sizes="(max-width: 650px) 86vw, 500px" alt="" />
                  <Image className="story-rose-wing story-rose-wing-right" src="/art/rose-story-arch.webp" width={1448} height={1086} sizes="(max-width: 650px) 86vw, 500px" alt="" />
                </div>
                <span className="story-center-cross" aria-hidden="true">✝</span>
                <Petal className="story-floating-petal story-floating-petal-one" />
                <Petal className="story-floating-petal story-floating-petal-two" />
                <Petal className="story-floating-petal story-floating-petal-three" />
              </div>
              <div className="story-body">
                <span className="story-number">01</span>
                <p>{copy.storyBody}</p>
                <OliveFlourish className="story-flower" />
              </div>
            </div>
          </section>
        )}

        <section className="vow-interlude" aria-label={locale === "SI" ? "ඇදහිල්ලෙන් එක්ව" : "United in faith"}>
          <div className="vow-stage">
            <div className="vow-light" aria-hidden="true" />
            <div className="vow-content">
              <SacredEmblem className="vow-emblem" />
              <p className="eyebrow">{locale === "SI" ? "දෙවියන් වහන්සේ ඉදිරියේ" : "Before God and those we love"}</p>
              <h2>{copy.brideName} <span>&</span> {copy.groomName}</h2>
              <p className="vow-date">{dateLabel}</p>
              <OliveFlourish className="vow-flourish" />
            </div>
            <div className="vow-curtain vow-curtain-left" aria-hidden="true"><span className="vow-curtain-rose" /></div>
            <div className="vow-curtain vow-curtain-right" aria-hidden="true"><span className="vow-curtain-rose" /></div>
            <span className="vow-parting-cross" aria-hidden="true">✝</span>
          </div>
        </section>

        <section className="countdown-section reveal-section" data-reveal>
          <p className="eyebrow">{labels.countdown}</p>
          <div className="countdown-date">{dateLabel}</div>
          <Countdown target={weddingDate} locale={locale} />
          <a className="text-link" href="/api/calendar">{labels.saveDate}</a>
        </section>

        <section className="schedule-section reveal-section" id="details" data-reveal>
          <div className="section-heading centered">
            <p className="eyebrow"><span className="eyebrow-dot" />{labels.details}</p>
            <h2>{copy.scheduleTitle}</h2>
            <OliveFlourish className="heading-flourish" />
          </div>
          <Image className="journey-rose-garland" src="/art/rose-garland.webp" width={2172} height={724} sizes="(max-width: 650px) 90vw, 760px" alt="" />
          <div className="schedule-thread" aria-hidden="true"><span /></div>
          <div className="schedule-list">
            <div className="schedule-path" aria-hidden="true"><span className="schedule-path-ink" /><span className="schedule-path-emblem">✝</span></div>
            {wedding.schedule.map((item, index) => {
              const itemCopy = item.translations[locale];
              return (
                <article className="schedule-card" data-reveal key={item.id}>
                  <div className="schedule-card-top">
                    <span className="schedule-index">0{index + 1}</span>
                    <span className="schedule-date">{formatDate(item.startsAt, wedding.timezone, locale === "SI" ? "si" : "en")}</span>
                  </div>
                  <h3>{itemCopy.title}</h3>
                  <p className="schedule-time">{formatTime(item.startsAt, wedding.timezone, locale === "SI" ? "si" : "en")}</p>
                  <p className="schedule-venue">{item.venueName}</p>
                  <p className="schedule-address">{item.address}</p>
                  {itemCopy.description && <p className="schedule-description">{itemCopy.description}</p>}
                  {item.mapsUrl && <a className="text-link" href={item.mapsUrl} target="_blank" rel="noreferrer">{labels.directions}</a>}
                </article>
              );
            })}
          </div>
          {copy.dressCode && <p className="dress-code"><span className="tiny-heart" aria-hidden="true">♡</span>{labels.dress}: {copy.dressCode}</p>}
        </section>

        {galleryImages.length > 0 && (
          <section className="gallery-section reveal-section" id="gallery" data-reveal>
            <div className="section-heading">
              <p className="eyebrow"><span className="eyebrow-dot" />{labels.moments}</p>
              <h2>{copy.galleryTitle}</h2>
            </div>
            <div className="gallery-grid">
              {galleryImages.map((image, index) => (
                <figure className={"gallery-image gallery-image-" + (index % 3)} data-reveal key={image.id}>
                  <Image src={mediaPath(image.objectKey)} alt={locale === "SI" ? image.altSi : image.altEn} width={900} height={1100} unoptimized />
                  {(locale === "SI" ? image.captionSi : image.captionEn) && (
                    <figcaption>{locale === "SI" ? image.captionSi : image.captionEn}</figcaption>
                  )}
                </figure>
              ))}
            </div>
          </section>
        )}

        <section className="venue-section reveal-section" data-reveal>
          <div className="venue-copy">
            <p className="eyebrow"><span className="eyebrow-dot" />{copy.venueTitle}</p>
            <h2>{locale === "SI" ? "අපගේ විශේෂ ස්ථාන" : "Together, in the places we love"}</h2>
            <p>{locale === "SI" ? "අපගේ ආදරණීය මිනිසුන් සමඟ මෙම දිනය බෙදාගන්න." : "We look forward to sharing this day with the people we love most."}</p>
            <div className="venue-list">
              {wedding.schedule.map((item) => (
                <a className="venue-row" key={item.id} href={item.mapsUrl || "#details"} target={item.mapsUrl ? "_blank" : undefined} rel={item.mapsUrl ? "noreferrer" : undefined}>
                  <span className="venue-pin" aria-hidden="true" />
                  <span><strong>{item.venueName}</strong><small>{item.address}</small></span>
                </a>
              ))}
            </div>
          </div>
          <div className="venue-art" aria-hidden="true">
            <div className="venue-circle venue-circle-one" />
            <div className="venue-circle venue-circle-two" />
            <Image className="venue-rose-arch" src="/art/rose-story-arch.webp" width={1448} height={1086} sizes="(max-width: 650px) 85vw, 420px" alt="" />
            <div className="venue-cross">+</div>
            {firstEvent && <span className="venue-reveal-name">{firstEvent.venueName}</span>}
            <span className="venue-door venue-door-left"><span>✝</span></span>
            <span className="venue-door venue-door-right"><span>✝</span></span>
          </div>
        </section>

        <section className="rsvp-section reveal-section" id="rsvp" data-reveal>
          <div className="rsvp-heading">
            <SacredEmblem className="rsvp-flower" />
            <p className="eyebrow">{labels.kindly}</p>
            <h2>{copy.rsvpTitle}</h2>
            <p>{copy.rsvpIntro}</p>
            {wedding.rsvpDeadline && <span className="rsvp-deadline">{labels.deadline} {formatDate(wedding.rsvpDeadline, wedding.timezone, locale === "SI" ? "si" : "en")}</span>}
          </div>
          <div className="rsvp-panel">
            {guest && inviteToken ? (
              <RSVPForm locale={locale} token={inviteToken} guest={guest} />
            ) : (
              <div className="private-rsvp">
                <span className="private-lock" aria-hidden="true">♡</span>
                <p>{labels.privateLink}</p>
              </div>
            )}
          </div>
        </section>

        <footer className="site-footer">
          <p className="eyebrow">{locale === "SI" ? "ආදරයෙන්" : "With love"}</p>
          <p className="footer-names">{copy.brideName} <span>&</span> {copy.groomName}</p>
          <p className="footer-closing">{copy.closingLine}</p>
          <a className="footer-back" href="#home" aria-label="Back to top">↑</a>
        </footer>
      </div>
    </main>
  );
}
