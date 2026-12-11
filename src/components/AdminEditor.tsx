"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { FiHeart, FiDownload, FiPlus, FiTrash2, FiCopy, FiEdit3, FiUsers, FiImage, FiSearch } from "react-icons/fi";
import Link from "next/link";
import type { GuestView, LocaleKey, WeddingCopy, WeddingPageData, WeddingSchedule } from "@/lib/types";
import { dateTimeInput } from "@/lib/time";
import { isMediaObjectKey, mediaPath } from "@/lib/media";
import { MediaUpload } from "@/components/MediaUpload";
import { GuestPhotoAdmin } from "@/components/GuestPhotoAdmin";

type AdminGuest = GuestView & {
  phone: string | null;
  active: boolean;
  rsvpUpdatedAt: string | null;
};

type GuestFilter = "all" | "pending" | "accepted" | "maybe" | "declined" | "disabled" | "rsvp-disabled";

type Props = {
  wedding: WeddingPageData;
  guests: AdminGuest[];
  email: string;
  databaseReady: boolean;
  photoCount: number;
};

async function copyInvitationLink(link: string) {
  try {
    await navigator.clipboard.writeText(link);
    return true;
  } catch {
    window.prompt("Copy this private RSVP invitation link:", link);
    return false;
  }
}

const copyFields: { key: keyof WeddingCopy; label: string; multiline?: boolean }[] = [
  { key: "brideName", label: "Bride's name" },
  { key: "groomName", label: "Groom's name" },
  { key: "familyLine", label: "Family introduction" },
  { key: "invitationLine", label: "Invitation sentence", multiline: true },
  { key: "storyTitle", label: "Story section title" },
  { key: "storyBody", label: "Story and welcome message", multiline: true },
  { key: "faithTitle", label: "Faith section heading" },
  { key: "scriptureReference", label: "Bible passage reference" },
  { key: "scriptureText", label: "Scripture text", multiline: true },
  { key: "scheduleTitle", label: "Wedding day heading" },
  { key: "galleryTitle", label: "Gallery heading" },
  { key: "venueTitle", label: "Venue section heading" },
  { key: "rsvpTitle", label: "RSVP heading" },
  { key: "rsvpIntro", label: "RSVP introduction", multiline: true },
  { key: "rsvpDeadlineLabel", label: "RSVP deadline message" },
  { key: "dressCode", label: "Dress code" },
  { key: "closingLine", label: "Closing message" },
];

function fieldId(prefix: string, key: string) {
  return prefix + "-" + key;
}

function EventEditor({
  item,
  index,
  timezone,
  locale,
  canRemove,
  onChange,
  onRemove,
}: {
  item: WeddingSchedule;
  index: number;
  timezone: string;
  locale: LocaleKey;
  canRemove: boolean;
  onChange: (next: WeddingSchedule) => void;
  onRemove: () => void;
}) {
  const text = item.translations[locale];
  return (
    <article className="admin-event-card">
      <div className="admin-card-heading">
        <h3>Schedule item {String(index + 1).padStart(2, "0")}</h3>
        <button className="admin-text-button danger-text" type="button" onClick={onRemove} disabled={!canRemove}>Remove</button>
      </div>
      <div className="admin-field-grid">
        <label className="admin-field">
          <span>Event title ({locale})</span>
          <input value={text.title} onChange={(event) => onChange({ ...item, translations: { ...item.translations, [locale]: { ...text, title: event.target.value } } })} />
        </label>
        <label className="admin-field">
          <span>Date and time ({timezone})</span>
          <input type="datetime-local" value={item.startsAt} onChange={(event) => onChange({ ...item, startsAt: event.target.value })} />
        </label>
        <label className="admin-field">
          <span>Venue</span>
          <input value={item.venueName} onChange={(event) => onChange({ ...item, venueName: event.target.value })} />
        </label>
        <label className="admin-field">
          <span>Address</span>
          <input value={item.address} onChange={(event) => onChange({ ...item, address: event.target.value })} />
        </label>
        <label className="admin-field admin-field-wide">
          <span>Google Maps link</span>
          <input type="url" value={item.mapsUrl} onChange={(event) => onChange({ ...item, mapsUrl: event.target.value })} placeholder="https://maps.google.com/..." />
        </label>
        <label className="admin-field admin-field-wide">
          <span>Description ({locale})</span>
          <textarea rows={2} value={text.description} onChange={(event) => onChange({ ...item, translations: { ...item.translations, [locale]: { ...text, description: event.target.value } } })} />
        </label>
      </div>
    </article>
  );
}

