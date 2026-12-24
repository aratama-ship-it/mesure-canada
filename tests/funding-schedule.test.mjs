import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { currentFunding, fundingAt, localMinute } from "../app/funding-schedule.mjs";

const funding = JSON.parse(await readFile(new URL("../data/funding.json", import.meta.url), "utf8"));

function datedRound(deadlineDate) {
  return { deadlineDate, deadline: { fr: deadlineDate, en: deadlineDate, ja: deadlineDate } };
}

const closedRound = {
  availability: "closed",
  deadline: { fr: "Terminé", en: "Closed", ja: "受付終了" },
};

const toronto = {
  ...datedRound("2027-02-03"),
  deadlineTimeZone: "America/Toronto",
  afterDeadline: [datedRound("2027-06-09"), closedRound],
};

const yukon = {
  ...datedRound("2027-03-15"),
  deadlineTimeZone: "America/Whitehorse",
  deadlineTime: "16:30",
  afterDeadline: [datedRound("2027-06-15"), datedRound("2027-09-15"), datedRound("2027-12-15"), closedRound],
};

test("the default closing minute is inclusive and midnight starts the next round", () => {
  assert.equal(localMinute(new Date("2027-02-04T05:00Z"), "America/Toronto"), "2027-02-04T00:00");
  assert.strictEqual(fundingAt(toronto, "2027-02-03T23:59"), toronto);
  const next = fundingAt(toronto, "2027-02-04T00:00");
  assert.deepEqual(next, {
    ...toronto,
    deadline: toronto.afterDeadline[0].deadline,
    deadlineDate: "2027-06-09",
    availability: undefined,
  });
});

test("a viewer in Japan sees the Toronto deadline on Toronto time", () => {
  assert.strictEqual(currentFunding(toronto, new Date("2027-02-04T10:00+09:00")), toronto);
  assert.equal(currentFunding(toronto, new Date("2027-02-04T14:00+09:00")).deadlineDate, "2027-06-09");
});

test("Yukon closes at its specified 16:30 on every round", () => {
  assert.strictEqual(currentFunding(yukon, new Date("2027-03-15T23:30:59Z")), yukon);
  assert.equal(currentFunding(yukon, new Date("2027-03-15T23:31Z")).deadlineDate, "2027-06-15");
  assert.equal(currentFunding(yukon, new Date("2027-06-15T23:30:59Z")).deadlineDate, "2027-06-15");
  assert.equal(currentFunding(yukon, new Date("2027-06-15T23:31Z")).deadlineDate, "2027-09-15");
});

test("Toronto closing time follows the local clock on both sides of the spring change", () => {
  for (const [date, utcHour] of [["2027-03-13", "22"], ["2027-03-14", "21"]]) {
    const record = { ...toronto, deadlineDate: date, deadlineTime: "17:00" };
    assert.strictEqual(currentFunding(record, new Date(`${date}T${utcHour}:00:59Z`)), record);
    assert.equal(currentFunding(record, new Date(`${date}T${utcHour}:01Z`)).deadlineDate, "2027-06-09");
  }
});

test("several elapsed rounds are skipped and the last step closes the grant", () => {
  const current = fundingAt(yukon, "2027-10-01T12:00");
  assert.equal(current.deadlineDate, "2027-12-15");
  assert.strictEqual(current.deadline, yukon.afterDeadline[2].deadline);
  assert.equal(current.availability, undefined);
  const closed = fundingAt(yukon, "2027-12-15T16:31");
  assert.equal(closed.deadlineDate, null);
  assert.strictEqual(closed.deadline, yukon.afterDeadline.at(-1).deadline);
  assert.equal(closed.availability, "closed");
  assert.equal(yukon.deadlineDate, "2027-03-15");
  assert.equal(yukon.availability, undefined);
});

