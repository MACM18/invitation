"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { FiCheckCircle, FiMinus, FiPlus } from "react-icons/fi";
import type { GuestView, LocaleKey, WeddingPageData } from "@/lib/types";
import { formatDate, formatTime } from "@/lib/time";
import { isRsvpClosed } from "@/lib/rsvp";

type ResponseStatus = "ACCEPTED" | "MAYBE" | "DECLINED";
type SavedResponse = { status: ResponseStatus; count: number };
type Props = {
  locale: LocaleKey;
  token: string;
  guest: GuestView;
  deadline: string;
  rsvpEnabled?: boolean;
  onSubmitted?: (response: { status: ResponseStatus; count: number; message: string }) => void;
};

const labels = {
  EN: {
    attendance: "Will you be joining us?",
    accept: "Joyfully accept",
    maybe: "I’m not sure yet",
    decline: "Regretfully decline",
    guests: "Guests attending",
    note: "A note for the couple (optional)",
    notePlaceholder: "A message, dietary needs, or anything we should know…",
    send: "Send my reply",
    saving: "Sending...",
    success: "Your reply has been received. Thank you.",
    notResponded: "Your reply has not been recorded yet.",
    accepted: "You have joyfully accepted.",
    maybeSaved: "You let us know you are still deciding.",
    declined: "You have let us know you cannot attend.",
    update: "You can update your reply below.",
    deadline: "Replies and changes close",
    closed: "The RSVP period has closed. Please contact the couple if you need to update your plans.",
    unavailable: "RSVP is unavailable for this invitation. Your saved reply is shown below.",
    invited: "invited",
  },
  SI: {
    attendance: "ඔබ අප සමඟ එක්වනවාද?",
    accept: "සතුටින් පැමිණෙමි",
    maybe: "තවම තීරණය කර නැත",
    decline: "පැමිණිය නොහැක",
    guests: "පැමිණෙන අමුත්තන්",
    note: "යුවළට පණිවිඩයක් (අත්‍යවශ්‍ය නැත)",
    notePlaceholder: "පණිවිඩයක් ලියන්න...",
    send: "මගේ පිළිතුර යවන්න",
    saving: "යවමින්...",
    success: "ඔබගේ පිළිතුර ලැබුණි. ස්තුතියි.",
    notResponded: "ඔබගේ පිළිතුර තවම සටහන් කර නැත.",
    accepted: "ඔබ සතුටින් පැමිණෙන බව පිළිගෙන ඇත.",
    maybeSaved: "ඔබ තවම තීරණය කරමින් සිටින බව අපට දන්වා ඇත.",
    declined: "ඔබට පැමිණිය නොහැකි බව අපට දන්වා ඇත.",
    update: "පහතින් ඔබගේ පිළිතුර වෙනස් කළ හැක.",
    deadline: "පිළිතුරු සහ වෙනස්කම් අවසන් වන්නේ",
    closed: "පිළිතුරු භාරගැනීම අවසන්. සැලසුම් වෙනස් කිරීමට යුවළ අමතන්න.",
    unavailable: "මෙම ආරාධනය සඳහා පිළිතුරු ලබාගැනීම අක්‍රියයි. ඔබගේ සුරැකි පිළිතුර පහතින් ඇත.",
    invited: "ආරාධිතයි",
  },
} as const;

export function RSVPForm({ locale, token, guest, deadline, rsvpEnabled = true, onSubmitted }: Props) {
  const copy = labels[locale];
  const [status, setStatus] = useState<ResponseStatus>(guest.status === "PENDING" ? "ACCEPTED" : guest.status);
  const [count, setCount] = useState(Math.max(1, Math.min(guest.maxGuests, guest.attendingCount || 1)));
  const [message, setMessage] = useState(guest.message);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [saved, setSaved] = useState<SavedResponse | null>(guest.status === "PENDING" ? null : { status: guest.status, count: guest.attendingCount ?? 0 });
  const [closed, setClosed] = useState(!rsvpEnabled || isRsvpClosed(deadline));

  useEffect(() => {
    const update = () => setClosed(!rsvpEnabled || isRsvpClosed(deadline));
    update();
    const timer = window.setInterval(update, 15_000);
    return () => window.clearInterval(timer);
  }, [deadline, rsvpEnabled]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (closed || busy) return;
    setBusy(true);
    setFeedback("");
    try {
      const attendingCount = status === "ACCEPTED" ? count : 0;
      const response = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, status, attendingCount, message }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Your reply could not be saved.");
      const responseState = { status, count: attendingCount };
      setSaved(responseState);
      setFeedback(copy.success);
      onSubmitted?.({ ...responseState, message });
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Your reply could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="rsvp-form" onSubmit={submit}>
      <p className="guest-name">{guest.guestName}</p>
      {saved && <div className="rsvp-confirmation" role="status">
        <FiCheckCircle aria-hidden />
        <div><strong>{locale === "SI" ? "ඔබගේ පිළිතුර සටහන් කර ඇත" : "Your reply is saved"}</strong>
          <p>{saved.status === "ACCEPTED" ? `${copy.accepted} ${saved.count} ${locale === "SI" ? "දෙනෙක් පැමිණේ." : saved.count === 1 ? "guest attending." : "guests attending."}` : saved.status === "MAYBE" ? copy.maybeSaved : copy.declined}</p>
          <small>{closed ? (rsvpEnabled ? copy.closed : copy.unavailable) : copy.update}</small>
        </div>
      </div>}
      {!closed && <fieldset className="rsvp-fields" disabled={busy}>
        <fieldset className="attendance-choice">
          <legend>{copy.attendance}</legend>
          {(["ACCEPTED", "MAYBE", "DECLINED"] as const).map((value) => {
            const text = value === "ACCEPTED" ? copy.accept : value === "MAYBE" ? copy.maybe : copy.decline;
            return <label className={status === value ? "choice selected" : "choice"} key={value}>
              <input type="radio" name="attendance" checked={status === value} onChange={() => setStatus(value)} />
              <span className="choice-check" aria-hidden="true" />
              {text}
            </label>;
          })}
        </fieldset>
        {status === "ACCEPTED" && (
          <label className="field-label">
            {copy.guests}
            <span className="stepper">
              <button type="button" aria-label="Remove one guest" disabled={count <= 1} onClick={() => setCount((value) => Math.max(1, value - 1))}><FiMinus /></button>
              <input aria-label={copy.guests} type="number" min={1} max={guest.maxGuests} value={Math.min(count, guest.maxGuests)} onChange={(event) => setCount(Math.max(1, Math.min(guest.maxGuests, Number(event.target.value) || 1)))} />
              <button type="button" aria-label="Add one guest" disabled={count >= guest.maxGuests} onClick={() => setCount((value) => Math.min(guest.maxGuests, value + 1))}><FiPlus /></button>
            </span>
            <span className="field-help">{guest.maxGuests} {copy.invited}</span>
          </label>
        )}
        <label className="field-label">
          {copy.note}
          <textarea maxLength={500} rows={3} value={message} placeholder={copy.notePlaceholder} onChange={(event) => setMessage(event.target.value)} />
        </label>
        <button className="button button-outline" type="submit" disabled={busy}>
          {busy ? copy.saving : copy.send}
        </button>
      </fieldset>}
      {closed && !saved && <p className="reply-closed" role="status">{rsvpEnabled ? copy.closed : copy.unavailable}</p>}
      <p className={feedback ? "form-feedback" : "form-feedback empty"} role="status">
        {feedback || (!saved && !closed ? copy.notResponded : "")}
      </p>
    </form>
  );
}