function GuestRow({ guest, onChanged }: { guest: AdminGuest; onChanged: () => void }) {
  const [guestName, setGuestName] = useState(guest.guestName);
  const [phone, setPhone] = useState(guest.phone ?? "");
  const [maxGuests, setMaxGuests] = useState(guest.maxGuests);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [issuedLink, setIssuedLink] = useState("");
  const [whatsappUrl, setWhatsappUrl] = useState("");

  async function setRsvpEnabled(rsvpEnabled: boolean) {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/admin/guests/" + guest.id, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ rsvpEnabled }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update RSVP access.");
      setNotice(rsvpEnabled ? "RSVP is enabled for this guest." : "RSVP is disabled for this guest.");
      onChanged();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update RSVP access.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteGuest() {
    if (!window.confirm(`Delete ${guest.guestName} and their RSVP and uploaded photos? This cannot be undone.`)) return;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/admin/guests/" + guest.id, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete guest.");
      onChanged();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not delete guest.");
    } finally {
      setBusy(false);
    }
  }

  async function updateGuest() {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/admin/guests/" + guest.id, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ guestName, phone, maxGuests }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save guest.");
      setNotice("Saved");
      onChanged();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save guest.");
    } finally {
      setBusy(false);
    }
  }

  async function changeActive(active: boolean) {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/admin/guests/" + guest.id, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ active }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update invitation.");
      onChanged();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update invitation.");
    } finally {
      setBusy(false);
    }
  }

  async function issueLink() {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/admin/guests/" + guest.id + "/link", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not create a link.");
      setIssuedLink(result.link);
      setWhatsappUrl(result.whatsappUrl);
      setNotice("New link created. The previous link has been disabled.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not create a link.");
    } finally {
      setBusy(false);
    }
  }

  async function copyIssuedLink() {
    if (!issuedLink) return;
    const copied = await copyInvitationLink(issuedLink);
    setNotice(copied ? "Private RSVP link copied." : "Copy the link from the dialog.");
  }

  return (
    <article className={guest.active ? "guest-admin-card" : "guest-admin-card guest-admin-disabled"}>
      <div className="guest-admin-top">
        <div>
          <h3>{guest.guestName}</h3>
          <span className={"rsvp-status status-" + guest.status.toLowerCase()}>{guest.status === "PENDING" ? "Awaiting reply" : guest.status === "ACCEPTED" ? "Accepted" : guest.status === "MAYBE" ? "Maybe" : "Declined"}</span>
          {!guest.active && <span className="disabled-label">Link disabled</span>}
          {guest.active && !guest.rsvpEnabled && <span className="disabled-label">RSVP off</span>}
        </div>
        <span className="guest-heads">{guest.status === "ACCEPTED" ? (guest.attendingCount === null ? "RSVP received" : `${guest.attendingCount} attending`) : guest.status === "MAYBE" ? "Still deciding" : `Up to ${guest.maxGuests} guests`}</span>
      </div>
      <div className="guest-edit-grid">
        <label className="admin-field">
          <span>Name / family</span>
          <input value={guestName} onChange={(event) => setGuestName(event.target.value)} />
        </label>
        <label className="admin-field">
          <span>WhatsApp number</span>
          <input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+94 77 123 4567" />
        </label>
        <label className="admin-field">
          <span>Guest limit</span>
          <input type="number" min={1} max={20} value={maxGuests} onChange={(event) => setMaxGuests(Math.max(1, Math.min(20, Number(event.target.value) || 1)))} />
        </label>
      </div>
      <p className="guest-message">{guest.message ? "“" + guest.message + "”" : "No message included"}</p>
      <div className="guest-admin-actions">
        <button className="admin-inline-button" type="button" onClick={updateGuest} disabled={busy}>Save guest</button>
        <button className="admin-inline-button" type="button" onClick={issueLink} disabled={busy || !guest.active}>Issue new link</button>
        <button className="admin-text-button" type="button" onClick={() => changeActive(!guest.active)} disabled={busy}>{guest.active ? "Disable link" : "Restore link"}</button>
        <label className="guest-rsvp-toggle"><input type="checkbox" checked={guest.rsvpEnabled} onChange={(event) => void setRsvpEnabled(event.target.checked)} disabled={busy || !guest.active} /><span>Allow RSVP</span></label>
        <button className="admin-text-button danger-text" type="button" onClick={() => void deleteGuest()} disabled={busy}><FiTrash2 aria-hidden /> Delete guest</button>
      </div>
      {issuedLink && (
        <div className="issued-link-panel">
          <label className="admin-field">
            <span>Private RSVP link. Issuing another link will disable this one.</span>
            <input readOnly value={issuedLink} onFocus={(event) => event.currentTarget.select()} />
          </label>
          <button className="admin-primary-button compact-button" type="button" onClick={() => void copyIssuedLink()}><FiCopy aria-hidden />Copy link</button>
          <a className="admin-primary-button compact-button" href={whatsappUrl} target="_blank" rel="noreferrer">Open WhatsApp</a>
        </div>
      )}
      {notice && <p className="admin-status-message" role="status">{notice}</p>}
    </article>
  );
}