test("a final step without availability is open with no fixed date", () => {
  const record = {
    ...datedRound("2027-02-18"),
    afterDeadline: [{ deadline: { fr: "En continu", en: "Rolling", ja: "随時受付" } }],
  };
  const current = fundingAt(record, "2027-02-19T00:00");
  assert.equal(current.deadlineDate, null);
  assert.strictEqual(current.deadline, record.afterDeadline.at(-1).deadline);
  assert.equal(current.availability, undefined);
});

test("unchanged records retain their identity", () => {
  const undated = { deadlineDate: null };
  assert.strictEqual(fundingAt(undated, "2028-01-01T00:00"), undated);
  assert.strictEqual(currentFunding(undated, new Date("2028-01-01T00:00Z")), undated);
  assert.strictEqual(fundingAt(toronto, "2027-01-01T00:00"), toronto);
});

test("every active dated grant has a hand-over schedule", () => {
  for (const record of funding) {
    if (record.deadlineDate && record.availability !== "closed") {
      assert.ok(record.afterDeadline?.length, `${record.id} needs afterDeadline`);
    }
  }
});

const monthFormat = {
  en: new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }),
  fr: new Intl.DateTimeFormat("fr", { month: "long", timeZone: "UTC" }),
};

const months = Object.fromEntries(Object.entries(monthFormat).map(([language, format]) => [
  language,
  Array.from({ length: 12 }, (_, month) => format.format(Date.UTC(2027, month, 1))).join("|"),
]));

// Capture the end of a date range as its day.
const calendarDate = {
  ja: /(?<!\d)(?:(?<year>\d{4})年)?(?<month>\d{1,2})月(?:\d{1,2}日?\s*[-–—〜～~]\s*)?(?<day>\d{1,2})日/gu,
  en: new RegExp(String.raw`\b(?<month>${months.en})\s+(?:\d{1,2}\s*[-–—]\s*)?(?<day>\d{1,2})\b(?:,?\s+(?<year>\d{4})\b)?`, "giu"),
  fr: new RegExp(String.raw`\b(?:\d{1,2}(?:er)?\s+au\s+)?(?<day>\d{1,2})(?:er)?\s+(?<month>${months.fr})(?!\p{L})(?:\s+(?<year>\d{4})\b)?`, "giu"),
};
const following = { ja: /その後は|その次の回は/u, en: /\bthen\b/i, fr: /\bpuis\b/i };
const closedText = { ja: /終了/u, en: /\bclosed\b/i, fr: /(?<!\p{L})(?:terminée?|clos)(?!\p{L})/iu };
const officialPage = { ja: /公式ページ/u, en: /\bofficial page\b/i, fr: /\bpage officielle\b/i };
const han = /\p{Script=Han}/u;
const japanese = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

