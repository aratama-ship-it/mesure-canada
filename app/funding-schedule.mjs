const formatters = new Map();

export function localMinute(date, timeZone) {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    formatters.set(timeZone, formatter);
  }
  const { year, month, day, hour, minute } = Object.fromEntries(
    formatter.formatToParts(date).map(({ type, value }) => [type, value]),
  );
  return `${year.padStart(4, "0")}-${month}-${day}T${hour}:${minute}`;
}

export function fundingAt(record, minute) {
  if (!record.afterDeadline) return record;

  const closingTime = record.deadlineTime ?? "23:59";
  let round = record;
  for (const step of record.afterDeadline) {
    if (!round.deadlineDate || minute <= `${round.deadlineDate}T${closingTime}`) break;
    round = step;
  }
  if (round === record) return record;

  return {
    ...record,
    deadline: round.deadline,
    deadlineDate: round.deadlineDate ?? null,
    availability: round.availability,
  };
}

export function currentFunding(record, now = new Date()) {
  if (!record.afterDeadline) return record;
  return fundingAt(record, localMinute(now, record.deadlineTimeZone));
}