export function AdminEditor({ wedding, guests: initialGuests, email, databaseReady, photoCount }: Props) {
  const router = useRouter();
  const [section, setSection] = useState<"content" | "guests" | "photos">("content");
  const [activeEditorSection, setActiveEditorSection] = useState("invitation-editor");
  const [locale, setLocale] = useState<LocaleKey>("EN");
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [guests, setGuests] = useState(initialGuests);
  const [guestFilter, setGuestFilter] = useState<GuestFilter>("all");
  const [guestSearch, setGuestSearch] = useState("");
  const [createGuest, setCreateGuest] = useState({ guestName: "", phone: "", maxGuests: 1 });
  const [createdLink, setCreatedLink] = useState("");
  const [createdWhatsapp, setCreatedWhatsapp] = useState("");
  const [createdLinkNotice, setCreatedLinkNotice] = useState("");
  const [guestError, setGuestError] = useState("");
  const [guestBusy, setGuestBusy] = useState(false);
  const [form, setForm] = useState<WeddingPageData>(() => ({
    ...wedding,
    rsvpDeadline: dateTimeInput(wedding.rsvpDeadline, wedding.timezone),
    schedule: wedding.schedule.map((item) => ({ ...item, startsAt: dateTimeInput(item.startsAt, wedding.timezone) })),
  }));

  const accepted = guests.filter((guest) => guest.status === "ACCEPTED").length;
  const maybe = guests.filter((guest) => guest.status === "MAYBE").length;
  const declined = guests.filter((guest) => guest.status === "DECLINED").length;
  const activeInvitations = guests.filter((guest) => guest.active).length;
  const rsvpEnabledInvitations = guests.filter((guest) => guest.active && guest.rsvpEnabled).length;
  const rsvpDisabled = guests.filter((guest) => guest.active && !guest.rsvpEnabled).length;
  const pending = guests.filter((guest) => guest.active && guest.rsvpEnabled && guest.status === "PENDING").length;
  const answeredActive = guests.filter((guest) => guest.active && guest.rsvpEnabled && guest.status !== "PENDING").length;
  const responseRate = rsvpEnabledInvitations ? Math.round(answeredActive / rsvpEnabledInvitations * 100) : 0;
  const attending = guests.reduce((total, guest) => total + (guest.status === "ACCEPTED" ? guest.attendingCount ?? 0 : 0), 0);
  const guestFilterOptions: { key: GuestFilter; label: string; count: number }[] = [
    { key: "all", label: "All invitations", count: guests.length },
    { key: "pending", label: "Awaiting reply", count: pending },
    { key: "accepted", label: "Attending", count: accepted },
    { key: "maybe", label: "Maybe", count: maybe },
    { key: "declined", label: "Declined", count: declined },
    { key: "disabled", label: "Paused", count: guests.length - activeInvitations },
    { key: "rsvp-disabled", label: "RSVP off", count: rsvpDisabled },
  ];
  const normalizedGuestSearch = guestSearch.trim().toLocaleLowerCase();
  const visibleGuests = guests.filter((guest) => {
    const matchesFilter = guestFilter === "all"
      || (guestFilter === "pending" && guest.active && guest.rsvpEnabled && guest.status === "PENDING")
      || (guestFilter === "accepted" && guest.status === "ACCEPTED")
      || (guestFilter === "maybe" && guest.status === "MAYBE")
      || (guestFilter === "declined" && guest.status === "DECLINED")
      || (guestFilter === "disabled" && !guest.active)
      || (guestFilter === "rsvp-disabled" && guest.active && !guest.rsvpEnabled);
    const matchesSearch = !normalizedGuestSearch
      || guest.guestName.toLocaleLowerCase().includes(normalizedGuestSearch)
      || (guest.phone ?? "").includes(normalizedGuestSearch);
    return matchesFilter && matchesSearch;
  });
  const legacyMediaNeedsUpload = form.heroImageNeedsUpload || form.musicNeedsUpload || form.gallery.some((image) => image.needsUpload);
  const galleryMediaMissing = form.gallery.some((image) => !isMediaObjectKey(image.objectKey, "image"));
  const mediaNeedsAttention = legacyMediaNeedsUpload || galleryMediaMissing;

  useEffect(() => {
    const ids = ["invitation-editor", "schedule-editor", "gallery-editor"];
    const targets = ids.map((id) => document.getElementById(id)).filter((node): node is HTMLElement => Boolean(node));
    if (!targets.length) return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActiveEditorSection(visible.target.id);
    }, { rootMargin: "-18% 0px -62% 0px", threshold: [0, 0.15, 0.35] });
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [section]);

  function updateCopy(key: keyof WeddingCopy, value: string) {
    setForm((current) => ({
      ...current,
      translations: { ...current.translations, [locale]: { ...current.translations[locale], [key]: value } },
    }));
  }

  function updateEvent(index: number, next: WeddingSchedule) {
    setForm((current) => ({ ...current, schedule: current.schedule.map((item, itemIndex) => itemIndex === index ? { ...next, sortOrder: index } : item) }));
  }

  function addEvent() {
    const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : "new-" + Date.now();
    const next: WeddingSchedule = {
      id,
      startsAt: "2027-12-12T09:00",
      venueName: "",
      address: "",
      mapsUrl: "",
      sortOrder: form.schedule.length,
      translations: { EN: { title: "", description: "" }, SI: { title: "", description: "" } },
    };
    setForm((current) => ({ ...current, schedule: [...current.schedule, next] }));
  }

  async function saveInvitation() {
    if (mediaNeedsAttention) {
      setStatus(legacyMediaNeedsUpload
        ? "Re-upload or remove each previous media link, and upload an image for every gallery item before saving."
        : "Upload an image for every gallery item or remove it before saving.");
      return;
    }
    setSaving(true);
    setStatus("");
    try {
      const response = await fetch("/api/admin/content", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, schedule: form.schedule.map((item, index) => ({ ...item, sortOrder: index })) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The invitation could not be saved.");
      setStatus("Saved and live. Guests will see this version now.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The invitation could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function reloadGuests() {
    const response = await fetch("/api/admin/guests");
    const result = await response.json();
    if (response.ok) setGuests(result.guests);
  }

  async function addGuest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGuestBusy(true);
    setGuestError("");
    setCreatedLink("");
    setCreatedLinkNotice("");
    try {
      const response = await fetch("/api/admin/guests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(createGuest),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Guest could not be added.");
      setCreatedLink(result.link);
      setCreatedWhatsapp(result.whatsappUrl);
      setCreateGuest({ guestName: "", phone: "", maxGuests: 1 });
      await reloadGuests();
    } catch (error) {
      setGuestError(error instanceof Error ? error.message : "Guest could not be added.");
    } finally {
      setGuestBusy(false);
    }
  }

  async function copyCreatedLink() {
    if (!createdLink) return;
    const copied = await copyInvitationLink(createdLink);
    setCreatedLinkNotice(copied ? "Private RSVP link copied." : "Copy the link from the dialog.");
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <main className="admin-app">
      <header className="admin-header">
        <Link className="admin-brand" href="/">
          <span className="admin-brand-mark">a</span>
          <span>Wedding <i>invitation</i></span>
        </Link>
        <div className="admin-header-right">
          <a className="admin-view-link" href="/" target="_blank" rel="noreferrer">View invitation</a>
          <span className="admin-user">{email}</span>
          <button className="admin-text-button" onClick={signOut}>Sign out</button>
        </div>
      </header>

      <div className="admin-main">
        <div className="admin-page-heading">
          <div>
            <p className="admin-kicker">One day, forever</p>
            <h1>Your wedding</h1>
            <p>Shape your invitation and keep track of the replies.</p>
          </div>
          <span className="admin-live"><i /> Invitation live</span>
        </div>

        {!databaseReady && (
          <div className="admin-notice">
            PostgreSQL is not connected yet. Add DATABASE_URL and apply the database migration before saving invitation details or managing guests.
          </div>
        )}
        {legacyMediaNeedsUpload && (
          <div className="admin-notice" role="status">
            Some saved media links are not private S3 objects. Re-upload them to this app or remove them before saving.
          </div>
        )}
        {!legacyMediaNeedsUpload && galleryMediaMissing && (
          <div className="admin-notice" role="status">
            Upload an image for each gallery item or remove the item before saving.
          </div>
        )}

        <div className="admin-tabs" role="tablist" aria-label="Admin sections">
          <button role="tab" aria-selected={section === "content"} className={`admin-tab admin-tab-content${section === "content" ? " active" : ""}`} onClick={() => setSection("content")}><FiEdit3 aria-hidden />Invitation editor</button>
          <button role="tab" aria-selected={section === "guests"} className={`admin-tab admin-tab-guests${section === "guests" ? " active" : ""}`} onClick={() => setSection("guests")}><FiUsers aria-hidden />Guests & RSVP <span>{guests.length}</span></button>
          <button role="tab" aria-selected={section === "photos"} className={`admin-tab admin-tab-photos${section === "photos" ? " active" : ""}`} onClick={() => setSection("photos")}><FiImage aria-hidden />Guest photos <span>{photoCount}</span></button>
        </div>

        {section === "content" ? (
          <div className="admin-editor-layout">
            <aside className="admin-editor-sidebar">
              <p className="admin-kicker">Edit sections</p>
              <button className={activeEditorSection === "invitation-editor" ? "sidebar-current" : "sidebar-nav-item"} aria-current={activeEditorSection === "invitation-editor" ? "location" : undefined} onClick={() => document.getElementById("invitation-editor")?.scrollIntoView({ behavior: "smooth", block: "start" })}><span>01</span> Invitation details</button>
              <button className={activeEditorSection === "schedule-editor" ? "sidebar-current" : "sidebar-nav-item"} aria-current={activeEditorSection === "schedule-editor" ? "location" : undefined} onClick={() => document.getElementById("schedule-editor")?.scrollIntoView({ behavior: "smooth", block: "start" })}><span>02</span> Wedding schedule</button>
              <button className={activeEditorSection === "gallery-editor" ? "sidebar-current" : "sidebar-nav-item"} aria-current={activeEditorSection === "gallery-editor" ? "location" : undefined} onClick={() => document.getElementById("gallery-editor")?.scrollIntoView({ behavior: "smooth", block: "start" })}><span>03</span> Photos & music</button>
              <div className="admin-sidebar-tip"><FiHeart aria-hidden /><p>Changes go live when you save. Preview your invitation before sharing.</p></div>
            </aside>

            <section className="admin-editor-content">
              <div className="admin-editor-titlebar">
                <div>
                  <h2>Invitation details</h2>
                  <p>Keep the story, faith and celebration in your own words.</p>
                </div>
                <div className="admin-locale-switch">
                  <button className={locale === "EN" ? "selected" : ""} onClick={() => setLocale("EN")}>English</button>
                  <button className={locale === "SI" ? "selected" : ""} onClick={() => setLocale("SI")}>සිංහල</button>
                </div>
              </div>

              <div className="admin-panel admin-panel-copy" id="invitation-editor">
                <div className="admin-panel-heading"><span>01</span><div><h3>Words for your day</h3><p>These details appear on the public invitation.</p></div></div>
                <div className="admin-field-grid">
                  {copyFields.map(({ key, label, multiline }) => (
                    <label className={"admin-field " + (multiline ? "admin-field-wide" : "")} htmlFor={fieldId("copy", key)} key={key}>
                      <span>{label} <small>{locale}</small></span>
                      {multiline ? (
                        <textarea id={fieldId("copy", key)} rows={key === "storyBody" || key === "rsvpIntro" ? 3 : 2} value={form.translations[locale][key]} onChange={(event) => updateCopy(key, event.target.value)} />
                      ) : (
                        <input id={fieldId("copy", key)} value={form.translations[locale][key]} onChange={(event) => updateCopy(key, event.target.value)} />
                      )}
                    </label>
                  ))}
                </div>
              </div>

              <div className="admin-panel admin-panel-schedule" id="schedule-editor">
                <div className="admin-panel-heading"><span>02</span><div><h3>Wedding schedule</h3><p>Add the Nuptial Mass, reception and any other moments guests need to know.</p></div></div>
                <label className="admin-field admin-timezone-field">
                  <span>Wedding timezone</span>
                  <input value={form.timezone} onChange={(event) => setForm((current) => ({ ...current, timezone: event.target.value }))} placeholder="Asia/Colombo" />
                  <small>Use an IANA name, such as Asia/Colombo.</small>
                </label>
                <div className="admin-events">
                  {form.schedule.map((item, index) => (
                    <EventEditor
                      key={item.id}
                      item={item}
                      index={index}
                      timezone={form.timezone}
                      locale={locale}
                      canRemove={form.schedule.length > 1}
                      onChange={(next) => updateEvent(index, next)}
                      onRemove={() => setForm((current) => ({ ...current, schedule: current.schedule.filter((_, itemIndex) => itemIndex !== index) }))}
                    />
                  ))}
                </div>
                <button className="admin-add-button" type="button" onClick={addEvent}><FiPlus aria-hidden /> Add a schedule item</button>
              </div>

              <div className="admin-panel admin-panel-media" id="gallery-editor">
                <div className="admin-panel-heading"><span>03</span><div><h3>Opening film, stage art, photos & music</h3><p>Uploads stay in your private bucket and guests load them through this invitation.</p></div></div>
                <div className="admin-field-grid"><label className="admin-field admin-field-wide admin-checkbox-field"><span><input type="checkbox" checked={form.showFaithNote} onChange={(event) => setForm((current) => ({ ...current, showFaithNote: event.target.checked }))} /> Show scripture with ceremony details</span></label>
                  {(["Portrait", "Landscape"] as const).map((orientation) => {
                    const stageKey = `${orientation === "Portrait" ? "couplePortrait" : "coupleLandscape"}PosterKey` as const;
                    return <div className="admin-field admin-field-wide" key={stageKey}>
                      <strong>Couple stage artwork — {orientation === "Portrait" ? "Mobile portrait" : "Desktop landscape"}</strong>
                      <small>Optional still stage backdrop. The illustrated couple stay layered in front and move gently with the scroll; the stage uses no video.</small>
                      <div className="admin-media-preview" style={{ width: 180, height: 120, background: "#f8f3f0" }}>
                        <Image src={mediaPath(form[stageKey]) || "/art/story/wedding-stage.webp"} width={180} height={120} alt="Wedding stage artwork preview" sizes="180px" unoptimized style={{ objectFit: "contain" }} />
                      </div>
                      <div className="upload-row"><MediaUpload type="image" onUploaded={(key) => setForm((current) => ({ ...current, [stageKey]: key }))} />
                      {form[stageKey] && <button type="button" onClick={() => setForm((current) => ({ ...current, [stageKey]: "" }))}>Use default stage artwork</button>}</div>
                    </div>;
                  })}
                  {(["Portrait", "Landscape"] as const).map((orientation) => {
                    const videoKey = `opening${orientation}VideoKey` as const;
                    const posterKey = `opening${orientation}PosterKey` as const;
                    const defaultVideo = `/api/films/opening-${orientation === "Portrait" ? "portrait-mobile" : "landscape"}`;
                    const defaultPoster = `/art/films/opening-${orientation.toLowerCase()}.webp`;
                    return <div className="admin-field admin-field-wide" key={videoKey}>
                      <strong>Opening film — {orientation === "Portrait" ? "Mobile portrait" : "Desktop landscape"}</strong>
                      <small>This silent film plays when the envelope opens. H.264 MP4, up to 15 MB.</small>
                      <video style={{ width: "100%", maxHeight: 240 }} controls preload="none" src={mediaPath(form[videoKey]) || defaultVideo} poster={mediaPath(form[posterKey]) || defaultPoster} />
                      <div className="upload-row"><MediaUpload type="video" onUploaded={(key) => setForm((current) => ({ ...current, [videoKey]: key }))} />
                      {form[videoKey] && <button type="button" onClick={() => setForm((current) => ({ ...current, [videoKey]: "" }))}>Use default film</button>}</div>
                      {form[posterKey] && <Image src={mediaPath(form[posterKey])} width={180} height={120} alt="Opening film poster" sizes="180px" unoptimized style={{ objectFit: "contain" }} />}
                      <div className="upload-row"><MediaUpload type="image" onUploaded={(key) => setForm((current) => ({ ...current, [posterKey]: key }))} />
                      {form[posterKey] && <button type="button" onClick={() => setForm((current) => ({ ...current, [posterKey]: "" }))}>Use default poster</button>}</div>
                    </div>;
                  })}

                  <label className="admin-field accent-picker-field">
                    <span>Small accent detail</span>
                    <span className="accent-picker-wrap">
                      <input type="color" value={form.accentColor} onChange={(event) => setForm((current) => ({ ...current, accentColor: event.target.value }))} />
                      <small>{form.accentColor} · kept to fine details</small>
                    </span>
                  </label>
                  <div className="admin-field admin-field-wide">
                    <span>Cover photo</span>
                    <div className="admin-media-control">
                      {mediaPath(form.heroImageKey) ? <div className="admin-media-preview"><Image src={mediaPath(form.heroImageKey)} alt="Cover photo preview" width={180} height={130} sizes="180px" quality={92} /></div> : <small>No cover photo uploaded.</small>}
                      <div className="upload-row">
                        <MediaUpload type="image" onUploaded={(objectKey) => setForm((current) => ({ ...current, heroImageKey: objectKey, heroImageNeedsUpload: false }))} />
                        {(form.heroImageKey || form.heroImageNeedsUpload) && <button className="admin-text-button danger-text" type="button" onClick={() => setForm((current) => ({ ...current, heroImageKey: "", heroImageNeedsUpload: false }))}>Remove photo</button>}
                      </div>
                      {form.heroImageNeedsUpload && <small className="admin-error">This previous media URL must be uploaded again.</small>}
                    </div>
                  </div>
                  <div className="admin-field admin-field-wide">
                    <span>Background song</span>
                    <div className="admin-media-control">
                      {mediaPath(form.musicKey) ? <audio controls preload="none" src={mediaPath(form.musicKey)}>Your browser does not support audio playback.</audio> : <small>No song uploaded.</small>}
                      <div className="upload-row">
                        <MediaUpload type="audio" onUploaded={(objectKey) => setForm((current) => ({ ...current, musicKey: objectKey, musicNeedsUpload: false }))} />
                        {(form.musicKey || form.musicNeedsUpload) && <button className="admin-text-button danger-text" type="button" onClick={() => setForm((current) => ({ ...current, musicKey: "", musicNeedsUpload: false }))}>Remove song</button>}
                      </div>
                      {form.musicNeedsUpload && <small className="admin-error">This previous media URL must be uploaded again.</small>}
                    </div>
                    <small>Guests start the music themselves; it never plays automatically.</small>
                  </div>
                  <label className="admin-field">
                    <span>RSVP deadline ({form.timezone})</span>
                    <input type="datetime-local" value={form.rsvpDeadline} onChange={(event) => setForm((current) => ({ ...current, rsvpDeadline: event.target.value }))} />
                  </label>
                </div>
                <div className="admin-gallery-list">
                  {form.gallery.map((image, index) => (
                    <article className="admin-gallery-row" key={image.id}>
                      <div className="gallery-thumb">{mediaPath(image.objectKey) && <Image src={mediaPath(image.objectKey)} alt="" width={100} height={100} sizes="100px" quality={92} />}</div>
                      <div className="admin-gallery-fields">
                        <div className="admin-field-grid">
                          <div className="admin-field admin-field-wide"><span>Private S3 image</span><div className="upload-row"><MediaUpload type="image" onUploaded={(objectKey) => setForm((current) => ({ ...current, gallery: current.gallery.map((item, itemIndex) => itemIndex === index ? { ...item, objectKey, needsUpload: false } : item) }))} />{image.needsUpload && <small className="admin-error">Upload this image again.</small>}</div></div>
                          <label className="admin-field"><span>Alt text (English)</span><input value={image.altEn} onChange={(event) => setForm((current) => ({ ...current, gallery: current.gallery.map((item, itemIndex) => itemIndex === index ? { ...item, altEn: event.target.value } : item) }))} /></label>
                          <label className="admin-field"><span>Alt text (Sinhala)</span><input value={image.altSi} onChange={(event) => setForm((current) => ({ ...current, gallery: current.gallery.map((item, itemIndex) => itemIndex === index ? { ...item, altSi: event.target.value } : item) }))} /></label>
                          <label className="admin-field"><span>Caption (English)</span><input value={image.captionEn} onChange={(event) => setForm((current) => ({ ...current, gallery: current.gallery.map((item, itemIndex) => itemIndex === index ? { ...item, captionEn: event.target.value } : item) }))} /></label>
                          <label className="admin-field"><span>Caption (Sinhala)</span><input value={image.captionSi} onChange={(event) => setForm((current) => ({ ...current, gallery: current.gallery.map((item, itemIndex) => itemIndex === index ? { ...item, captionSi: event.target.value } : item) }))} /></label>
                        </div>
                      </div>
                      <button className="admin-text-button danger-text" type="button" onClick={() => setForm((current) => ({ ...current, gallery: current.gallery.filter((_, itemIndex) => itemIndex !== index) }))}>Remove</button>
                    </article>
                  ))}
                </div>
                <button className="admin-add-button" type="button" onClick={() => setForm((current) => ({
                  ...current,
                  gallery: [...current.gallery, { id: "new-" + Date.now(), objectKey: "", needsUpload: false, altEn: "", altSi: "", captionEn: "", captionSi: "", sortOrder: current.gallery.length }],
                }))}><FiPlus aria-hidden /> Add a gallery photo</button>
              </div>

              <div className="admin-savebar">
                <span className={status.includes("Saved") ? "save-success" : "save-message"} role="status">{status || "Your invitation is ready to update."}</span>
                <button className="admin-primary-button" type="button" onClick={saveInvitation} disabled={saving || !databaseReady}>{saving ? "Saving…" : "Save & publish"}</button>
              </div>
            </section>
          </div>
        ) : section === "guests" ? (
          <section className="guest-management">
            <div className="rsvp-dashboard-layout">
              <aside className="rsvp-dashboard-sidebar">
                <div className="guest-overview">
                  <article className="metric-invitations"><span>Invitations sent</span><strong>{activeInvitations}</strong><small>{guests.length - activeInvitations} paused · {guests.length} total</small></article>
                  <article className="metric-attending"><span>Guests attending</span><strong>{attending}</strong><small>{accepted} {accepted === 1 ? "invitation accepted" : "invitations accepted"}</small></article>
                  <article className="metric-pending"><span>Awaiting reply</span><strong>{pending}</strong><small>active invitations still open</small></article>
                  <article className="metric-maybe"><span>Still deciding</span><strong>{maybe}</strong><small>{maybe === 1 ? "maybe response" : "maybe responses"}</small></article>
                  <article className="metric-declined"><span>Unable to attend</span><strong>{declined}</strong><small>{declined === 1 ? "invitation declined" : "invitations declined"}</small></article>
                  <a className="guest-export" href="/api/admin/export"><FiDownload aria-hidden /><strong>Download RSVPs</strong><small>Full guest response list</small></a>
                </div>
                <div className="rsvp-response-summary">
                  <div><strong>{responseRate}%</strong><span>of RSVP-enabled invitations have replied</span><small>{rsvpEnabledInvitations ? `${answeredActive} of ${rsvpEnabledInvitations} answered` : "No active RSVP links yet"}</small></div>
                  <div className="rsvp-response-track" role="progressbar" aria-label="RSVP response rate" aria-valuemin={0} aria-valuemax={100} aria-valuenow={responseRate}><span style={{ width: `${responseRate}%` }} /></div>
                </div>
                <form className="add-guest-form" onSubmit={addGuest}>
                  <div className="admin-panel-heading"><FiPlus aria-hidden /><div><h3>Add an invitation</h3><p>A new link is created once; copy it or share through WhatsApp.</p></div></div>
                  <div className="add-guest-fields">
                    <label className="admin-field"><span>Guest name / family</span><input required value={createGuest.guestName} onChange={(event) => setCreateGuest((current) => ({ ...current, guestName: event.target.value }))} placeholder="e.g. The Silva family" /></label>
                    <label className="admin-field"><span>WhatsApp number</span><input type="tel" value={createGuest.phone} onChange={(event) => setCreateGuest((current) => ({ ...current, phone: event.target.value }))} placeholder="+94 77 123 4567" /></label>
                    <label className="admin-field"><span>Guest limit</span><input type="number" min={1} max={20} required value={createGuest.maxGuests} onChange={(event) => setCreateGuest((current) => ({ ...current, maxGuests: Math.max(1, Math.min(20, Number(event.target.value) || 1)) }))} /></label>
                    <button className="admin-primary-button" disabled={guestBusy || !databaseReady}>{guestBusy ? "Adding…" : "Add guest"}</button>
                  </div>
                  {guestError && <p className="admin-error" role="alert">{guestError}</p>}
                  {createdLink && <div className="issued-link-panel new-guest-link"><label className="admin-field"><span>Private RSVP invitation link</span><input readOnly value={createdLink} onFocus={(event) => event.currentTarget.select()} /></label><button className="admin-primary-button compact-button" type="button" onClick={() => void copyCreatedLink()}><FiCopy aria-hidden />Copy link</button><a className="admin-primary-button compact-button" href={createdWhatsapp} target="_blank" rel="noreferrer">Open WhatsApp</a>{createdLinkNotice && <span className="admin-status-message" role="status">{createdLinkNotice}</span>}</div>}
                </form>
              </aside>
              <div className="rsvp-dashboard-reservations">
                <div className="guest-management-heading">
                  <div><h2>Guest reservations</h2><p>Find each guest or family, review their reply, and manage their private RSVP link.</p></div>
                </div>
                <div className="guest-list-toolbar">
                  <div className="guest-list-heading"><h3>Reservations <span>{visibleGuests.length}</span></h3><p>Showing {visibleGuests.length} of {guests.length} invitations</p></div>
                  <label className="guest-search"><FiSearch aria-hidden /><input aria-label="Search guests by name or phone" value={guestSearch} onChange={(event) => setGuestSearch(event.target.value)} placeholder="Search name or phone" /></label>
                </div>
                <div className="guest-filter-list" role="group" aria-label="Filter guest reservations">
                  {guestFilterOptions.map((filter) => <button key={filter.key} type="button" className={`guest-filter filter-${filter.key}${guestFilter === filter.key ? " selected" : ""}`} aria-pressed={guestFilter === filter.key} onClick={() => setGuestFilter(filter.key)}>{filter.label}<span>{filter.count}</span></button>)}
                </div>
                <div className="guest-list">
                  {guests.length === 0 ? (
                    <div className="guest-empty"><FiHeart aria-hidden /><h3>Your guest list begins here</h3><p>Add a name above to create the first private invitation link.</p></div>
                  ) : visibleGuests.length ? visibleGuests.map((guest) => <GuestRow key={guest.id} guest={guest} onChanged={reloadGuests} />) : (
                    <div className="guest-empty guest-empty-filter"><FiSearch aria-hidden /><h3>No matching invitations</h3><p>Try another search or select a different RSVP status.</p></div>
                  )}
                </div>
              </div>
            </div>
          </section>
        ) : (
          <GuestPhotoAdmin />
        )}
      </div>
    </main>
  );
}