function scheduleTextProblems(record) {
  if (!record.afterDeadline) return [];
  const problems = [];
  const rounds = [record, ...record.afterDeadline];
  const lastDate = rounds.findLast((round) => round.deadlineDate)?.deadlineDate;
  const expectedTime = record.deadlineTime ?? "23:59";

  for (const [index, round] of rounds.entries()) {
    const label = index === 0 ? record.id : `${record.id}.afterDeadline[${index - 1}]`;
    const finalStep = index === rounds.length - 1;
    const isClosed = round.availability === "closed";
    const { fr, en, ja } = round.deadline;
    const allowance = ja.includes("翌営業日") ? 4 : 0;
    const expectedDate = round.deadlineDate ?? (finalStep && isClosed ? lastDate : undefined);
    const laterDates = rounds.slice(index + 1).map((step) => step.deadlineDate).filter(Boolean);
    const report = (language, problem) => problems.push(`${label}.${language} ${problem}: ${round.deadline[language]}`);

    if (round.deadlineDate) {
      const weekday = new Date(round.deadlineDate).getUTCDay();
      if (allowance && (weekday === 0 || weekday === 6)) report("ja", "deadlineDate must fall on a working day");

      const times = [...ja.matchAll(/(?<!\d)(\d{1,2})(?::(\d{2})(?!\d)|時(?!間)(?:\s*(\d{1,2})分)?)/g)];
      const wrongTime = times.some(([, hour, clockMinutes, japaneseMinutes]) =>
        [hour, clockMinutes ?? japaneseMinutes ?? "0"].map((part) => part.padStart(2, "0")).join(":") !== expectedTime);
      if (wrongTime || (record.deadlineTime != null && times.length === 0)) {
        report("ja", `must name deadline time ${expectedTime}`);
      }
    }

    if (fr === en) report("fr", "must differ from en");
    for (const language of ["fr", "en", "ja"]) {
      const text = round.deadline[language];
      if (language === "ja" ? !han.test(text) : japanese.test(text)) report(language, "wrong language");
      if (closedText[language].test(text) !== isClosed) report(language, "closed wording disagrees with availability");
      if (finalStep && !officialPage[language].test(text)) report(language, "missing official page wording");

      const matchesDate = ({ groups: { year, month, day } }, isoDate) => {
        const date = new Date(isoDate);
        for (let offset = 0; offset <= allowance; offset += 1, date.setUTCDate(date.getUTCDate() - 1)) {
          const monthName = language === "ja" ? date.getUTCMonth() + 1 : monthFormat[language].format(date);
          const sameMonth = language === "ja" ? Number(month) === monthName : month.toLowerCase() === monthName.toLowerCase();
          if (sameMonth && Number(day) === date.getUTCDate() && (!year || Number(year) === date.getUTCFullYear())) return true;
        }
        return false;
      };
      const dates = [...text.matchAll(calendarDate[language])];
      if (expectedDate && (!dates[0] || !matchesDate(dates[0], expectedDate))) {
        report(language, `first date must match ${expectedDate}`);
      }
      for (const mention of dates) {
        const before = text.slice(0, mention.index);
        const after = text.slice(mention.index + mention[0].length);
        if (!following[language].test(before)) continue;
        if (language === "ja" && /^\s*以降/u.test(after)) continue;
        if (language === "en" && /^\s+or later\b/i.test(after)) continue;
        if (language === "fr" && /à partir du\s*$/iu.test(before)) continue;
        if (!laterDates.some((date) => matchesDate(mention, date))) {
          report(language, `following date ${mention[0]} has no later round`);
        }
      }
    }
  }
  return problems;
}

test("scheduled grants have consistent deadline text in all three languages", () => {
  const problems = funding.flatMap(scheduleTextProblems);
  assert.equal(problems.length, 0, problems.join("\n"));
});