type GuestRSVPPageProps = {
  wedding: WeddingPageData;
  guest: GuestView;
  token: string;
  deadline: string;
  isOpen: boolean;
  onSubmitted: (response: { status: ResponseStatus; count: number; message: string }) => void;
  onLocaleChange: (locale: LocaleKey) => void;
  onViewInvitation: () => void;
};

export function GuestRSVPPage({ wedding, guest, token, deadline, isOpen, onSubmitted, onLocaleChange, onViewInvitation }: GuestRSVPPageProps) {
  const [locale, setLocale] = useState<LocaleKey>("EN");
  const copy = wedding.translations[locale];
  const language = labels[locale];
  const firstEvent = wedding.schedule[0];
  const eventDate = firstEvent?.startsAt;

  useEffect(() => {
    document.documentElement.lang = locale === "SI" ? "si" : "en";
  }, [locale]);

  return (
    <main className="guest-rsvp-page" style={{ "--rose": wedding.accentColor } as React.CSSProperties}>
      <header className="guest-rsvp-topbar">
        <p>{locale === "SI" ? "පුද්ගලික ආරාධනය" : "A personal invitation"}</p>
        <button className="language-button" onClick={() => { const nextLocale = locale === "EN" ? "SI" : "EN"; setLocale(nextLocale); onLocaleChange(nextLocale); }} aria-label="Change language">{locale === "EN" ? "සිං" : "EN"}</button>
      </header>
      <div className="guest-rsvp-card">
        <div className="guest-rsvp-ornament" aria-hidden="true">
          <span />
          <Image src="/art/rose-heart.webp" width={1312} height={1199} quality={92} sizes="48px" alt="" />
          <span />
        </div>
        <p className="eyebrow">{copy.familyLine}</p>
        <p className="guest-rsvp-greeting">{locale === "SI" ? "ආදරණීය" : "Dear"} {guest.guestName},</p>
        <h1>{wedding.translations[locale].groomName} <span>&</span> {wedding.translations[locale].brideName}</h1>
        <p className="guest-rsvp-intro">{locale === "SI" ? "අපගේ විවාහ දිනය සැමරීමට ඔබට ආදරයෙන් ආරාධනා කරමු." : "We would love to celebrate our wedding day with you."}</p>
        {firstEvent && <div className="guest-rsvp-event">
          <strong>{formatDate(firstEvent.startsAt, wedding.timezone, locale === "SI" ? "si" : "en")}</strong>
          <span>{formatTime(firstEvent.startsAt, wedding.timezone, locale === "SI" ? "si" : "en")}</span>
          <span>{firstEvent.venueName}</span>
          <small>{firstEvent.address}</small>
        </div>}
        {deadline && <p className="guest-rsvp-deadline">{language.deadline} {formatDate(deadline, wedding.timezone, locale === "SI" ? "si" : "en")} · {formatTime(deadline, wedding.timezone, locale === "SI" ? "si" : "en")}</p>}
        {isOpen && guest.rsvpEnabled
          ? <div className="guest-rsvp-form-panel"><RSVPForm locale={locale} token={token} guest={guest} deadline={deadline} onSubmitted={onSubmitted} /></div>
          : <div className="guest-rsvp-closed"><p>{language.closed}</p><button className="button" type="button" onClick={onViewInvitation}>{locale === "SI" ? "ආරාධනය බලන්න" : "View the invitation"}</button></div>}
        {!eventDate && <p className="guest-rsvp-event-missing">{copy.rsvpIntro}</p>}
      </div>
      <footer className="guest-rsvp-footer">{locale === "SI" ? "ආදරයෙන් ආරාධනා කරමු" : "With love, and looking forward to celebrating together"}</footer>
    </main>
  );
}

export type { ResponseStatus };
