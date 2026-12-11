const RSVP_CHANGE_WINDOW_MS = 48 * 60 * 60 * 1000;

export function getEffectiveRsvpDeadline(
  configuredDeadline: Date | string | null | undefined,
  firstEventStartsAt: Date | string | null | undefined,
): Date | null {
  const candidates: Date[] = [];

  if (configuredDeadline) {
    const configured = configuredDeadline instanceof Date ? configuredDeadline : new Date(configuredDeadline);
    if (Number.isFinite(configured.getTime())) candidates.push(configured);
  }

  if (firstEventStartsAt) {
    const eventStart = firstEventStartsAt instanceof Date ? firstEventStartsAt : new Date(firstEventStartsAt);
    if (Number.isFinite(eventStart.getTime())) candidates.push(new Date(eventStart.getTime() - RSVP_CHANGE_WINDOW_MS));
  }

  return candidates.length ? new Date(Math.min(...candidates.map((date) => date.getTime()))) : null;
}

export function isRsvpClosed(deadline: Date | string | null | undefined, now = Date.now()) {
  if (!deadline) return false;
  const timestamp = deadline instanceof Date ? deadline.getTime() : new Date(deadline).getTime();
  return Number.isFinite(timestamp) && now >= timestamp;
}