test("the deadline text checks report each broken fixture", () => {
  const fixture = {
    ...yukon,
    id: "test-deadline-text",
    deadline: {
      fr: "Du 10 au 13 mars 2027 à 16 h 30; puis 15 juin, 15 septembre et 15 décembre (projets à partir du 1er janvier 2028)",
      en: "March 10–13, 2027 at 4:30 p.m.; then June 15, September 15 and December 15 (projects starting January 1, 2028 or later)",
      ja: "2027年3月10〜13日16時30分（休日の場合は翌営業日）。その後は6月15日、9月15日。その次の回は12月15日（2028年1月1日以降の企画）",
    },
    afterDeadline: [
      { ...yukon.afterDeadline[0], deadline: { fr: "15 juin 2027", en: "June 15, 2027", ja: "2027年6月15日16:30" } },
      { ...yukon.afterDeadline[1], deadline: { fr: "15 septembre 2027", en: "September 15, 2027", ja: "2027年9月15日16時30分" } },
      { ...yukon.afterDeadline[2], deadline: { fr: "15 décembre 2027", en: "December 15, 2027", ja: "2027年12月15日16:30" } },
      {
        ...closedRound,
        deadline: {
          fr: "15 décembre 2027 (terminé); voir la page officielle",
          en: "December 15, 2027 (closed); see the official page",
          ja: "2027年12月15日締切（受付終了）。公式ページで確認",
        },
      },
    ],
  };
  const baselineProblems = scheduleTextProblems(fixture);
  assert.equal(baselineProblems.length, 0, baselineProblems.join("\n"));

  const broken = [
    ["unshifted Saturday", (r) => { r.deadlineDate = "2027-03-13"; }, /\.ja deadlineDate must fall on a working day/],
    ["removed middle round", (r) => { r.afterDeadline.splice(1, 1); }, /following date September 15 has no later round/],
    ["copied previous text", (r) => { r.afterDeadline[1].deadline = r.afterDeadline[0].deadline; }, /\[1\]\.ja first date must match/],
    ["wrong following date", (r) => { r.deadline.ja = r.deadline.ja.replace("12月15日", "12月20日"); }, /following date 12月20日 has no later round/],
    ["wrong year", (r) => { r.deadline.en = r.deadline.en.replace("2027", "2026"); }, /\.en first date must match/],
    ["wrong first date before the right one", (r) => { r.deadline.fr = `14 février; ${r.deadline.fr}`; }, /\.fr first date must match/],
    ["open wording on the closed step", (r) => {
      const { deadline } = r.afterDeadline.at(-1);
      deadline.fr = deadline.fr.replace("terminé", "ouvert");
      deadline.en = deadline.en.replace("closed", "open");
      deadline.ja = deadline.ja.replace("受付終了", "受付中");
    }, /\.ja closed wording disagrees/],
    ["missing closed availability", (r) => { delete r.afterDeadline.at(-1).availability; }, /\.en closed wording disagrees/],
    ["English in ja", (r) => { r.deadline.ja = r.deadline.en; }, /\.ja wrong language/],
    ["Japanese in en", (r) => { r.deadline.en += "（しめきり）"; }, /\.en wrong language/],
    ["identical fr and en", (r) => { r.deadline.fr = r.deadline.en; }, /\.fr must differ from en/],
    ["wrong deadlineTime", (r) => { r.deadlineTime = "17:00"; }, /\.ja must name deadline time 17:00/],
    ["missing deadlineTime", (r) => { delete r.deadlineTime; }, /\.ja must name deadline time 23:59/],
    ["missing time in a dated step", (r) => { r.afterDeadline[0].deadline.ja = "2027年6月15日"; }, /\[0\]\.ja must name deadline time 16:30/],
    ["missing official page", (r) => { r.afterDeadline.at(-1).deadline.en = "December 15, 2027 (closed)"; }, /\.en missing official page wording/],
  ];
  const missed = [];
  for (const [name, change, expected] of broken) {
    const record = structuredClone(fixture);
    change(record);
    const problems = scheduleTextProblems(record).join("\n");
    if (!expected.test(problems)) missed.push(`${name}: expected ${expected}, got ${problems || "no problems"}`);
  }
  assert.equal(missed.length, 0, missed.join("\n"));
});

const auditScript = fileURLToPath(new URL("../scripts/audit-funding-data.mjs", import.meta.url));

function audit(...args) {
  const result = spawnSync(process.execPath, [auditScript, ...args], { encoding: "utf8" });
  assert.ifError(result.error);
  return result;
}

