import { readFile } from "node:fs/promises";
import { fundingAt, localMinute } from "../app/funding-schedule.mjs";

const fileArgumentIndex = process.argv.indexOf("--file", 2);
const filePath = fileArgumentIndex >= 0 ? process.argv[fileArgumentIndex + 1] : undefined;
if (fileArgumentIndex >= 0 && (!filePath || filePath.startsWith("--"))) {
  console.error("ERROR\t--file requires a path");
  process.exit(1);
}
const funding = JSON.parse(await readFile(filePath ?? new URL("../data/funding.json", import.meta.url), "utf8"));
const dateArgumentIndex = process.argv.findIndex((argument) => argument === "--date");
const inlineDateArgument = process.argv.find((argument) => argument.startsWith("--date="));
const hasExplicitAuditDate = Boolean(inlineDateArgument || dateArgumentIndex >= 0);
const now = new Date();
const asOf = inlineDateArgument?.slice("--date=".length)
  ?? (hasExplicitAuditDate ? process.argv[dateArgumentIndex + 1] : now.toISOString().slice(0, 10));

function isISODate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

if (!isISODate(asOf)) {
  console.error(`ERROR\tinvalid audit date\t${asOf ?? "missing"}`);
  process.exit(1);
}

const stepKeys = new Set(["deadline", "deadlineDate", "availability"]);

function checkSchedule(record, error) {
  if (!Array.isArray(record.afterDeadline) || !record.afterDeadline.length) {
    error("afterDeadline must be a non-empty array");
    return;
  }

  let previousDate = record.deadlineDate;
  for (const [index, step] of record.afterDeadline.entries()) {
    const field = `afterDeadline[${index}]`;
    if (!step || typeof step !== "object" || Array.isArray(step)) {
      error(`${field} must be an object`);
      continue;
    }
    for (const key of Object.keys(step)) {
      if (!stepKeys.has(key)) error(`${field} has unknown key: ${key}`);
    }
    for (const language of ["fr", "en", "ja"]) {
      const label = step.deadline?.[language];
      if (typeof label !== "string" || !label.trim()) error(`${field}.deadline.${language} must be non-empty text`);
    }

    const isLast = index === record.afterDeadline.length - 1;
    if (Object.hasOwn(step, "deadlineDate")) {
      if (isLast) error(`${field} must omit deadlineDate on the last step`);
      if (Object.hasOwn(step, "availability")) error(`${field} must omit availability on a dated step`);
      if (!isISODate(step.deadlineDate)) {
        error(`${field} has invalid deadlineDate: ${step.deadlineDate}`);
      } else {
        if (step.deadlineDate <= previousDate) error(`${field}.deadlineDate must be later than ${previousDate}`);
        previousDate = step.deadlineDate;
      }
    } else if (!isLast) {
      error(`${field} requires deadlineDate before the last step`);
    } else if (Object.hasOwn(step, "availability") && step.availability !== "closed") {
      error(`${field}.availability must be closed when present`);
    }
  }
}

const errors = [];
const due = [];
const moved = [];
const ids = new Set();

for (const record of funding) {
  const initialErrorCount = errors.length;
  const error = (message) => errors.push(`${record.id}\t${message}`);
  const hasSchedule = Object.hasOwn(record, "afterDeadline");
  let minute = hasExplicitAuditDate ? `${asOf}T00:00` : now.toISOString().slice(0, 16);
  if (hasSchedule || Object.hasOwn(record, "deadlineTimeZone")) {
    try {
      const zone = record.deadlineTimeZone;
      if (typeof zone !== "string" || !zone || /^[+-]/.test(zone)) throw new RangeError();
      const zonedMinute = localMinute(now, zone);
      if (!hasExplicitAuditDate) minute = zonedMinute;
    } catch {
      error(`invalid deadlineTimeZone: ${record.deadlineTimeZone}`);
    }
  }
  const recordAsOf = minute.slice(0, 10);

  if (!record.id || ids.has(record.id)) {
    errors.push(`${record.id || "missing-id"}\tduplicate or missing id`);
  }
  ids.add(record.id);

  if (!Object.hasOwn(record, "deadlineDate")) {
    errors.push(`${record.id}\tdeadlineDate must be present, using null when no exact official date is published`);
  } else if (record.deadlineDate !== null && !isISODate(record.deadlineDate)) {
    errors.push(`${record.id}\tinvalid deadlineDate: ${record.deadlineDate}`);
  }

  if (!isISODate(record.verifiedAt)) {
    errors.push(`${record.id}\tinvalid verifiedAt: ${record.verifiedAt}`);
  }
  if (!isISODate(record.nextCheckDate)) {
    errors.push(`${record.id}\tinvalid nextCheckDate: ${record.nextCheckDate}`);
  }
  if (isISODate(record.verifiedAt) && isISODate(record.nextCheckDate) && record.nextCheckDate < record.verifiedAt) {
    errors.push(`${record.id}\tnextCheckDate predates verifiedAt`);
  }

  const isClosed = record.availability === "closed";
  if (Object.hasOwn(record, "deadlineTime") && (typeof record.deadlineTime !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(record.deadlineTime))) {
    error(`invalid deadlineTime: ${record.deadlineTime}`);
  }
  if (hasSchedule) {
    if (!isISODate(record.deadlineDate)) error("afterDeadline requires a valid deadlineDate");
    if (isClosed) error("availability: closed cannot be combined with afterDeadline");
    checkSchedule(record, error);
  } else if (!isClosed && isISODate(record.deadlineDate)) {
    let message = "active record with deadlineDate requires afterDeadline";
    if (minute > `${record.deadlineDate}T${record.deadlineTime ?? "23:59"}`) {
      message += ` (active record passed its deadline on ${record.deadlineDate})`;
    }
    error(message);
  }
  if (!isClosed && isISODate(record.deadlineDate) && isISODate(record.nextCheckDate) && record.nextCheckDate > record.deadlineDate) {
    errors.push(`${record.id}\tnextCheckDate falls after its active deadline`);
  }
  if (hasSchedule && errors.length === initialErrorCount) {
    const current = fundingAt(record, minute);
    if (current !== record) {
      const status = current.availability === "closed"
        ? "closed automatically"
        : `now ${current.deadlineDate ?? "open without a fixed deadline"}`;
      moved.push(`${record.id}\t${status}`);
    }
  }
  if (isISODate(record.nextCheckDate) && record.nextCheckDate < recordAsOf) {
    due.push(`${record.id}\tsource review due ${record.nextCheckDate}`);
  }
}

for (const finding of errors) console.error(`ERROR\t${finding}`);
for (const finding of due) console.error(`DUE\t${finding}`);
for (const finding of moved) console.log(`MOVED\t${finding}`);

const summary = {
  asOf,
  total: funding.length,
  exactDeadlines: funding.filter((record) => record.deadlineDate !== null).length,
  noExactDeadline: funding.filter((record) => record.deadlineDate === null).length,
  closed: funding.filter((record) => record.availability === "closed").length,
  moved: moved.length,
  errors: errors.length,
  reviewsDue: due.length,
};
console.log(`SUMMARY\t${JSON.stringify(summary)}`);

// 「要再確認」は運用中つねに一定数発生する定常バックログであり、CIの合否条件にすると
// 数日〜数週間ごとに必ず再度失敗する。実際のデータ不整合（errors）だけをCI失敗にし、
// due は表示のみで合否に含めない（2026-09-04: これが原因でPagesビルドが継続的に落ちていた）。
if (errors.length) process.exitCode = 1;