const invalidSchedules = [
  ["missing schedule", (record) => { delete record.afterDeadline; }, /active record with deadlineDate requires afterDeadline/],
  ["missing initial date", (record) => { delete record.deadlineDate; }, /afterDeadline requires a valid deadlineDate/],
  ["missing zone", (record) => { delete record.deadlineTimeZone; }, /invalid deadlineTimeZone/],
  ["unknown zone", (record) => { record.deadlineTimeZone = "Mars/Olympus"; }, /invalid deadlineTimeZone/],
  ["offset instead of an IANA zone", (record) => { record.deadlineTimeZone = "+05:00"; }, /invalid deadlineTimeZone/],
  ["closed record with a schedule", (record) => { record.availability = "closed"; }, /closed cannot be combined with afterDeadline/],
  ["invalid closing time", (record) => { record.deadlineTime = "24:00"; }, /invalid deadlineTime/],
  ["empty schedule", (record) => { record.afterDeadline = []; }, /afterDeadline must be a non-empty array/],
  ["invalid step date", (record) => { record.afterDeadline[0].deadlineDate = "2027-02-30"; }, /afterDeadline\[0\] has invalid deadlineDate/],
  ["step date equal to the preceding round", (record) => { record.afterDeadline[1].deadlineDate = record.afterDeadline[0].deadlineDate; }, /afterDeadline\[1\]\.deadlineDate must be later/],
  ["step date earlier than the initial round", (record) => { record.afterDeadline[0].deadlineDate = "2027-01-01"; }, /afterDeadline\[0\]\.deadlineDate must be later/],
  ["undated intermediate step", (record) => { delete record.afterDeadline[0].deadlineDate; }, /afterDeadline\[0\] requires deadlineDate/],
  ["dated final step", (record) => { record.afterDeadline.at(-1).deadlineDate = "2028-01-01"; }, /must omit deadlineDate on the last step/],
  ["availability on a dated step", (record) => { record.afterDeadline[0].availability = "closed"; }, /must omit availability on a dated step/],
  ["missing step language", (record) => { delete record.afterDeadline[0].deadline.fr; }, /afterDeadline\[0\]\.deadline\.fr must be non-empty/],
  ["blank step language", (record) => { record.afterDeadline[0].deadline.en = " "; }, /afterDeadline\[0\]\.deadline\.en must be non-empty/],
  ["unknown step key", (record) => { record.afterDeadline[0].nextDate = "2028-01-01"; }, /afterDeadline\[0\] has unknown key: nextDate/],
];

test("the audit rejects broken schedules", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "funding-audit-"));
  t.after(() => rm(directory, { recursive: true }));
  const fixture = {
    ...yukon,
    id: "test-funding-schedule",
    verifiedAt: "2027-01-01",
    nextCheckDate: "2027-03-01",
  };
  for (const [name, change, diagnostic] of invalidSchedules) {
    await t.test(name, async () => {
      const record = structuredClone(fixture);
      change(record);
      const path = join(directory, "funding.json");
      await writeFile(path, JSON.stringify([...funding, record]));
      const result = audit("--file", path, "--date", fixture.deadlineDate);
      assert.equal(result.status, 1, result.stderr);
      const errors = result.stderr.split("\n").filter((line) => line.startsWith("ERROR\t"));
      assert.ok(errors.every((line) => line.startsWith(`ERROR\t${fixture.id}\t`)), result.stderr);
      assert.match(errors.join("\n"), diagnostic, result.stderr);
    });
  }
});

const today = localMinute(new Date(), "Asia/Tokyo").slice(0, 10);
for (const date of new Set(["2027-02-04", "2028-01-01", today])) {
  test(`the real data passes the audit as of ${date}`, () => {
    // An explicit audit date starts at local midnight, so that day's rounds are still open.
    const expectedMoved = [];
    for (const record of funding) {
      if (!record.afterDeadline || record.deadlineDate >= date) continue;
      const round = record.afterDeadline.find((step) => !step.deadlineDate || step.deadlineDate >= date);
      const status = round.availability === "closed"
        ? "closed automatically"
        : `now ${round.deadlineDate ?? "open without a fixed deadline"}`;
      expectedMoved.push(`MOVED\t${record.id}\t${status}`);
    }

    const result = audit("--date", date);
    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stderr, /^ERROR\t/m);
    const lines = result.stdout.trimEnd().split("\n");
    const moved = lines.filter((line) => line.startsWith("MOVED\t"));
    assert.deepEqual(moved, expectedMoved);
    const summary = JSON.parse(lines.at(-1).split("\t")[1]);
    assert.equal(summary.asOf, date);
    assert.equal(summary.errors, 0);
    assert.equal(summary.moved, expectedMoved.length);
  });
}
