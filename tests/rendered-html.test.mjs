import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { mock } from "node:test";
import { runInNewContext } from "node:vm";
import { supportsResidence } from "../app/eligibility.mjs";

const root = new URL("../", import.meta.url);
let snapshotDate = "";
const [festivalRadar, funding, opportunities] = await Promise.all(
  ["festival-radar", "funding", "opportunities"].map(async (name) => {
    const source = await readFile(new URL(`data/${name}.json`, root), "utf8");
    return JSON.parse(source, (key, value) => {
      if (key === "verifiedAt" && value > snapshotDate) snapshotDate = value;
      return value;
    });
  }),
);
const snapshotNoon = Date.parse(`${snapshotDate}T12:00:00Z`);
let renderCount = 0;

function assertISODate(value, label) {
  assert.match(value, /^\d{4}-\d{2}-\d{2}$/, `${label} must use YYYY-MM-DD`);
  const parsed = new Date(`${value}T00:00:00Z`);
  assert.ok(!Number.isNaN(parsed.getTime()), `${label} must be a real calendar date`);
  assert.equal(parsed.toISOString().slice(0, 10), value, `${label} must be a real calendar date`);
}

async function render(pathname = "/", now = snapshotNoon) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", String(++renderCount));
  mock.timers.enable({ apis: ["Date"], now });
  try {
    const { default: worker } = await import(workerUrl.href);
    const response = await worker.fetch(
      new Request(new URL(pathname, "http://localhost"), { headers: { accept: "text/html" } }),
      { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
      { waitUntil() {}, passThroughOnException() {} },
    );
    return { status: response.status, headers: response.headers, body: await response.text() };
  } finally {
    mock.timers.reset();
  }
}

test("server-renders the MESURE product surface", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  const html = response.body;
  assert.match(html, /<title>MESURE — Canada/);
  assert.match(html, /<link rel="canonical" href="https:\/\/mesure\.art-monosashi\.com\/"/);
  assert.match(html, /<meta property="og:url" content="https:\/\/mesure\.art-monosashi\.com\/"/);
  assert.match(html, /<meta property="og:image" content="https:\/\/mesure\.art-monosashi\.com\/og-opportunities\.png"/);
  assert.equal([...html.matchAll(/static\.cloudflareinsights\.com\/beacon\.min\.js/g)].length, 1);
  assert.match(html, /a9e4947d29da412f924d67897808da7a/);
  const layoutSource = await readFile(new URL("../app/layout.tsx", import.meta.url), "utf8");
  assert.match(layoutSource, /NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN/);
  assert.match(layoutSource, /static\.cloudflareinsights\.com\/beacon\.min\.js/);
  assert.match(html, /Découvrez où votre art pourrait vous mener/);
  assert.match(html, /possibilités au Canada, aux États-Unis et à l’international/);
  assert.match(html, /Des possibilités de financement sont ensuite proposées/);
  const workbenchSource = await readFile(new URL("../app/OpportunityWorkbench.tsx", import.meta.url), "utf8");
  assert.match(workbenchSource, /Find where your art could go next/);
  assert.doesNotMatch(workbenchSource, /Find where your work could go next/);
  assert.doesNotMatch(html, /Avant d’envoyer le dossier/);
  assert.match(html, /Où résidez-vous actuellement/);
  assert.match(html, /Informations collectées à partir des sources primaires des organisateurs/);
  assert.match(html, /href="#about-mesure"/);
  assert.match(html, /aria-controls="about-mesure"/);
  assert.match(html, /id="about-mesure"/);
  assert.match(workbenchSource, /aboutDisclosureRef\.current\.open = true/);
  assert.match(workbenchSource, /aboutNav: "About MESURE"/);
  assert.match(workbenchSource, /aboutNav: "MESUREについて"/);
  assert.match(html, /Ce site est actuellement en version bêta/);
  assert.match(html, /docs\.google\.com\/forms/);
  assert.match(html, /MESURE ne les enregistre pas et ne les transmet pas/);
  assert.match(workbenchSource, /<details className="privacy-note">/);
  assert.doesNotMatch(workbenchSource, /<details className="privacy-note"[^>]*\sopen[=>]/);
  assert.match(workbenchSource, /MESURE does not store or transmit them/);
  assert.match(workbenchSource, /MESUREは保存・送信しません/);
  assert.match(html, /Ville de Toronto/);
  assert.match(html, /Ville d’Ottawa/);
  assert.match(html, /Ville de Québec/);
  assert.match(html, /Gatineau/);
  assert.match(html, /Colombie-Britannique/);
  assert.match(html, /Alberta/);
  assert.match(html, /Saskatchewan/);
  assert.match(html, /Manitoba/);
  assert.match(html, /Nouveau-Brunswick/);
  assert.match(html, /Nouvelle-Écosse/);
  assert.match(html, /Île-du-Prince-Édouard/);
  assert.match(html, /Terre-Neuve-et-Labrador/);
  assert.match(html, /Yukon/);
  assert.match(html, /Autres provinces et territoire/);
  assert.doesNotMatch(html, /Festival Mondial du Cirque de Demain/);
  assert.match(html, /Choisissez un appel pour ouvrir sa fiche/);
  assert.doesNotMatch(html, /class="selected-opportunity/);
  assert.doesNotMatch(html, /aria-current="true"/);
  assert.match(html, /Autofinancement à prévoir/);
  assert.match(html, /Soutien logistique important/);
  assert.match(workbenchSource, /Pas de candidature directe depuis votre lieu de résidence/);
  assert.match(html, /aria-label="Filtrer les appels"/);
  assert.match(html, /Ouverts maintenant/);
  assert.match(html, /Toutes les régions/);
  assert.match(html, /Tous les accès/);
  assert.match(html, /Toutes les situations/);
  assert.match(html, /État puis échéance/);
  assert.match(workbenchSource, /data-candidate-kind=\{candidate\.source\}/);
  assert.match(html, /data-candidate-kind="radar"/);
  assert.match(html, /data-radar-candidate-id="[^"]+"/);
  assert.equal([...html.matchAll(/data-candidate-kind=/g)].length, 5);
  assert.equal([...html.matchAll(/class="candidate-caution"/g)].length, 5);
  assert.match(html, /Élément déterminant/);
  assert.doesNotMatch(html, /class="candidate-participation"/);
  assert.match(html, /Voir 5 possibilités de plus/);
  assert.match(html, /candidate-opportunity-list/);
  assert.match(html, /Candidatures à garder/);
  assert.match(html, /Enregistrez jusqu’à trois appels/);
  assert.equal([...html.matchAll(/class="candidate-save"/g)].length, 5);
  assert.doesNotMatch(html, /Parcours de vérification/);
  assert.doesNotMatch(workbenchSource, /className="steps"/);
  assert.match(workbenchSource, /savedCandidateLimit = 3/);
  assert.match(workbenchSource, /mesure-canada-saved-candidates-v1/);
  assert.match(workbenchSource, /className="candidate-comparison"/);
  assert.match(workbenchSource, /className="action-checklist"/);
  assert.match(workbenchSource, /<details className="regional-programs">/);
  assert.doesNotMatch(workbenchSource, /<details className="regional-programs" open>/);
  assert.match(workbenchSource, /<details className="about-disclosure" id="about-mesure" ref=\{aboutDisclosureRef\}>/);
  assert.doesNotMatch(workbenchSource, /<details className="about-disclosure"[^>]*\sopen[=>]/);
  assert.match(html, /Termes utilisés sur MESURE/);
  assert.match(html, /Personne protégée/);
  assert.match(html, /Groupe d’artistes sans personne morale distincte/);
  assert.match(html, /Présentation conçue pour obtenir une programmation, une tournée ou des rencontres professionnelles/);
  assert.match(html, /canada\.ca\/en\/services\/immigration-citizenship\/helpcentre\/glossary\.html/);
  assert.match(html, /Heure locale à confirmer/);
  assert.match(workbenchSource, /DeadlineTimeZoneNote/);
  assert.match(html, /Votre statut de résidence ou d’immigration/);
  assert.match(html, /href="\/radar"/);
  assert.match(html, /Consulter le registre de veille/);
  assert.doesNotMatch(html, /id="festival-radar-heading"/);
  assert.match(html, /id="funding-panel" tabindex="-1"/);
  assert.doesNotMatch(workbenchSource, /scrollIntoView/);
  assert.match(workbenchSource, /setMobileDetailOpen\(true\)/);
  assert.match(workbenchSource, /className="mobile-detail-bar"/);
  assert.match(workbenchSource, /document\.body\.classList\.add\("mobile-detail-open"\)/);
  assert.match(workbenchSource, /aria-expanded=\{profileExpanded\}/);
  assert.match(workbenchSource, /aria-expanded=\{baseExpanded\}/);
  assert.match(workbenchSource, /className="base-disclosure" id="base-options" hidden=\{!baseExpanded\}/);
  assert.equal([...workbenchSource.matchAll(/const \[language, setLanguage\] = usePersistentLanguage\(\);/g)].length, 2);
  assert.match(workbenchSource, /mesure-canada-language/);
  assert.match(workbenchSource, /window\.localStorage\.setItem/);
  assert.match(html, />JA<\/button>/);
  assert.doesNotMatch(html, /codex-preview|Building your site|react-loading-skeleton/i);
});

test("offers regional grants for both call types and every default-profile residence", async () => {
  const [workbenchSource, fundingText] = await Promise.all([
    readFile(new URL("app/OpportunityWorkbench.tsx", root), "utf8"),
    readFile(new URL("data/funding.json", root), "utf8"),
  ]);

  const regionalPrograms = workbenchSource.match(/const regionalPrograms = useMemo\(\(\) => \{([\s\S]*?)\n  \},/)?.[1] ?? "";
  assert.match(regionalPrograms, /if \(!selectedCandidate\) return \[\];/, "Regional grants must use the selected candidate, including radar calls");
  assert.doesNotMatch(regionalPrograms, /selectedOpportunity/);
  assert.match(workbenchSource, /const regionalProgramsDisclosure = regionalPrograms\.length \? \(\s*<details className="regional-programs">/);
  assert.equal([...workbenchSource.matchAll(/<details className="regional-programs">/g)].length, 1);
  const fundingPanel = workbenchSource.match(/\{selectedCandidate \? selectedCandidate\.source === "radar" \? <>([\s\S]*?)\n          <\/> : selectedOpportunity \? <>([\s\S]*?)\n          <\/> : <p className="no-results">/);
  assert.ok(fundingPanel, "Expected radar and matched-opportunity branches in the funding panel");
  assert.match(fundingPanel[1], /fundingCheckNote[\s\S]*\{regionalProgramsDisclosure\}\s*$/);
  assert.match(fundingPanel[2], /t\.noFunding[\s\S]*\{regionalProgramsDisclosure\}\s*<p className="honesty-note">/);

  const defaultProfile = workbenchSource.match(/const \[profile, setProfile\] = useState<Profile>\("([^"]+)"\)/)?.[1];
  assert.ok(defaultProfile, "Expected a default profile");
  const grants = JSON.parse(fundingText).filter((record) => record.kind === "grant" && record.profiles.includes(defaultProfile));
  for (const list of ["canadaResidenceGroups", "usPriorityResidenceRegions", "usOtherResidenceRegions"]) {
    const declaration = workbenchSource.match(new RegExp(`const ${list}: [^=]+ = ([^;]+);`))?.[1] ?? "";
    const residences = [...declaration.matchAll(/"([a-z_]+)"/g)].map((match) => match[1]);
    assert.ok(residences.length, `Expected residences in ${list}`);
    for (const residence of residences) {
      assert.ok(grants.some((grant) => supportsResidence(grant, residence)), `No grant for ${residence} and profile ${defaultProfile}`);
    }
  }
});

test("places closed regional grants last and keeps eligibility and name order within each group", async () => {
  const workbenchSource = await readFile(new URL("app/OpportunityWorkbench.tsx", root), "utf8");
  const regionalPrograms = workbenchSource.match(/const regionalPrograms = useMemo\(\(\) => \{([\s\S]*?)\n  \},/)?.[1] ?? "";
  const comparator = regionalPrograms.match(/\.sort\(([\s\S]+)\);/)?.[1];
  assert.ok(comparator, "Expected a regional grant comparator");

  const compare = runInNewContext(comparator, { stateOrder: { possible: 0, conditional: 1, verify: 2, ineligible: 3 } });
  const programs = [
    ["A closed", "closed", "verify"],
    ["B not marked closed", undefined, "verify"],
    ["Z closed", "closed", "possible"],
    ["C open", "open", "verify"],
    ["Z open", "open", "conditional"],
    ["B closed", "closed", "verify"],
  ].map(([name, availability, state]) => ({ funding: { name, availability }, assessment: { state } }));
  assert.deepEqual(programs.sort(compare).map(({ funding }) => funding.name), [
    "Z open", "B not marked closed", "C open", "Z closed", "A closed", "B closed",
  ], "Closed regional grants must follow all other grants, with eligibility and name order inside each group");
});

test("shows the shared disclosure triangle on the regional grants heading", async () => {
  const css = await readFile(new URL("app/globals.css", root), "utf8");
  const triangle = css.match(/\.about-disclosure > summary::after,\s*\.regional-programs > summary::after\s*\{([^}]+)\}/)?.[1];
  assert.ok(triangle, "Regional grant headings must share the About disclosure triangle");
  assert.match(triangle, /border-left:\s*10px solid var\(--ink\)/);
  assert.match(triangle, /content:\s*""/);
  assert.match(css, /\.about-disclosure\[open\] > summary::after,\s*\.regional-programs\[open\] > summary::after\s*\{\s*transform:\s*rotate\(90deg\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\s*\{[^]*?\.about-disclosure > summary::after,\s*\.regional-programs > summary::after\s*\{\s*transition:\s*none/);
});

test("server-renders the monitoring ledger on its own route", async () => {
  const response = await render("/radar");
  assert.equal(response.status, 200);
  const html = response.body;
  assert.match(html, /Registre de veille des appels artistiques/);
  assert.match(html, /id="festival-radar-heading"/);
  assert.match(html, /Type d’occasion/);
  assert.match(html, /Appels de festivals régionaux/);
  assert.match(html, /Résidences \/ création sur place/);
  assert.match(html, /Canadian Association of Fringe Festivals — Touring Lottery/);
  assert.match(html, /Contact ontarois 2027/);
  assert.match(html, /TOHU — Résidences Forces Vives circassiennes/);
  assert.match(html, /UNIMA PASSPORT/);
  assert.match(html, /Practice as Research Residency, Abidjan/);
  assert.match(html, /Le formulaire de candidature 2026 lié par CLATA est maintenant fermé/);
  assert.match(html, /Voir aussi une source officielle complémentaire/);
  assert.match(html, /Possibilités étayées par les critères officiels/);
  assert.match(html, /Analyse terminée : aucune correspondance suffisamment étayée/);
  assert.match(html, /En attente de modalités suffisantes/);
  assert.match(html, /Termes utilisés sur MESURE/);
  assert.match(html, /EEST \(UTC\+3\)/);
  assert.match(html, />JST</);
  assert.match(html, /Heure locale à confirmer/);
  assert.equal([...html.matchAll(/class="radar-row"/g)].length, 353);
  assert.match(html, /Retour à la recherche d’occasions/);
  assert.doesNotMatch(html, /class="workbench"/);
});

function assertRadarCardStatus(body, record, expected, now) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;" };
  const heading = `<h3>${record.title.replace(/[&<>"']/g, (character) => entities[character])}</h3>`;
  const cards = [...body.matchAll(/<article class="radar-row">[\s\S]*?<\/article>/g)]
    .filter(([card]) => card.includes(heading));
  assert.equal(cards.length, 1, `Expected one radar card for ${record.id}`);
  const statusClass = cards[0][0].match(/<span class="status-tag radar-([^"]+)">/)?.[1];
  assert.equal(statusClass, expected, `${record.id} at ${new Date(now).toISOString()}`);
}

test("server-renders open and upcoming radar calls as watch after their deadlines", async (t) => {
  const day = 86_400_000;
  for (const initialStatus of ["open", "upcoming"]) {
    await t.test(initialStatus, async (subtest) => {
      const [record] = festivalRadar
        .filter((entry) => entry.status === initialStatus && !entry.openDate && entry.deadlineDate && entry.deadlineDate >= snapshotDate)
        .sort((a, b) => a.deadlineDate.localeCompare(b.deadlineDate));
      if (!record) {
        subtest.skip(`No dated ${initialStatus} radar call on or after ${snapshotDate}`);
        return;
      }

      const deadlineNoon = Date.parse(`${record.deadlineDate}T12:00:00Z`);
      for (const [now, expected] of [[deadlineNoon - day, initialStatus], [deadlineNoon + 2 * day, "watch"]]) {
        const { status, body } = await render("/radar", now);
        assert.equal(status, 200);
        assertRadarCardStatus(body, record, expected, now);
      }
    });
  }
});

test("server-renders upcoming radar calls as open from their opening dates", async (t) => {
  const [record] = festivalRadar
    .filter((entry) => entry.status === "upcoming" && entry.openDate && entry.openDate > snapshotDate)
    .sort((a, b) => a.openDate.localeCompare(b.openDate) || a.id.localeCompare(b.id));
  if (!record) {
    t.skip(`No upcoming radar call with an opening date after ${snapshotDate}`);
    return;
  }

  const [year, month, day] = record.openDate.split("-").map(Number);
  const moments = [
    [new Date(year, month - 1, day - 1, 23, 59).getTime(), "upcoming"],
    [new Date(year, month - 1, day, 0, 1).getTime(), "open"],
  ];
  if (record.deadlineDate) moments.push([Date.parse(`${record.deadlineDate}T12:00:00Z`) + 2 * 86_400_000, "watch"]);
  for (const [now, expected] of moments) {
    const { status, body } = await render("/radar", now);
    assert.equal(status, 200);
    assertRadarCardStatus(body, record, expected, now);
  }
});

test("serves search discovery metadata from the custom domain", async () => {
  const robotsResponse = await render("/robots.txt");
  assert.equal(robotsResponse.status, 200);
  const robots = robotsResponse.body;
  assert.match(robots, /User-Agent: \*/i);
  assert.match(robots, /Allow: \//i);
  assert.match(robots, /Sitemap: https:\/\/mesure\.art-monosashi\.com\/sitemap\.xml/i);

  const sitemapResponse = await render("/sitemap.xml");
  assert.equal(sitemapResponse.status, 200);
  const sitemap = sitemapResponse.body;
  assert.match(sitemap, /<loc>https:\/\/mesure\.art-monosashi\.com<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/mesure\.art-monosashi\.com\/radar<\/loc>/);
});

test("funding eligibility reflects program-specific applicant rules", async () => {
  const funding = JSON.parse(await readFile(new URL("data/funding.json", root), "utf8"));
  const fundingById = new Map(funding.map((record) => [record.id, record]));

  const representation = fundingById.get("cca-representation").eligibility;
  assert.equal(Object.hasOwn(representation, "organizationRegisteredInCanada"), false);
  assert.equal(representation.organizationVerificationRequired, true);

  const usArtists = fundingById.get("usartists-international-2026").eligibility;
  assert.equal(Object.hasOwn(usArtists, "representativeStatuses"), false);

  const creativeProjects = fundingById.get("iac-creative-projects-fy27").eligibility;
  assert.deepEqual(creativeProjects.individualStatuses, ["citizen", "permanent"]);
  assert.deepEqual(creativeProjects.verificationStatuses, [
    "protected", "permanent_pending", "temporary_work", "temporary_no_work",
  ]);
});

test("opportunity and funding records preserve evidence fields", async () => {
  const fundingIds = new Set(funding.map((record) => record.id));
  const fundingById = new Map(funding.map((record) => [record.id, record]));
  const fundingNames = new Set(funding.map((record) => record.name));

  assert.ok(opportunities.length >= 6);
  assert.ok(funding.length >= 45);
  assert.ok(fundingNames.has("En Piste — Remboursement des dépenses d’entraînement"));
  assert.ok(fundingNames.has("En Piste — Formation individualisée / sur mesure"));
  assert.ok(fundingNames.has("En Piste — Mon premier RIDEAU"));
  assert.ok(fundingNames.has("BC Arts Council — Arts Circulation and Touring (Individuals)"));
  assert.ok(fundingNames.has("Alberta Foundation for the Arts — Theatre Individual Project Funding"));
  assert.ok(fundingNames.has("SK Arts — Independent Artists"));
  assert.ok(fundingNames.has("Manitoba Arts Council — Create"));
  assert.ok(fundingNames.has("artsnb — Artist in Residence (Artists)"));
  assert.ok(fundingNames.has("Arts Nova Scotia — Grants to Individuals"));
  assert.ok(fundingNames.has("PEI Arts Grants — Share"));
  assert.ok(fundingNames.has("ArtsNL — Professional Artists’ Travel Fund"));
  assert.ok(fundingNames.has("Yukon — Touring Artist Fund"));
  assert.ok(fundingNames.has("Northwest Territories — Small Arts Project Fund"));
  assert.ok(fundingNames.has("Northwest Territories — Medium Arts Project Grant"));
  assert.ok(fundingNames.has("Northwest Territories — Artist Travel and Touring Fund"));
  assert.ok(fundingNames.has("Nunavut Commissioner’s Arts Award"));
  assert.ok(fundingNames.has("Nunavut Culture and Heritage — Arts Contributions"));
  assert.equal(new Set(opportunities.map((record) => record.id)).size, opportunities.length, "Duplicate opportunity id");
  assert.equal(new Set(funding.map((record) => record.id)).size, funding.length, "Duplicate funding id");
  assert.equal(fundingNames.size, funding.length, "Duplicate funding name");
  for (const record of opportunities) {
    assert.ok(record.country && record.city);
    assert.ok(/^https?:\/\//.test(record.sourceUrl));
    assertISODate(record.verifiedAt, `${record.id}.verifiedAt`);
    assert.ok(!String(record.country).includes("海外"));
    assert.ok(record.deadlineLabel.ja);
    if (record.deadlineTimeZone) {
      assert.ok(record.deadlineDate, `${record.id}.deadlineTimeZone requires deadlineDate`);
      assert.ok(typeof record.deadlineTimeZone === "string", `${record.id}.deadlineTimeZone`);
    }
    assert.ok(record.summary.ja);
    assert.ok(record.requirements.ja.length > 0);
    assert.ok(["supported", "conditional", "self_funded", "verify", "not_direct"].includes(record.decisionGuide.quebecAssessment.state));
    for (const language of ["fr", "en", "ja"]) {
      assert.ok(record.decisionGuide.access[language], `${record.id}.decisionGuide.access.${language}`);
      assert.ok(record.decisionGuide.applicantCost[language], `${record.id}.decisionGuide.applicantCost.${language}`);
      assert.ok(record.decisionGuide.organizerSupport[language], `${record.id}.decisionGuide.organizerSupport.${language}`);
      assert.ok(record.decisionGuide.quebecAssessment.note[language], `${record.id}.decisionGuide.quebecAssessment.note.${language}`);
    }
    for (const match of record.fundingMatches) {
      assert.ok(fundingIds.has(match.fundingId), `Missing funding record: ${match.fundingId}`);
      assert.ok(["possible", "conditional", "verify"].includes(match.state));
      assert.ok(match.note.ja);
      const linkedFunding = fundingById.get(match.fundingId);
      assert.ok(
        record.profiles.some((profile) => linkedFunding.profiles.includes(profile)),
        `No compatible applicant profile: ${record.id} -> ${match.fundingId}`,
      );
    }
  }

  const opportunityById = new Map(opportunities.map((record) => [record.id, record]));
  const featuredOpportunityIds = [
    "cirque-de-demain-2027",
    "fringe-world-perth-2027",
    "wuzhen-emerging-2026",
    "wjf-23-seattle",
    "leeds-piano-2027",
    "cmim-piano-2027",
  ];
  for (const id of featuredOpportunityIds) {
    const expectedVerifiedAt = id === "wjf-23-seattle" ? "2026-08-05" : "2026-07-22";
    assert.equal(opportunityById.get(id)?.verifiedAt, expectedVerifiedAt, `${id} must use the latest featured-call audit`);
  }

  const fringeWorld = opportunityById.get("fringe-world-perth-2027");
  assert.equal(fringeWorld.status, "open");
  assert.equal(fringeWorld.deadlineDate, "2026-10-07");
  assert.match(fringeWorld.summary.ja, /175豪ドル/);
  assert.match(fringeWorld.requirements.ja.join(" "), /32％/);
  assert.equal(fringeWorld.decisionGuide.quebecAssessment.state, "self_funded");

  const wuzhen = opportunityById.get("wuzhen-emerging-2026");
  assert.match(wuzhen.summary.ja, /応募無料/);
  assert.match(wuzhen.summary.ja, /片道あたり4,000元/);
  assert.match(wuzhen.requirements.ja.join(" "), /国籍不問/);
  assert.equal(wuzhen.decisionGuide.quebecAssessment.state, "supported");
  assert.match(wuzhen.decisionGuide.organizerSupport.ja, /最大5人分/);

  const leeds = opportunityById.get("leeds-piano-2027");
  assert.match(leeds.deadlineLabel.ja, /11月7日/);
  assert.doesNotMatch(leeds.deadlineLabel.ja, /9月30日/);
  assert.match(leeds.summary.ja, /第1ラウンド.*自己負担/);
  assert.equal(leeds.decisionGuide.quebecAssessment.state, "conditional");

  const cmim = opportunityById.get("cmim-piano-2027");
  assert.match(cmim.summary.ja, /200カナダドル/);
  assert.match(cmim.summary.ja, /往復エコノミー航空券または同等の交通手段/);
  assert.match(cmim.summary.ja, /無料宿泊/);
  assert.equal(cmim.decisionGuide.quebecAssessment.state, "supported");
  assert.match(cmim.decisionGuide.quebecAssessment.note.ja, /同等交通/);
  assert.equal(cmim.deadlineTimeZone, "EDT (Montréal)");

  for (const record of funding) {
    assert.ok(/^https?:\/\//.test(record.sourceUrl));
    assertISODate(record.verifiedAt, `${record.id}.verifiedAt`);
    assert.ok(Object.hasOwn(record, "deadlineDate"), `${record.id}.deadlineDate is required, including explicit null`);
    assertISODate(record.nextCheckDate, `${record.id}.nextCheckDate`);
    assert.ok(record.nextCheckDate >= record.verifiedAt, `${record.id}.nextCheckDate predates verification`);
    if (record.deadlineDate !== null) {
      assertISODate(record.deadlineDate, `${record.id}.deadlineDate`);
      if (record.availability !== "closed") {
        assert.ok(record.nextCheckDate <= record.deadlineDate, `${record.id}.nextCheckDate must not fall after an active deadline`);
      }
    }
    if (record.deadlineTimeZone) {
      assert.ok(record.deadlineDate, `${record.id}.deadlineTimeZone requires deadlineDate`);
      assert.doesNotThrow(
        () => new Intl.DateTimeFormat("en", { timeZone: record.deadlineTimeZone }).format(),
        `${record.id}.deadlineTimeZone must be an IANA time zone`,
      );
    }
    assert.ok(record.profiles.length > 0);
    assert.ok(record.residencies.length > 0);
    assert.ok(record.residencies.every((scope) =>
      ["canada", "quebec", "quebec_city", "montreal", "ontario", "gta", "toronto", "ottawa", "british_columbia", "alberta", "saskatchewan", "manitoba", "new_brunswick", "nova_scotia", "prince_edward_island", "newfoundland_labrador", "yukon", "northwest_territories", "nunavut", "united_states", "us_new_england", "us_mid_atlantic", "us_midwest", "us_mid_america", "us_south", "us_west", "new_york", "vermont", "maine", "new_hampshire", "massachusetts", "california", "illinois", "illinois_non_chicago", "chicago_metro", "texas", "austin_msa", "houston_city"].includes(scope)
    ));
    assert.ok(["mobility_export", "home_base_creation", "career_support"].includes(record.purpose));
    assert.ok(["grant", "paid_program"].includes(record.kind));
    assert.ok(record.coverage.length > 0, `${record.id}.coverage`);
    assert.ok(record.coverage.every((item) =>
      ["travel", "stay", "visa", "transport", "promotion", "market", "touring", "fees", "production", "research", "creation", "recording", "mentorship", "training"].includes(item)
    ), `${record.id}.coverage enum`);
    for (const language of ["fr", "en", "ja"]) {
      assert.ok(record.deadline[language], `${record.id}.deadline.${language}`);
      assert.ok(record.amount[language], `${record.id}.amount.${language}`);
      assert.ok(record.cashflow[language], `${record.id}.cashflow.${language}`);
    }
    assert.ok(record.eligibility);
    assert.ok(record.eligibility.note.fr);
    assert.ok(record.eligibility.note.en);
    assert.ok(record.eligibility.note.ja);
    if (record.eligibility.minimumProvinceMonths) {
      assert.ok([6, 12].includes(record.eligibility.minimumProvinceMonths), `${record.id}.eligibility.minimumProvinceMonths`);
    }
    assert.ok(/^https?:\/\//.test(record.eligibility.sourceUrl));
    assertISODate(record.eligibility.verifiedAt, `${record.id}.eligibility.verifiedAt`);
  }

  assert.equal(funding.length, 75);
  assert.equal(funding.filter((record) => record.deadlineDate !== null).length, 54);
  assert.equal(funding.filter((record) => record.deadlineDate === null).length, 21);
  assert.equal(fundingById.get("cca-touring").deadlineDate, "2027-02-03");
  assert.equal(fundingById.get("calq-travel").deadlineDate, null);
  assert.equal(fundingById.get("bcac-performing-artists-2026").deadlineDate, "2026-05-27");
  assert.equal(fundingById.get("nunavut-commissioners-arts-award").availability, "closed");
  assert.equal(fundingById.get("nunavut-commissioners-arts-award").deadlineDate, "2025-12-15");
  assert.equal(fundingById.get("nunavut-arts-contributions-2026-27").availability, undefined);
  assert.equal(fundingById.get("nunavut-arts-contributions-2026-27").deadlineDate, "2027-01-31");
  assert.equal(fundingById.get("fca-emergency-grants").deadlineDate, null);
  assert.equal(fundingById.get("nefa-nest-fy27").deadlineDate, "2027-04-01");
  assert.equal(fundingById.get("nysca-support-for-artists-fy27").eligibility.fiscalSponsorRequired, true);
  assert.equal(fundingById.get("usartists-international-2026").eligibility.collectiveRule, "usai_half");
  assert.equal(fundingById.get("haa-saci-2027").eligibility.usPaymentEligibilityRequired, true);
  assert.equal(fundingById.get("haa-saci-2027").deadlineTimeZone, "America/Chicago");
  assert.equal(fundingById.get("haa-festival-grant-2027").deadlineTimeZone, "America/Chicago");
  assert.equal(fundingById.get("haa-saci-2027").availability, "closed");
  assert.equal(fundingById.get("haa-festival-grant-2027").availability, "closed");
  assert.deepEqual(fundingById.get("iac-creative-projects-fy27").residencies, ["illinois_non_chicago"]);
  assert.deepEqual(fundingById.get("austin-elevate-fy27").residencies, ["austin_msa"]);

  assert.ok(festivalRadar.length >= 166);
  assert.equal(new Set(festivalRadar.map((record) => record.id)).size, festivalRadar.length, "Duplicate festival radar id");
  const normalizeRouteKey = (value) => value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\p{P}+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const routeKeys = festivalRadar.map((record) => `${normalizeRouteKey(record.title)}|${normalizeRouteKey(record.city)}`);
  assert.equal(new Set(routeKeys).size, routeKeys.length, "Duplicate normalized festival title and city");

  const sourceOwners = new Map();
  for (const record of festivalRadar) {
    sourceOwners.set(record.sourceUrl, [...(sourceOwners.get(record.sourceUrl) ?? []), record.id]);
    if (record.networkSourceUrl) {
      assert.ok(/^https?:\/\//.test(record.networkSourceUrl), `${record.id}.networkSourceUrl`);
      assert.notEqual(record.networkSourceUrl, record.sourceUrl, `${record.id} repeats its primary source`);
    }
  }
  const allowedSharedSources = new Set([]);
  for (const [sourceUrl, ids] of sourceOwners) {
    if (ids.length > 1) {
      assert.ok(allowedSharedSources.has(sourceUrl), `Unexpected shared festival source: ${sourceUrl} (${ids.join(", ")})`);
    }
  }
  assert.deepEqual(new Set(festivalRadar.map((record) => record.family)), new Set(["circus", "street", "fringe", "film", "showcase"]));
  assert.ok(new Set(festivalRadar.map((record) => record.region)).size >= 6);
  assert.ok(festivalRadar.filter((record) => record.family === "circus").length >= 22);
  assert.ok(festivalRadar.filter((record) => record.family === "street").length >= 9);
  assert.ok(festivalRadar.filter((record) => record.family === "fringe").length >= 40);
  assert.ok(festivalRadar.filter((record) => record.family === "showcase").length >= 13);
  assert.ok(festivalRadar.some((record) => record.id === "caff-touring-lottery-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "bnfn-artist-call-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "contact-ontarois-2027-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "roseq-seasonal-2027-28"));
  assert.ok(festivalRadar.some((record) => record.id === "micc-tour-de-piste-2026-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "tohu-research-creation-residencies-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "valspec-circus-residency-2026-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "contact-ouest-repertoire-2027-28"));
  assert.ok(festivalRadar.some((record) => record.id === "francofete-acadie-2027-28"));
  assert.ok(festivalRadar.some((record) => record.id === "edmonton-fringe-2027-upcoming"));
  assert.ok(festivalRadar.some((record) => record.id === "prague-fringe-2027"));
  assert.ok(festivalRadar.some((record) => record.id === "bergen-fringe-2027"));
  assert.ok(festivalRadar.some((record) => record.id === "dynamo-circus-residency-2027-28"));
  assert.ok(festivalRadar.some((record) => record.id === "fringemtl-2027-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "osac-showcase-2027-upcoming"));
  assert.ok(festivalRadar.some((record) => record.id === "contact-east-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "pacific-contact-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "national-folk-festival-2028-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "out-there-supported-residency-open"));
  assert.ok(festivalRadar.some((record) => record.id === "guelph-fringe-2027-watch"));
  assert.equal(festivalRadar.find((record) => record.id === "porec-street-art-2026").status, "watch");
  assert.equal(festivalRadar.find((record) => record.id === "guelph-fringe-2027-watch").deadlineDate, "2027-02-21");
  assert.equal(festivalRadar.find((record) => record.id === "yukon-fringe-watch").deadlineDate, "2027-03-11");
  assert.match(festivalRadar.find((record) => record.id === "caff-touring-lottery-watch").deadlineLabel.ja, /居住|住所/);
  assert.ok(festivalRadar.some((record) => record.id === "fundy-fringe-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "nogojiwanong-indigenous-fringe-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "mostra-igualada-2027-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "cubadupa-2027-open"));
  assert.ok(festivalRadar.some((record) => record.id === "sixfest-plovdiv-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "ceara-international-circus-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "world-buskers-festival-2027-open"));
  assert.ok(festivalRadar.some((record) => record.id === "buskers-bern-2027-upcoming"));
  assert.ok(festivalRadar.some((record) => record.id === "nelson-fringe-2027-upcoming"));
  assert.ok(festivalRadar.some((record) => record.id === "new-zealand-fringe-2027-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "dublin-fringe-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "masa-festival-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "gwangju-busking-worldcup-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "busan-magic-busking-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "aoca-africa-circus-partner-route-2027"));
  assert.ok(festivalRadar.some((record) => record.id === "santiago-off-international-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "londrina-circus-festival-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "jerusalem-solo-dance-circus-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "beirut-choreography-encounters-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "buffer-fringe-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "south-africa-national-arts-fringe-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "uct-ica-live-art-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "irish-aerial-wild-card-residency-open"));
  assert.ok(festivalRadar.some((record) => record.id === "cirko-w-coproduction-2028-regional"));
  assert.ok(festivalRadar.some((record) => record.id === "feten-gijon-2027-open"));
  assert.ok(festivalRadar.some((record) => record.id === "carthage-theatre-days-2026-open"));
  assert.ok(festivalRadar.some((record) => record.id === "kyoto-art-center-performing-arts-2027-open"));
  assert.ok(festivalRadar.some((record) => record.id === "inaf-norway-2027-open"));
  assert.ok(festivalRadar.some((record) => record.id === "art-explora-paris-2027-upcoming"));
  assert.ok(festivalRadar.some((record) => record.id === "cnd-cite-choreographer-residency-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "art-explora-vila31-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "festilambe-valparaiso-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "zirkushalle-dornbirn-residency-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "le-plongeoir-circus-residency-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "pflasterspektakel-linz-2027-upcoming"));
  assert.ok(festivalRadar.some((record) => record.id === "chalon-dans-la-rue-off-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "villa-albertine-performing-street-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "directors-in-tya-2027-open"));
  assert.ok(festivalRadar.some((record) => record.id === "saison-visiting-fellows-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "kinosaki-performing-arts-air-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "tokas-international-performance-art-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "goyang-street-arts-global-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "newcastle-puppetry-festival-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "immagina-rome-puppetry-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "aviama-puppets-mobility-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "iida-puppet-international-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "dance-now-asia-showcase-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "subotica-childrens-theatre-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "flum-mostar-puppetry-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "banja-luka-childrens-theatre-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "novi-sad-theatre-festival-2027-open"));
  assert.ok(festivalRadar.some((record) => record.id === "solostage-krakow-2026-open"));
  assert.ok(festivalRadar.some((record) => record.id === "puppet-fair-sofia-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "bielsko-puppetry-art-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "destinos-chicago-2026-open"));
  assert.ok(festivalRadar.some((record) => record.id === "unima-passport-prelet-2026-open"));
  assert.ok(festivalRadar.some((record) => record.id === "fiams-saguenay-2027-open"));
  assert.ok(festivalRadar.some((record) => record.id === "smethwick-puppetry-2027-open"));
  assert.ok(festivalRadar.some((record) => record.id === "jskd-cankarjeva-puppetry-2026-open"));
  assert.ok(festivalRadar.some((record) => record.id === "fmtm-programming-route-2027-open"));
  assert.ok(festivalRadar.some((record) => record.id === "pole-marionnette-documentary-residency-open"));
  assert.equal(festivalRadar.find((record) => record.id === "calendureta-2027-upcoming")?.status, "watch");
  assert.ok(festivalRadar.some((record) => record.id === "toyooka-fringe-selection-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "air-taipei-puppetry-2027-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "lize-puppet-residency-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "pole-marionnette-creation-residency-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "titirimadrono-next-watch"));
  assert.ok(!festivalRadar.some((record) => record.id === "beverley-puppet-next-watch"));
  assert.ok(!festivalRadar.some((record) => record.id === "fort-mcmurray-fringe-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "arab-theatre-festival-2027-open"));
  assert.ok(festivalRadar.some((record) => record.id === "unima-abidjan-practice-research-2026-open"));
  assert.ok(festivalRadar.some((record) => record.id === "pesta-boneka-puppet-camp-2026-open"));
  assert.ok(festivalRadar.some((record) => record.id === "eazees-womens-theatre-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "cairo-experimental-theatre-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "physical-festival-chicago-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "puppet-fringe-nyc-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "fitu-unam-international-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "faot-alamos-performing-arts-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "notre-dame-des-prairies-residency-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "orford-music-artist-residencies-open"));
  assert.ok(festivalRadar.some((record) => record.id === "toronto-buskerfest-performer-open"));
  assert.ok(festivalRadar.some((record) => record.id === "waterloo-busker-carnival-performer-open"));
  assert.ok(festivalRadar.some((record) => record.id === "halifax-busker-festival-2027-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "edmonton-street-performers-2027-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "ottawa-buskerfest-performer-inquiry-open"));
  assert.ok(festivalRadar.some((record) => record.id === "alberta-circus-arts-festival-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "festival-far-2027-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "festival-chapo-next-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "cannes-residence-53-open"));
  assert.ok(festivalRadar.some((record) => record.id === "cannes-la-cinef-2027-upcoming"));
  assert.ok(festivalRadar.some((record) => record.id === "cannes-sfc-rendezvous-2027-upcoming"));
  assert.ok(festivalRadar.some((record) => record.id === "iffr-cinemart-2027-open"));
  assert.ok(festivalRadar.some((record) => record.id === "dok-leipzig-short-n-sweet-2026-open"));
  assert.ok(festivalRadar.some((record) => record.id === "teatri-riflessi-2027-open"));
  assert.ok(festivalRadar.some((record) => record.id === "siena-art-institute-2027-open"));
  assert.ok(festivalRadar.some((record) => record.id === "anderson-center-2027-residency-open"));
  assert.ok(festivalRadar.some((record) => record.id === "art-omi-music-2027-upcoming"));
  assert.ok(festivalRadar.some((record) => record.id === "art-omi-writers-2028-watch"));
  assert.ok(festivalRadar.some((record) => record.id === "headlands-air-next-cycle-watch"));
  for (const record of festivalRadar) {
    assert.ok(record.title && record.country && record.city);
    assert.ok(["circus", "street", "fringe", "film", "showcase"].includes(record.family));
    assert.ok(["international", "open_access", "selection", "regional_conditions", "language_conditions", "eligibility_check"].includes(record.participation));
    assert.ok(["open", "upcoming", "watch"].includes(record.status));
    assert.ok(/^https?:\/\//.test(record.sourceUrl));
    assertISODate(record.verifiedAt, `${record.id}.verifiedAt`);
    assertISODate(record.nextCheckDate, `${record.id}.nextCheckDate`);
    assert.ok(record.nextCheckDate >= record.verifiedAt, `${record.id}.nextCheckDate predates verification`);
    if (record.deadlineDate) {
      assertISODate(record.deadlineDate, `${record.id}.deadlineDate`);
      if (["open", "upcoming"].includes(record.status)) {
        assert.ok(record.deadlineDate >= record.verifiedAt, `${record.id} was verified as ${record.status} after its deadline`);
      }
    }
    if (Object.hasOwn(record, "openDate")) {
      assert.ok(record.decisionGuide, `${record.id}.openDate requires a decision guide`);
      assert.equal(record.status, "upcoming", `${record.id}.openDate requires upcoming status`);
      assertISODate(record.openDate, `${record.id}.openDate`);
      assert.ok(record.openDate > record.verifiedAt, `${record.id}.openDate must follow verification`);
      if (record.deadlineDate) {
        assert.ok(record.openDate <= record.deadlineDate, `${record.id}.openDate must not fall after its deadline`);
      }
    }
    if (record.deadlineTimeZone) {
      assert.ok(record.deadlineDate, `${record.id}.deadlineTimeZone requires deadlineDate`);
      assert.ok(typeof record.deadlineTimeZone === "string", `${record.id}.deadlineTimeZone`);
    }
    if (["open", "upcoming"].includes(record.status) && record.deadlineDate && record.nextCheckDate) {
      assert.ok(record.nextCheckDate <= record.deadlineDate, `${record.id}.nextCheckDate must not fall after its deadline`);
    }
    for (const language of ["fr", "en", "ja"]) {
      assert.ok(record.deadlineLabel[language], `${record.id}.deadlineLabel.${language}`);
    }
    if (record.linkedOpportunityId) {
      assert.ok(opportunities.some((opportunity) => opportunity.id === record.linkedOpportunityId), `${record.id}.linkedOpportunityId`);
    }
    if (record.decisionGuide) {
      assert.ok(["supported", "conditional", "self_funded", "verify", "not_direct"].includes(record.decisionGuide.quebecAssessment.state));
      for (const language of ["fr", "en", "ja"]) {
        assert.ok(record.decisionGuide.access[language], `${record.id}.decisionGuide.access.${language}`);
        assert.ok(record.decisionGuide.applicantCost[language], `${record.id}.decisionGuide.applicantCost.${language}`);
        assert.ok(record.decisionGuide.organizerSupport[language], `${record.id}.decisionGuide.organizerSupport.${language}`);
        assert.ok(record.decisionGuide.quebecAssessment.note[language], `${record.id}.decisionGuide.quebecAssessment.note.${language}`);
      }
    }
    if (record.fundingReview) {
      assert.ok(["suggested", "reviewed_no_match", "pending_terms"].includes(record.fundingReview.status));
      assertISODate(record.fundingReview.verifiedAt, `${record.id}.fundingReview.verifiedAt`);
      assert.ok(record.fundingReview.verifiedAt >= record.verifiedAt, `${record.id}.fundingReview predates route verification`);
      for (const language of ["fr", "en", "ja"]) {
        assert.ok(record.fundingReview.note[language], `${record.id}.fundingReview.note.${language}`);
      }
      if (record.fundingReview.status === "suggested") {
        assert.ok(record.fundingReview.fundingMatches.length > 0, `${record.id} needs at least one reviewed funding lead`);
      } else {
        assert.equal(record.fundingReview.fundingMatches.length, 0, `${record.id} must not link funding without sufficient evidence`);
      }
      for (const match of record.fundingReview.fundingMatches) {
        assert.ok(fundingIds.has(match.fundingId), `Missing radar funding record: ${record.id} -> ${match.fundingId}`);
        assert.ok(["possible", "conditional", "verify"].includes(match.state));
        for (const language of ["fr", "en", "ja"]) {
          assert.ok(match.note[language], `${record.id}.${match.fundingId}.note.${language}`);
        }
      }
    }
  }

  const festivalRadarById = new Map(festivalRadar.map((record) => [record.id, record]));
  assert.equal(festivalRadarById.get("dok-leipzig-short-n-sweet-2026-open")?.status, "watch");
  assert.equal(festivalRadarById.get("padimai-oops-onchain-residency-2026-open")?.status, "watch");
  assert.equal(festivalRadarById.get("plexus-remote-residency-2026-open")?.deadlineDate, "2026-12-30");
  assert.equal(festivalRadarById.get("confluence-of-myths-tra-vinh-2026-open")?.status, "watch");
  assert.equal(festivalRadarById.get("airvine-kyoto-sea-creators-2026-open")?.status, "watch");
  assert.equal(festivalRadarById.get("guadalajara-film-2027")?.deadlineDate, undefined);
  assert.equal(festivalRadarById.get("cirko-w-coproduction-2028-regional")?.deadlineTimeZone, "EEST (UTC+3)");
  assert.equal(festivalRadarById.get("kyoto-art-center-performing-arts-2027-open")?.deadlineTimeZone, "JST");
  assert.equal(festivalRadarById.get("fifdh-2027")?.deadlineTimeZone, "CET (as published)");
  assert.equal(festivalRadarById.get("sxsw-film-2027")?.deadlineTimeZone, "Official conflict: CT/PT");
  assert.equal(festivalRadarById.get("sundance-film-2027")?.deadlineTimeZone, "PST (as published)");
  assert.equal(festivalRadarById.get("iffr-2027")?.deadlineTimeZone, "CEST");
  assert.equal(festivalRadarById.get("prague-fringe-2027")?.deadlineTimeZone, "HST (as published)");
  assert.equal(festivalRadarById.get("institut-francais-cite-arts-residency-2027-open")?.deadlineTimeZone, "CET (as published)");
  assert.equal(festivalRadarById.get("performnord-2027-open")?.deadlineTimeZone, "CET (as published)");

  // 2026-12-25: 見直しの予定日を過ぎた「募集中・開始予定」24件を公式と照らした
  const edmontonIndoor = festivalRadarById.get("edmonton-fringe-2027-upcoming");
  assert.equal(edmontonIndoor?.status, "watch");
  assert.equal(edmontonIndoor?.deadlineDate, "2026-11-23");
  assert.match(edmontonIndoor?.decisionGuide.applicantCost.ja, /892\.50カナダドル/);
  const buskersBern = festivalRadarById.get("buskers-bern-2027-upcoming");
  assert.equal(buskersBern?.status, "open");
  assert.equal(buskersBern?.deadlineDate, null);
  assert.equal(buskersBern?.decisionGuide.quebecAssessment.state, "conditional");
  // 2026-12-25: 要項の PDF 4つ（Bern・Sankofa・Circo Fest・Cité）と照らした
  assert.match(buskersBern?.deadlineLabel.en, /cannot cover a trip from outside Europe on its own/);
  assert.doesNotMatch(buskersBern?.decisionGuide.applicantCost.ja, /2026年の参加条件/);
  assert.match(festivalRadarById.get("sankofa-square-busker-program-2026-27-open")?.decisionGuide.organizerSupport.ja, /発電機は使えません/);
  assert.match(festivalRadarById.get("circo-fest-canada-2027-open")?.decisionGuide.access.ja, /ディアボロ/);
  assert.match(festivalRadarById.get("cite-arts-2-12-residency-2027-28-open")?.decisionGuide.applicantCost.en, /€11,880/);
  const circaResidency = festivalRadarById.get("circa-residencies-2027-28");
  assert.match(circaResidency?.deadlineLabel.en, /first quarter of 2027/);
  assert.match(circaResidency?.fundingReview.note.en, /first quarter of 2027/);
  assert.match(festivalRadarById.get("brooklyn-film-2027")?.deadlineLabel.en, /Extended deadline for all categories: March 13, 2027/);
  assert.match(festivalRadarById.get("ludwigsburg-street-music-festival-2027-upcoming")?.deadlineLabel.ja, /2027年6月18〜20日/);
  assert.match(festivalRadarById.get("peru-bienal-integral-art-residence-2026-open")?.decisionGuide.organizerSupport.ja, /14日、28日、42日/);
  assert.match(festivalRadarById.get("artudio-nepal-2026-27-open")?.decisionGuide.applicantCost.ja, /3か月2,100米ドル/);

  const radarDecisionGuideIds = [
    "buskers-bern-2027-upcoming",
    "toronto-fringe-2027",
    "contact-ontarois-2027-watch",
    "halifax-busker-festival-2027-watch",
    "edmonton-street-performers-2027-watch",
    "caff-touring-lottery-watch",
    "ottawa-fringe-2027-watch",
    "edmonton-fringe-2027-upcoming",
    "victoria-fringe-2027-watch",
    "tohu-research-creation-residencies-watch",
    "vancouver-fringe-2027-upcoming",
    "fringemtl-2027-watch",
    "festival-chapo-next-watch",
    "idfa-forum-2026",
    "jskd-cankarjeva-puppetry-2026-open",
    "sxsw-film-2027",
    "fifdh-2027",
    "feten-gijon-2027-open",
    "imaginarius-2027",
    "carthage-theatre-days-2026-open",
    "circusstad-circunstruction-15",
    "contact-ouest-repertoire-2027-28",
    "kyoto-art-center-performing-arts-2027-open",
    "smethwick-puppetry-2027-open",
    "solostage-krakow-2026-open",
    "adelaide-fringe-2027",
    "cairo-film-2026",
    "cubadupa-2027-open",
    "rideau-showcase-watch",
    "prague-fringe-2027",
    "nelson-fringe-2027-upcoming",
    "new-zealand-fringe-2027-watch",
    "cirko-w-coproduction-2028-regional",
    "guadalajara-film-2027",
    "bergen-fringe-2027",
    "inaf-norway-2027-open",
    "francofete-acadie-2027-28",
    "cinars-biennale-2026-official-watch",
    "roseq-rencontre-automne-2026-watch",
    "micc-tour-de-piste-2026-watch",
    "festival-far-2027-watch",
    "en-piste-circulation-releve-2026-watch",
    "en-piste-trajectoire-cirque-2026-watch",
    "en-piste-mon-premier-micc-2026-watch",
    "en-piste-prix-propulsion-2026-watch",
    "en-piste-mentorat-pancanadien-2026-watch",
    "valspec-circus-residency-2026-watch",
    "garage-hochelaga-residency-watch",
    "notre-dame-des-prairies-residency-next-watch",
    "nuit-blanche-toronto-watch",
    "calgary-fringe-amv-watch",
    "yukon-fringe-watch",
    "winnipeg-fringe-2027-upcoming",
    "sherbrooke-ftms-2027-watch",
    "alberta-showcase-2027-watch",
    "osac-showcase-2027-upcoming",
    "contact-east-next-watch",
    "pacific-contact-next-watch",
    "manitoba-showcase-next-watch",
    "halifax-fringe-2027-watch",
    "saskatoon-fringe-2027-watch",
    "hamilton-fringe-2027-watch",
    "guelph-fringe-2027-watch",
    "on-the-edge-fringe-next-watch",
    "unima-abidjan-practice-research-2026-open",
    "ypam-fringe-2027",
    "cirque-de-demain-2027",
    "edinburgh-fringe-2026",
    "sundance-film-2027",
    "iffr-2027",
    "brooklyn-film-2027",
    "idfa-docs-for-sale-2026",
    "cinars-off-2026",
    "tallinn-fringe-2026-open",
    "dynamo-circus-residency-2027-28",
    "out-there-supported-residency-open",
    "world-buskers-festival-2027-open",
    "aoca-africa-circus-partner-route-2027",
    "irish-aerial-wild-card-residency-open",
    "directors-in-tya-2027-open",
    "novi-sad-theatre-festival-2027-open",
    "fiams-saguenay-2027-open",
    "fmtm-programming-route-2027-open",
    "pole-marionnette-documentary-residency-open",
    "arab-theatre-festival-2027-open",
    "unima-passport-prelet-2026-open",
    "pesta-boneka-puppet-camp-2026-open",
    "lize-puppet-residency-next-watch",
    "orford-music-artist-residencies-open",
    "toronto-buskerfest-performer-open",
    "waterloo-busker-carnival-performer-open",
    "ottawa-buskerfest-performer-inquiry-open",
    "roseq-seasonal-2027-28",
    "ikf-freiburg-public-space-2027-open",
    "city-of-wings-ypres-2027-watch",
    "strassen-kunst-festival-partenkirchen-2027-upcoming",
    "pannz-arts-market-2027-upcoming",
    "without-walls-2027-watch",
    "wmf-bologna-buskers-2027-open",
    "main-street-fort-worth-entertainers-2027-open",
    "australia-national-folk-festival-2027-watch",
    "campus-pcs-artistic-residencies-next-watch",
    "ramdam-second-semester-2027-upcoming",
    "fringe-world-perth-2027-open",
    "apap-up-next-2027-open",
    "sankofa-square-busker-program-2026-27-open",
    "caledonia-fair-entertainment-2026-open",
    "banff-independent-theatre-dance-2027-28-upcoming",
    "asheville-fringe-arts-2027-open",
    "tucson-fringe-2027-open",
    "jolt-performing-arts-festival-2027-open",
    "subscena-performance-residency-2027-open",
    "visegrad-performing-artist-residency-2027-upcoming",
    "circo-fest-canada-2027-open",
    "neffa-festival-performer-2027-upcoming",
    "institut-francais-cite-arts-residency-2027-open",
    "performnord-2027-open",
    "cirque-du-soleil-performer-casting-open",
    "les-7-doigts-artist-casting-open",
    "machine-de-cirque-artist-casting-open",
    "cirque-eloize-artist-profile-open",
    "cirque-eloize-artistic-residency-open",
    "lyra-bright-wild-2027-circus-commission-open",
    "cirkusexpo-2027-pitch-preview-upcoming",
    "rosas-artist-residency-2027-28-upcoming",
    "tehran-mobarak-puppet-festival-2026-open",
    "perform-europe-2026-28-touring-open",
    "ludwigsburg-street-music-festival-2027-upcoming",
    "arteventura-artist-residency-2027-open",
    "eofa-art-stories-residency-2027-open",
    "swiss-circus-arts-network-residency-2027-28-open",
    "zirkusquartier-zurich-residency-2027-28-open",
    "cite-arts-2-12-residency-2027-28-open",
    "charleville-off-de-rue-2027-open",
    "klang-music-movement-2027-open",
    "festival-animated-objects-incubator-2026-28-open",
    "yaddo-performance-residency-nov-2026-jun-2027-open",
    "bogliasco-fellowships-next-cycle-upcoming",
    "macdowell-spring-summer-2027-upcoming",
    "millay-arts-core-residency-april-july-open",
    "ucross-fall-2027-residency-upcoming",
    "cannes-residence-53-open",
    "cannes-la-cinef-2027-upcoming",
    "cannes-sfc-rendezvous-2027-upcoming",
    "iffr-cinemart-2027-open",
    "dok-leipzig-short-n-sweet-2026-open",
    "teatri-riflessi-2027-open",
    "siena-art-institute-2027-open",
    "anderson-center-2027-residency-open",
    "art-omi-music-2027-upcoming",
    "art-omi-writers-2028-watch",
    "headlands-air-next-cycle-watch",
    "bayimba-future-imaginations-2026-open",
    "sacatar-2027-open",
    "artudio-nepal-2026-27-open",
    "hayama-artist-residency-2027-open",
    "berlinale-talents-2027-open",
    "rondo-mexico-2027-upcoming",
    "bundanon-air-2028-watch",
    "bayimba-festival-next-watch",
    "jomba-open-horizons-next-watch",
    "biennale-college-cinema-next-watch",
    "air-taipei-general-next-watch",
    "sharjah-foundation-residency-next-watch",
    "sharjah-film-platform-grant-next-watch",
    "platform-dali-2027-open",
    "otte1-scholarships-2027-open",
    "cusp-reykjavik-2027-open",
    "piar-kumasi-2027-next-watch",
    "onassis-air-2026-27-next-watch",
    "drift-choreography-2027-open",
    "playful-obscura-accra-next-watch",
    "saw-singapore-2027-next-watch",
    "file-not-found-global-archives-next-watch",
    "tabakalera-asts-2026-next-watch",
    "creative-nz-berlin-visual-arts-2027-watch",
    "oolite-home-away-johannesburg-2027-watch",
    "sacatar-africa-bahia-mundo-next-watch",
    "grotta-air-spain-2027-open",
    "acc-creators-gwangju-2026-next-watch",
    "khoj-international-residency-2026-next-watch",
    "pivo-salvador-2026-next-watch",
    "arcus-ibaraki-2026-next-watch",
    "acac-aomori-eat-2026-next-watch",
    "arts-house-warehouse-residency-2026-27-next-watch",
    "bodhi-khaya-artist-residency-2026-next-watch",
    "peru-bienal-integral-art-residence-2026-open",
    "cultural-foundation-abu-dhabi-art-residency-2026-next-watch",
    "sam-residencies-cycle-4-2027-28-open",
    "casa-wabi-artreview-prize-2027-next-watch",
    "421-arts-campus-residency-2026-next-watch",
    "mora-monterrey-2026-next-watch",
    "bestiario-oaxaca-2026-next-watch",
    "padimai-oops-onchain-residency-2026-open",
    "cpr-north-africa-curatorial-research-2026-next-watch",
    "nesr-luanda-2026-next-watch",
    "oceania-pacific-arts-residency-2026-next-watch",
    "plexus-remote-residency-2026-open",
    "tokyo-biennale-social-dive-2027-open",
    "light-work-air-2028-next-watch",
    "aiav-fellowship-2026-next-watch",
    "air-3331-tokyo-open",
    "ubuntu-art-residency-2027-next-watch",
    "tainan-tsung-yeh-air-2027-open",
    "tainan-soulangh-air-2027-open",
    "spier-light-art-2027-next-watch",
    "casa-na-ilha-multidisciplinary-2027-open",
    "art-junction-udaipur-2026-27-open",
    "guyan-painting-village-2026-next-watch",
    "green-olive-arts-2027-open",
    "nawat-fes-2027-28-next-watch",
    "greenhills-wa-residency-2026-open",
    "proyecto-ace-international-residency-2026-27-open",
    "salamanaca-artists-cottage-2028-next-watch",
    "casa-belgrado-collective-2026-open",
    "a4-chengdu-2027-open",
    "bigci-blue-mountains-open",
    "yasmine-laraqui-casablanca-open",
    "we-che-patagonia-2026-27-open",
    "raro-bogota-2027-next-watch",
    "new-air-yokohama-2026-next-watch",
    "faam-fukuoka-air-2026-next-watch",
    "studio-88-chiang-mai-summer-2026-next-watch",
    "mexico-cultura-calq-exchange-2026-next-watch",
    "beirut-art-center-room-practice-2026-next-watch",
    "mawred-wijhat-2026-next-watch",
    "hayy-jameel-studios-2026-next-watch",
    "stias-artist-in-residence-2028-open",
    "rimbun-dahan-sea-residency-2026-next-watch",
    "iti-singapore-residency-2026-next-watch",
    "sam-rit-thailand-2026-27-open",
    "halaqat-hiba-noun-2026-next-watch",
    "halaqat-goethe-cairo-comics-2026-next-watch",
    "halaqat-drum-jam-amman-2026-next-watch",
    "halaqat-queens-collective-marrakesh-2026-next-watch",
    "halaqat-irtijal-rabat-2026-next-watch",
    "halaqat-amalgam-bodygrids-2026-next-watch",
    "halaqat-goethe-cairo-new-media-2026-next-watch",
    "halaqat-hunna-motherlands-2026-next-watch",
    "esplanade-performing-arts-research-2026-next-watch",
    "airvine-kyoto-sea-creators-2026-open",
    "africa-institute-tejumola-writers-2026-next-watch",
    "espace-brownstone-latin-america-2027-open",
    "cite-arts-kota-indonesia-2026-open",
    "cite-arts-andes-sena-chile-2026-next-watch",
    "gas-fellowship-african-diaspora-farm-2026-next-watch",
    "gas-fellowship-nigerian-emerging-visual-2026-next-watch",
    "gas-fellowship-nigerian-arts-writer-2026-next-watch",
    "gas-fellowship-us-based-farm-2026-next-watch",
    "ibermusicas-artist-researcher-residencies-2026-open",
    "iberescena-creation-residency-2026-next-watch",
    "ramdam-extended-possibilities-2027-next-watch",
    "goethe-africa-europe-mobility-grants-2026-open",
    "goethe-file-not-found-arquives-toronto-2026-next-watch",
    "goethe-file-not-found-cmaa-beijing-2026-next-watch",
    "goethe-file-not-found-saha-johannesburg-2026-next-watch",
    "goethe-file-not-found-acervo-bajuba-sao-paulo-2026-next-watch",
    "goethe-file-not-found-kcac-erbil-2026-next-watch",
    "goethe-file-not-found-mnac-lisbon-2026-next-watch",
    "goethe-file-not-found-documenta-kassel-2026-next-watch",
    "goethe-file-not-found-arsenal-berlin-2026-next-watch",
    "goethe-file-not-found-imagine-ic-amsterdam-2026-next-watch",
    "goethe-file-not-found-veha-podlasie-2026-next-watch",
    "goethe-project-space-southern-africa-2026-next-watch",
    "goethe-networks-of-belonging-east-africa-2026-next-watch",
    "deniz-villalari-ecological-crossings-2026-next-watch",
    "confluence-of-myths-tra-vinh-2026-open",
    "every-body-in-motion-vietnam-2026-next-watch",
    "truth-lab-southern-africa-2026-next-watch",
    "goethe-gallery-johannesburg-2026-next-watch",
    "tampa-fringe-2027",
    "pflasterspektakel-linz-2027-upcoming",
    "neuchatel-buskers-next-upcoming",
    "amsterdam-fringe-2027",
    "brighton-fringe-2027-watch",
    "orlando-fringe-watch",
    "fundy-fringe-next-watch",
    "island-fringe-pei-next-watch",
    "san-diego-fringe-next-watch",
    "dublin-fringe-next-watch",
    "zirkushalle-dornbirn-residency-next-watch",
    "chalon-dans-la-rue-off-next-watch",
    "aviama-puppets-mobility-next-watch",
    "villa-albertine-performing-street-next-watch",
    "salieri-circus-award-next-watch",
    "flum-mostar-puppetry-next-watch",
    "subotica-childrens-theatre-next-watch",
    "singapore-fringe-watch",
    "nanaimo-fringe-next-watch",
    "cairo-experimental-theatre-next-watch",
    "le-plongeoir-circus-residency-next-watch",
    "aurillac-compagnies-watch",
  ];
  assert.equal(festivalRadar.filter((record) => record.decisionGuide).length, radarDecisionGuideIds.length);
  assert.equal(festivalRadar.filter((record) => record.status === "open" && !record.decisionGuide).length, 0, "Every open radar record must expose a practical decision guide");
  for (const id of radarDecisionGuideIds) {
    const record = festivalRadar.find((item) => item.id === id);
    assert.ok(record?.decisionGuide, `${id} must expose a practical decision guide`);
    assert.ok(record.verifiedAt >= "2026-07-22", `${id} decision guide must use the current source audit`);
  }
  assert.equal(festivalRadarById.get("tehran-mobarak-puppet-festival-2026-open")?.deadlineDate, "2026-08-01");
  assert.equal(festivalRadarById.get("tehran-mobarak-puppet-festival-2026-open")?.status, "watch");
  assert.equal(festivalRadarById.get("tehran-mobarak-puppet-festival-2026-open")?.decisionGuide.quebecAssessment.state, "conditional");
  assert.match(festivalRadarById.get("tehran-mobarak-puppet-festival-2026-open")?.decisionGuide.access.ja, /国籍・居住地制限/);
  assert.equal(festivalRadarById.get("perform-europe-2026-28-touring-open")?.deadlineTimeZone, "CEST");
  assert.equal(festivalRadarById.get("perform-europe-2026-28-touring-open")?.decisionGuide.quebecAssessment.state, "not_direct");
  assert.match(festivalRadarById.get("perform-europe-2026-28-touring-open")?.decisionGuide.organizerSupport.ja, /上限60,000ユーロ/);
  assert.equal(festivalRadarById.get("ludwigsburg-street-music-festival-2027-upcoming")?.status, "upcoming");
  assert.equal(festivalRadarById.get("ludwigsburg-street-music-festival-2027-upcoming")?.deadlineDate, null);
  assert.equal(festivalRadarById.get("ludwigsburg-street-music-festival-2027-upcoming")?.decisionGuide.quebecAssessment.state, "verify");
  assert.equal(festivalRadarById.get("arteventura-artist-residency-2027-open")?.status, "open");
  assert.equal(festivalRadarById.get("arteventura-artist-residency-2027-open")?.deadlineDate, null);
  assert.equal(festivalRadarById.get("arteventura-artist-residency-2027-open")?.decisionGuide.quebecAssessment.state, "self_funded");
  assert.match(festivalRadarById.get("arteventura-artist-residency-2027-open")?.decisionGuide.applicantCost.ja, /1,440ユーロ/);
  assert.equal(festivalRadarById.get("eofa-art-stories-residency-2027-open")?.deadlineTimeZone, "UTC+2 (as published)");
  assert.equal(festivalRadarById.get("eofa-art-stories-residency-2027-open")?.decisionGuide.quebecAssessment.state, "supported");
  assert.match(festivalRadarById.get("eofa-art-stories-residency-2027-open")?.decisionGuide.organizerSupport.ja, /月額1,400スイスフラン/);
  assert.equal(festivalRadarById.get("swiss-circus-arts-network-residency-2027-28-open")?.participation, "regional_conditions");
  assert.equal(festivalRadarById.get("swiss-circus-arts-network-residency-2027-28-open")?.decisionGuide.quebecAssessment.state, "not_direct");
  assert.match(festivalRadarById.get("swiss-circus-arts-network-residency-2027-28-open")?.decisionGuide.organizerSupport.ja, /ソロ500、デュオ900、トリオ1,200、4人以上のグループ1,500/);
  assert.equal(festivalRadarById.get("cite-arts-2-12-residency-2027-28-open")?.deadlineDate, "2027-01-18");
  assert.equal(festivalRadarById.get("charleville-off-de-rue-2027-open")?.deadlineDate, "2027-01-29");
  assert.equal(festivalRadarById.get("charleville-off-de-rue-2027-open")?.decisionGuide.quebecAssessment.state, "self_funded");
  assert.match(festivalRadarById.get("charleville-off-de-rue-2027-open")?.deadlineLabel.ja, /1つの会場を運営する団体の募集は別にあり、締切は2027年1月15日/);
  assert.equal(festivalRadarById.get("cite-arts-2-12-residency-2027-28-open")?.decisionGuide.quebecAssessment.state, "self_funded");
  assert.match(festivalRadarById.get("cite-arts-2-12-residency-2027-28-open")?.decisionGuide.applicantCost.ja, /月635〜990ユーロ/);
  assert.equal(festivalRadarById.get("zirkusquartier-zurich-residency-2027-28-open")?.deadlineDate, "2027-05-01");
  assert.equal(festivalRadarById.get("zirkusquartier-zurich-residency-2027-28-open")?.decisionGuide.quebecAssessment.state, "verify");
  assert.match(festivalRadarById.get("zirkusquartier-zurich-residency-2027-28-open")?.decisionGuide.applicantCost.ja, /Swiss Circus Arts Network の滞在とは別の募集/);
  assert.equal(festivalRadarById.get("klang-music-movement-2027-open")?.deadlineDate, "2026-09-01");
  assert.equal(festivalRadarById.get("klang-music-movement-2027-open")?.decisionGuide.quebecAssessment.state, "conditional");
  assert.match(festivalRadarById.get("klang-music-movement-2027-open")?.decisionGuide.organizerSupport.ja, /制作費と出演者フィー/);
  assert.equal(festivalRadarById.get("festival-animated-objects-incubator-2026-28-open")?.participation, "regional_conditions");
  assert.equal(festivalRadarById.get("festival-animated-objects-incubator-2026-28-open")?.status, "watch");
  assert.equal(festivalRadarById.get("festival-animated-objects-incubator-2026-28-open")?.decisionGuide.quebecAssessment.state, "not_direct");
  assert.match(festivalRadarById.get("festival-animated-objects-incubator-2026-28-open")?.decisionGuide.organizerSupport.ja, /開発フィー1,000カナダドル/);
  assert.equal(festivalRadarById.get("yaddo-performance-residency-nov-2026-jun-2027-open")?.deadlineDate, "2026-12-20");
  assert.equal(festivalRadarById.get("yaddo-performance-residency-nov-2026-jun-2027-open")?.status, "watch");
  assert.equal(festivalRadarById.get("yaddo-performance-residency-nov-2026-jun-2027-open")?.participation, "international");
  assert.equal(festivalRadarById.get("yaddo-performance-residency-nov-2026-jun-2027-open")?.decisionGuide.quebecAssessment.state, "supported");
  assert.match(festivalRadarById.get("yaddo-performance-residency-nov-2026-jun-2027-open")?.decisionGuide.organizerSupport.ja, /個室、食事、専用スタジオ/);
  assert.equal(festivalRadarById.get("bogliasco-fellowships-next-cycle-upcoming")?.status, "upcoming");
  assert.equal(festivalRadarById.get("bogliasco-fellowships-next-cycle-upcoming")?.deadlineDate, null);
  assert.equal(festivalRadarById.get("bogliasco-fellowships-next-cycle-upcoming")?.participation, "international");
  assert.equal(festivalRadarById.get("bogliasco-fellowships-next-cycle-upcoming")?.decisionGuide.quebecAssessment.state, "supported");
  assert.match(festivalRadarById.get("bogliasco-fellowships-next-cycle-upcoming")?.decisionGuide.organizerSupport.ja, /住居、全食事、制作場所/);
  assert.equal(festivalRadarById.get("macdowell-spring-summer-2027-upcoming")?.status, "upcoming");
  assert.equal(festivalRadarById.get("macdowell-spring-summer-2027-upcoming")?.deadlineDate, "2027-02-10");
  assert.equal(festivalRadarById.get("macdowell-spring-summer-2027-upcoming")?.participation, "international");
  assert.equal(festivalRadarById.get("macdowell-spring-summer-2027-upcoming")?.decisionGuide.quebecAssessment.state, "supported");
  assert.match(festivalRadarById.get("macdowell-spring-summer-2027-upcoming")?.decisionGuide.organizerSupport.ja, /上限1,500米ドル/);
  assert.equal(festivalRadarById.get("millay-arts-core-residency-april-july-open")?.status, "open");
  assert.equal(festivalRadarById.get("millay-arts-core-residency-april-july-open")?.deadlineDate, "2027-03-01");
  assert.equal(festivalRadarById.get("millay-arts-core-residency-april-july-open")?.deadlineTimeZone, "EST (as published)");
  assert.equal(festivalRadarById.get("millay-arts-core-residency-april-july-open")?.decisionGuide.quebecAssessment.state, "conditional");
  assert.match(festivalRadarById.get("millay-arts-core-residency-april-july-open")?.decisionGuide.organizerSupport.ja, /食材、調理済みの共同夕食/);
  assert.equal(festivalRadarById.get("ucross-fall-2027-residency-upcoming")?.status, "open");
  assert.equal(festivalRadarById.get("ucross-fall-2027-residency-upcoming")?.deadlineDate, "2027-01-15");
  assert.equal(festivalRadarById.get("ucross-fall-2027-residency-upcoming")?.deadlineTimeZone, "MT (as published)");
  assert.equal(festivalRadarById.get("ucross-fall-2027-residency-upcoming")?.participation, "international");
  assert.equal(festivalRadarById.get("ucross-fall-2027-residency-upcoming")?.decisionGuide.quebecAssessment.state, "supported");
  assert.match(festivalRadarById.get("ucross-fall-2027-residency-upcoming")?.decisionGuide.organizerSupport.ja, /1,500米ドル/);
  assert.equal(festivalRadarById.get("tampa-fringe-2027")?.decisionGuide.quebecAssessment.state, "conditional");
  assert.match(festivalRadarById.get("tampa-fringe-2027")?.decisionGuide.applicantCost.ja, /225米ドル/);
  assert.equal(festivalRadarById.get("pflasterspektakel-linz-2027-upcoming")?.decisionGuide.quebecAssessment.state, "supported");
  assert.match(festivalRadarById.get("pflasterspektakel-linz-2027-upcoming")?.decisionGuide.organizerSupport.ja, /30ユーロの日当/);
  assert.equal(festivalRadarById.get("neuchatel-buskers-next-upcoming")?.decisionGuide.quebecAssessment.state, "verify");
  assert.match(festivalRadarById.get("neuchatel-buskers-next-upcoming")?.decisionGuide.applicantCost.ja, /出演料は無く/);
  assert.equal(festivalRadar.find((record) => record.id === "valspec-circus-residency-2026-watch").deadlineDate, "2026-11-22");
  assert.equal(festivalRadar.find((record) => record.id === "orford-music-artist-residencies-open").decisionGuide.quebecAssessment.state, "self_funded");
  assert.match(festivalRadar.find((record) => record.id === "orford-music-artist-residencies-open").decisionGuide.applicantCost.ja, /2,984\.29カナダドル/);
  assert.match(festivalRadar.find((record) => record.id === "orford-music-artist-residencies-open").decisionGuide.organizerSupport.ja, /20〜40％/);
  assert.equal(festivalRadar.find((record) => record.id === "toronto-buskerfest-performer-open").decisionGuide.quebecAssessment.state, "verify");
  assert.match(festivalRadar.find((record) => record.id === "toronto-buskerfest-performer-open").networkSourceUrl, /performer_application/);
  assert.equal(festivalRadar.find((record) => record.id === "waterloo-busker-carnival-performer-open").decisionGuide.quebecAssessment.state, "verify");
  assert.equal(festivalRadar.find((record) => record.id === "ottawa-buskerfest-performer-inquiry-open").decisionGuide.quebecAssessment.state, "verify");
  assert.match(festivalRadar.find((record) => record.id === "ottawa-buskerfest-performer-inquiry-open").deadlineLabel.ja, /締切日、出演料、受入条件の記載はありません/);
  assert.equal(festivalRadar.find((record) => record.id === "circusstad-circunstruction-15").decisionGuide.quebecAssessment.state, "not_direct");
  assert.equal(festivalRadar.find((record) => record.id === "imaginarius-2027").decisionGuide.quebecAssessment.state, "supported");
  assert.equal(festivalRadar.find((record) => record.id === "imaginarius-2027").status, "watch");
  assert.equal(festivalRadar.find((record) => record.id === "idfa-forum-2026").decisionGuide.quebecAssessment.state, "self_funded");
  assert.match(festivalRadar.find((record) => record.id === "idfa-forum-2026").decisionGuide.applicantCost.ja, /475ユーロ/);
  assert.equal(festivalRadar.find((record) => record.id === "sxsw-film-2027").decisionGuide.quebecAssessment.state, "self_funded");
  assert.match(festivalRadar.find((record) => record.id === "sxsw-film-2027").decisionGuide.applicantCost.ja, /125／90米ドル/);
  assert.equal(festivalRadar.find((record) => record.id === "fifdh-2027").decisionGuide.quebecAssessment.state, "conditional");
  assert.match(festivalRadar.find((record) => record.id === "fifdh-2027").decisionGuide.applicantCost.ja, /200スイスフラン/);
  assert.equal(festivalRadar.find((record) => record.id === "solostage-krakow-2026-open").decisionGuide.quebecAssessment.state, "self_funded");
  assert.equal(festivalRadar.find((record) => record.id === "cairo-film-2026").decisionGuide.quebecAssessment.state, "verify");
  assert.equal(festivalRadar.find((record) => record.id === "cubadupa-2027-open").decisionGuide.quebecAssessment.state, "verify");
  assert.equal(festivalRadar.find((record) => record.id === "adelaide-fringe-2027").decisionGuide.quebecAssessment.state, "self_funded");
  assert.equal(festivalRadar.find((record) => record.id === "rideau-showcase-watch").decisionGuide.quebecAssessment.state, "verify");
  assert.equal(festivalRadar.find((record) => record.id === "prague-fringe-2027").decisionGuide.quebecAssessment.state, "self_funded");
  assert.equal(festivalRadar.find((record) => record.id === "nelson-fringe-2027-upcoming").decisionGuide.quebecAssessment.state, "self_funded");
  assert.equal(festivalRadar.find((record) => record.id === "new-zealand-fringe-2027-watch").decisionGuide.quebecAssessment.state, "self_funded");
  assert.equal(festivalRadar.find((record) => record.id === "cirko-w-coproduction-2028-regional").decisionGuide.quebecAssessment.state, "not_direct");
  assert.equal(festivalRadar.find((record) => record.id === "guadalajara-film-2027").decisionGuide.quebecAssessment.state, "verify");
  assert.equal(festivalRadar.find((record) => record.id === "bergen-fringe-2027").decisionGuide.quebecAssessment.state, "conditional");
  assert.equal(festivalRadar.find((record) => record.id === "inaf-norway-2027-open").decisionGuide.quebecAssessment.state, "conditional");
  assert.equal(festivalRadar.find((record) => record.id === "francofete-acadie-2027-28").decisionGuide.quebecAssessment.state, "self_funded");
  assert.equal(festivalRadar.find((record) => record.id === "unima-abidjan-practice-research-2026-open").decisionGuide.quebecAssessment.state, "conditional");
  assert.equal(festivalRadar.find((record) => record.id === "ypam-fringe-2027").decisionGuide.quebecAssessment.state, "self_funded");
  assert.equal(festivalRadar.find((record) => record.id === "cirque-de-demain-2027").decisionGuide.quebecAssessment.state, "verify");
  assert.equal(festivalRadar.find((record) => record.id === "edinburgh-fringe-2026").decisionGuide.quebecAssessment.state, "self_funded");
  assert.equal(festivalRadar.find((record) => record.id === "idfa-docs-for-sale-2026").decisionGuide.quebecAssessment.state, "conditional");
  assert.equal(festivalRadar.find((record) => record.id === "dynamo-circus-residency-2027-28").decisionGuide.quebecAssessment.state, "conditional");
  assert.equal(festivalRadar.find((record) => record.id === "aoca-africa-circus-partner-route-2027").decisionGuide.quebecAssessment.state, "not_direct");
  assert.equal(festivalRadar.find((record) => record.id === "arab-theatre-festival-2027-open").decisionGuide.quebecAssessment.state, "supported");
  assert.equal(festivalRadar.find((record) => record.id === "pesta-boneka-puppet-camp-2026-open").decisionGuide.quebecAssessment.state, "not_direct");
  assert.equal(festivalRadar.find((record) => record.id === "world-buskers-festival-2027-open").decisionGuide.quebecAssessment.state, "conditional");
  assert.equal(festivalRadar.find((record) => record.id === "fiams-saguenay-2027-open").decisionGuide.quebecAssessment.state, "conditional");
  assert.equal(festivalRadar.find((record) => record.id === "lize-puppet-residency-next-watch").decisionGuide.quebecAssessment.state, "conditional");
  assert.match(festivalRadar.find((record) => record.id === "pesta-boneka-puppet-camp-2026-open").decisionGuide.applicantCost.ja, /1,200米ドル/);
  assert.match(festivalRadar.find((record) => record.id === "ypam-fringe-2027").decisionGuide.applicantCost.ja, /18,700〜38,500円/);
  assert.match(festivalRadar.find((record) => record.id === "guadalajara-film-2027").decisionGuide.applicantCost.ja, /応募は無料/);
  assert.match(festivalRadar.find((record) => record.id === "francofete-acadie-2027-28").decisionGuide.applicantCost.ja, /100カナダドル/);
  assert.match(festivalRadar.find((record) => record.id === "edinburgh-fringe-2026").decisionGuide.applicantCost.ja, /106ポンド/);
  assert.match(festivalRadar.find((record) => record.id === "sundance-film-2027").decisionGuide.applicantCost.ja, /55〜95米ドル/);
  assert.match(festivalRadar.find((record) => record.id === "idfa-docs-for-sale-2026").decisionGuide.applicantCost.ja, /210ユーロ/);
  assert.match(festivalRadar.find((record) => record.id === "pole-marionnette-documentary-residency-open").decisionGuide.applicantCost.ja, /助成金はありません/);
  const adelaide = festivalRadar.find((record) => record.id === "adelaide-fringe-2027");
  assert.equal(adelaide.status, "open");
  assert.equal(adelaide.deadlineDate, null);
  assert.match(adelaide.deadlineLabel.ja, /9月8日/);
  assert.match(adelaide.deadlineLabel.ja, /登録自体に締切はない/);
  assert.equal(festivalRadar.find((record) => record.id === "rideau-showcase-watch").deadlineDate, "2026-09-17");
  assert.equal(festivalRadar.find((record) => record.id === "world-buskers-festival-2027-open").deadlineDate, "2026-08-31");
  assert.equal(festivalRadar.find((record) => record.id === "neffa-festival-performer-2027-upcoming").deadlineDate, "2027-01-15");
  assert.equal(festivalRadar.find((record) => record.id === "neffa-festival-performer-2027-upcoming").decisionGuide.quebecAssessment.state, "conditional");
  assert.match(festivalRadar.find((record) => record.id === "neffa-festival-performer-2027-upcoming").decisionGuide.organizerSupport.ja, /無料で入場/);
  assert.equal(festivalRadar.find((record) => record.id === "institut-francais-cite-arts-residency-2027-open").decisionGuide.quebecAssessment.state, "conditional");
  assert.match(festivalRadar.find((record) => record.id === "institut-francais-cite-arts-residency-2027-open").decisionGuide.access.ja, /直接申請は無効/);
  assert.match(festivalRadar.find((record) => record.id === "institut-francais-cite-arts-residency-2027-open").decisionGuide.organizerSupport.ja, /1,100ユーロ/);
  assert.equal(festivalRadar.find((record) => record.id === "performnord-2027-open").decisionGuide.quebecAssessment.state, "conditional");
  assert.match(festivalRadar.find((record) => record.id === "performnord-2027-open").decisionGuide.access.ja, /他国在住の北欧プロアーティスト/);
  assert.match(festivalRadar.find((record) => record.id === "performnord-2027-open").decisionGuide.organizerSupport.ja, /旅費、宿泊、現地移動、参加料/);
  assert.equal(festivalRadar.find((record) => record.id === "cirque-du-soleil-performer-casting-open").deadlineDate, null);
  assert.equal(festivalRadar.find((record) => record.id === "cirque-du-soleil-performer-casting-open").decisionGuide.quebecAssessment.state, "verify");
  assert.match(festivalRadar.find((record) => record.id === "cirque-du-soleil-performer-casting-open").decisionGuide.access.ja, /12分以内/);
  assert.match(festivalRadar.find((record) => record.id === "cirque-du-soleil-performer-casting-open").decisionGuide.organizerSupport.ja, /契約オファーではありません/);
  assert.equal(festivalRadar.find((record) => record.id === "les-7-doigts-artist-casting-open").deadlineDate, null);
  assert.match(festivalRadar.find((record) => record.id === "les-7-doigts-artist-casting-open").decisionGuide.access.ja, /内容を追加するたび担当へ再通知/);
  assert.equal(festivalRadar.find((record) => record.id === "machine-de-cirque-artist-casting-open").deadlineDate, null);
  assert.match(festivalRadar.find((record) => record.id === "machine-de-cirque-artist-casting-open").decisionGuide.access.ja, /主演目の別動画/);
  assert.equal(festivalRadar.find((record) => record.id === "cirque-eloize-artist-profile-open").deadlineDate, null);
  assert.match(festivalRadar.find((record) => record.id === "cirque-eloize-artist-profile-open").decisionGuide.access.ja, /一般職向けの自由応募は別経路/);
  assert.equal(festivalRadar.find((record) => record.id === "cirque-eloize-artistic-residency-open").deadlineDate, null);
  assert.match(festivalRadar.find((record) => record.id === "cirque-eloize-artistic-residency-open").decisionGuide.applicantCost.ja, /無料と仮定せず/);
  assert.equal(festivalRadar.find((record) => record.id === "lyra-bright-wild-2027-circus-commission-open").deadlineDate, "2026-09-01");
  assert.match(festivalRadar.find((record) => record.id === "lyra-bright-wild-2027-circus-commission-open").decisionGuide.organizerSupport.ja, /6,750ポンド/);
  assert.equal(festivalRadar.find((record) => record.id === "cirkusexpo-2027-pitch-preview-upcoming").nextCheckDate, "2027-07-15");
  assert.match(festivalRadar.find((record) => record.id === "cirkusexpo-2027-pitch-preview-upcoming").decisionGuide.access.ja, /スウェーデン、デンマーク、フィンランド/);
  assert.equal(festivalRadar.find((record) => record.id === "rosas-artist-residency-2027-28-upcoming").nextCheckDate, "2027-06-01");
  assert.equal(festivalRadar.find((record) => record.id === "rosas-artist-residency-2027-28-upcoming").decisionGuide.quebecAssessment.state, "self_funded");
  assert.match(festivalRadar.find((record) => record.id === "rosas-artist-residency-2027-28-upcoming").decisionGuide.applicantCost.ja, /アーティスト報酬、日当、制作予算はありませんでした/);
  assert.match(festivalRadar.find((record) => record.id === "world-buskers-festival-2027-open").decisionGuide.organizerSupport.ja, /渡航支援/);
  assert.match(festivalRadar.find((record) => record.id === "nelson-fringe-2027-upcoming").decisionGuide.applicantCost.ja, /50ニュージーランドドル/);
  assert.match(festivalRadar.find((record) => record.id === "nelson-fringe-2027-upcoming").decisionGuide.applicantCost.ja, /60％/);
  assert.match(festivalRadar.find((record) => record.id === "new-zealand-fringe-2027-watch").decisionGuide.applicantCost.ja, /30／80／150／250／350ニュージーランドドル/);
  assert.match(festivalRadar.find((record) => record.id === "fiams-saguenay-2027-open").decisionGuide.organizerSupport.ja, /出演料は希望額/);
  for (const record of festivalRadar) {
    if (!record.deadlineDate || record.deadlineTimeZone) continue;
    assert.doesNotMatch(record.deadlineLabel.en, /(?:\d\s*[APap]\.?[Mm]\.?|\d{1,2}:\d{2})[\s,(]*(?:GMT|UTC|CES?T|[ECMP][SD]?T|JST|(?:[A-Z][a-z]+ )+[Tt]ime)\b/, `${record.id} states a time zone in its label but not in deadlineTimeZone`);
  }
  assert.equal(festivalRadar.find((record) => record.id === "iffr-2027").nextCheckDate, "2027-05-01");
  // 2026-12-25: 2つの公開版で食い違っていた3件。FIAMS は申込フォーム、サンティアゴ OFF は2027年回の公募ページで確かめた
  assert.match(festivalRadar.find((record) => record.id === "fiams-saguenay-2027-open").decisionGuide.applicantCost.ja, /応募者全員/);
  assert.equal(festivalRadar.find((record) => record.id === "fiams-saguenay-2027-open").verifiedAt, "2026-12-25");
  assert.match(festivalRadar.find((record) => record.id === "iffr-2027").decisionGuide.access.en, /Both Art Directions routes are also closed/);
  const santiagoOff = festivalRadar.find((record) => record.id === "santiago-off-international-next-watch");
  assert.equal(santiagoOff.deadlineDate, "2026-09-27");
  // 2026-12-25: 次の回が始まっていた（または終わっていた）のに、前の回のまま「次回を監視」だった3件
  const villaAlbertine = festivalRadar.find((record) => record.id === "villa-albertine-performing-street-next-watch");
  assert.equal(villaAlbertine.status, "open");
  assert.equal(villaAlbertine.deadlineDate, "2027-01-21");
  assert.match(villaAlbertine.deadlineLabel.en, /circus arts are eligible\. A partner based in France/);
  const arts421 = festivalRadar.find((record) => record.id === "421-arts-campus-residency-2026-next-watch");
  assert.equal(arts421.status, "open");
  assert.equal(arts421.deadlineDate, "2027-01-03");
  assert.equal(arts421.decisionGuide.quebecAssessment.state, "conditional");
  assert.equal(festivalRadar.find((record) => record.id === "pivo-salvador-2026-next-watch").deadlineDate, "2026-10-20");
  // 2026-12-26: 「次回を監視」267件を公式で見直し、次の回が動いていた32件を直した（id・状態・受付開始・締切）
  for (const [id, status, openDate, deadlineDate] of [
    ["salieri-circus-award-next-watch", "open", undefined, "2027-03-02"],
    ["flum-mostar-puppetry-next-watch", "open", undefined, "2027-01-17"],
    ["mawred-wijhat-2026-next-watch", "open", undefined, "2027-01-16"],
    ["subotica-childrens-theatre-next-watch", "open", undefined, "2027-02-28"],
    ["singapore-fringe-watch", "open", undefined, "2027-03-05"],
    ["bayimba-festival-next-watch", "open", undefined, "2027-07-15"],
    ["halifax-fringe-2027-watch", "open", undefined, "2027-02-15"],
    ["nanaimo-fringe-next-watch", "open", undefined, "2027-03-01"],
    ["guelph-fringe-2027-watch", "open", undefined, "2027-02-21"],
    ["light-work-air-2028-next-watch", "open", undefined, "2027-07-01"],
    ["raro-bogota-2027-next-watch", "open", undefined, "2027-05-31"],
    ["cairo-experimental-theatre-next-watch", "open", undefined, "2027-02-01"],
    ["arts-house-warehouse-residency-2026-27-next-watch", "open", undefined, "2027-01-18"],
    ["yukon-fringe-watch", "upcoming", "2027-01-11", "2027-03-11"],
    ["le-plongeoir-circus-residency-next-watch", "upcoming", "2027-01-18", "2027-02-22"],
    ["aurillac-compagnies-watch", "upcoming", "2027-02-01", "2027-02-26"],
    ["pacific-contact-next-watch", "upcoming", "2027-01-04", "2027-02-12"],
    ["arcus-ibaraki-2026-next-watch", "upcoming", undefined, null],
    ["pole-marionnette-creation-residency-next-watch", "upcoming", undefined, null],
    ["headlands-air-next-cycle-watch", "upcoming", undefined, null],
    ["cpr-north-africa-curatorial-research-2026-next-watch", "upcoming", undefined, null],
    ["awaji-art-circus-next-watch", "upcoming", undefined, null],
    ["mora-monterrey-2026-next-watch", "watch", undefined, "2026-08-31"],
    ["bestiario-oaxaca-2026-next-watch", "watch", undefined, "2026-10-31"],
    ["playful-obscura-accra-next-watch", "watch", undefined, "2026-11-01"],
    ["firatarrega-watch", "watch", undefined, "2026-09-30"],
    ["toronto-buskerfest-performer-open", "watch", undefined, null],
    ["sixfest-plovdiv-next-watch", "watch", undefined, "2026-08-01"],
    ["yaddo-performance-residency-nov-2026-jun-2027-open", "watch", undefined, "2026-12-20"],
    ["south-africa-national-arts-fringe-next-watch", "watch", undefined, "2026-11-08"],
    ["padimai-oops-onchain-residency-2026-open", "watch", undefined, "2026-08-25"],
    ["guyan-painting-village-2026-next-watch", "watch", undefined, "2026-04-19"],
  ]) {
    const record = festivalRadar.find((item) => item.id === id);
    assert.deepEqual([record?.status, record?.openDate, record?.deadlineDate], [status, openDate, deadlineDate], id);
  }
  assert.match(festivalRadar.find((record) => record.id === "cairo-experimental-theatre-next-watch").deadlineLabel.en, /press reports/);
  assert.equal(santiagoOff.sourceUrl, "https://www.santiagooff.com/bases-de-convocatoria-para-el-xvi-festival-internacional-santiago-off-2027/");
  assert.equal(festivalRadar.find((record) => record.id === "ikf-freiburg-public-space-2027-open").deadlineDate, "2026-09-14");
  assert.equal(festivalRadar.find((record) => record.id === "ikf-freiburg-public-space-2027-open").decisionGuide.quebecAssessment.state, "self_funded");
  assert.match(festivalRadar.find((record) => record.id === "ikf-freiburg-public-space-2027-open").decisionGuide.applicantCost.ja, /400ユーロ/);
  assert.equal(festivalRadar.find((record) => record.id === "city-of-wings-ypres-2027-watch").deadlineDate, "2026-12-04");
  assert.match(festivalRadar.find((record) => record.id === "city-of-wings-ypres-2027-watch").deadlineLabel.ja, /2027年4月9〜11日/);
  assert.equal(festivalRadar.find((record) => record.id === "strassen-kunst-festival-partenkirchen-2027-upcoming").nextCheckDate, "2027-01-18");
  assert.match(festivalRadar.find((record) => record.id === "strassen-kunst-festival-partenkirchen-2027-upcoming").decisionGuide.applicantCost.ja, /固定出演料なし/);
  assert.equal(festivalRadar.find((record) => record.id === "pannz-arts-market-2027-upcoming").decisionGuide.quebecAssessment.state, "not_direct");
  assert.match(festivalRadar.find((record) => record.id === "pannz-arts-market-2027-upcoming").decisionGuide.access.ja, /ニュージーランド作品/);
  assert.equal(festivalRadar.find((record) => record.id === "without-walls-2027-watch").status, "watch");
  assert.match(festivalRadar.find((record) => record.id === "without-walls-2027-watch").decisionGuide.access.ja, /主幹パートナー/);
  assert.equal(festivalRadar.find((record) => record.id === "wmf-bologna-buskers-2027-open").status, "open");
  assert.equal(festivalRadar.find((record) => record.id === "wmf-bologna-buskers-2027-open").deadlineDate, null);
  assert.match(festivalRadar.find((record) => record.id === "wmf-bologna-buskers-2027-open").deadlineLabel.ja, /2027年6月10〜12日/);
  assert.equal(festivalRadar.find((record) => record.id === "main-street-fort-worth-entertainers-2027-open").decisionGuide.quebecAssessment.state, "verify");
  assert.match(festivalRadar.find((record) => record.id === "main-street-fort-worth-entertainers-2027-open").decisionGuide.applicantCost.ja, /渡航・宿泊は出演者負担/);
  assert.equal(festivalRadar.find((record) => record.id === "australia-national-folk-festival-2027-watch").status, "watch");
  assert.equal(festivalRadar.find((record) => record.id === "australia-national-folk-festival-2027-watch").decisionGuide.quebecAssessment.state, "conditional");
  assert.match(festivalRadar.find((record) => record.id === "australia-national-folk-festival-2027-watch").decisionGuide.organizerSupport.ja, /最低250豪ドル/);
  assert.equal(festivalRadar.find((record) => record.id === "campus-pcs-artistic-residencies-next-watch").participation, "international");
  assert.match(festivalRadar.find((record) => record.id === "campus-pcs-artistic-residencies-next-watch").decisionGuide.organizerSupport.ja, /1,650ユーロ/);
  assert.equal(festivalRadar.find((record) => record.id === "ramdam-second-semester-2027-upcoming").deadlineDate, "2027-02-07");
  assert.equal(festivalRadar.find((record) => record.id === "ramdam-second-semester-2027-upcoming").nextCheckDate, "2027-02-01");
  assert.match(festivalRadar.find((record) => record.id === "ramdam-second-semester-2027-upcoming").deadlineLabel.ja, /60件/);
  assert.match(festivalRadar.find((record) => record.id === "ramdam-second-semester-2027-upcoming").decisionGuide.organizerSupport.ja, /1,500ユーロ/);
  assert.equal(festivalRadar.find((record) => record.id === "fringe-world-perth-2027-open").participation, "open_access");
  assert.equal(festivalRadar.find((record) => record.id === "fringe-world-perth-2027-open").decisionGuide.quebecAssessment.state, "self_funded");
  assert.match(festivalRadar.find((record) => record.id === "fringe-world-perth-2027-open").decisionGuide.applicantCost.ja, /175豪ドル/);
  assert.equal(festivalRadar.find((record) => record.id === "apap-up-next-2027-open").deadlineTimeZone, "EDT");
  assert.equal(festivalRadar.find((record) => record.id === "apap-up-next-2027-open").decisionGuide.quebecAssessment.state, "conditional");
  assert.match(festivalRadar.find((record) => record.id === "apap-up-next-2027-open").decisionGuide.organizerSupport.ja, /約200人/);
  assert.match(festivalRadar.find((record) => record.id === "apap-up-next-2027-open").decisionGuide.applicantCost.ja, /100米ドル/);
  assert.equal(festivalRadar.find((record) => record.id === "sankofa-square-busker-program-2026-27-open").status, "open");
  assert.equal(festivalRadar.find((record) => record.id === "sankofa-square-busker-program-2026-27-open").deadlineDate, null);
  assert.equal(festivalRadar.find((record) => record.id === "sankofa-square-busker-program-2026-27-open").decisionGuide.quebecAssessment.state, "self_funded");
  assert.match(festivalRadar.find((record) => record.id === "sankofa-square-busker-program-2026-27-open").decisionGuide.applicantCost.ja, /200万カナダドル/);
  assert.equal(festivalRadar.find((record) => record.id === "caledonia-fair-entertainment-2026-open").status, "watch");
  assert.equal(festivalRadar.find((record) => record.id === "caledonia-fair-entertainment-2026-open").deadlineDate, null);
  assert.equal(festivalRadar.find((record) => record.id === "caledonia-fair-entertainment-2026-open").decisionGuide.quebecAssessment.state, "verify");
  assert.match(festivalRadar.find((record) => record.id === "caledonia-fair-entertainment-2026-open").decisionGuide.access.ja, /演技動画/);
  assert.equal(festivalRadar.find((record) => record.id === "banff-independent-theatre-dance-2027-28-upcoming").status, "watch");
  assert.equal(festivalRadar.find((record) => record.id === "banff-independent-theatre-dance-2027-28-upcoming").deadlineDate, "2026-10-14");
  assert.equal(festivalRadar.find((record) => record.id === "banff-independent-theatre-dance-2027-28-upcoming").deadlineTimeZone, "MST (as published)");
  assert.equal(festivalRadar.find((record) => record.id === "banff-independent-theatre-dance-2027-28-upcoming").decisionGuide.quebecAssessment.state, "conditional");
  assert.match(festivalRadar.find((record) => record.id === "banff-independent-theatre-dance-2027-28-upcoming").decisionGuide.organizerSupport.ja, /技術支援はありません/);
  assert.equal(festivalRadar.find((record) => record.id === "asheville-fringe-arts-2027-open").status, "watch");
  assert.equal(festivalRadar.find((record) => record.id === "asheville-fringe-arts-2027-open").deadlineDate, "2026-09-30");
  assert.equal(festivalRadar.find((record) => record.id === "asheville-fringe-arts-2027-open").decisionGuide.quebecAssessment.state, "conditional");
  assert.match(festivalRadar.find((record) => record.id === "asheville-fringe-arts-2027-open").decisionGuide.applicantCost.ja, /45米ドル/);
  assert.match(festivalRadar.find((record) => record.id === "asheville-fringe-arts-2027-open").decisionGuide.organizerSupport.ja, /売上の50％/);
  assert.equal(festivalRadar.find((record) => record.id === "tucson-fringe-2027-open").status, "watch");
  assert.equal(festivalRadar.find((record) => record.id === "tucson-fringe-2027-open").deadlineDate, "2026-09-01");
  assert.equal(festivalRadar.find((record) => record.id === "tucson-fringe-2027-open").participation, "open_access");
  assert.equal(festivalRadar.find((record) => record.id === "tucson-fringe-2027-open").decisionGuide.quebecAssessment.state, "conditional");
  assert.match(festivalRadar.find((record) => record.id === "tucson-fringe-2027-open").decisionGuide.applicantCost.ja, /250米ドル/);
  assert.match(festivalRadar.find((record) => record.id === "tucson-fringe-2027-open").decisionGuide.organizerSupport.ja, /16米ドル/);
  assert.equal(festivalRadar.find((record) => record.id === "jolt-performing-arts-festival-2027-open").status, "watch");
  assert.equal(festivalRadar.find((record) => record.id === "jolt-performing-arts-festival-2027-open").deadlineDate, "2026-08-31");
  assert.equal(festivalRadar.find((record) => record.id === "jolt-performing-arts-festival-2027-open").family, "showcase");
  assert.equal(festivalRadar.find((record) => record.id === "jolt-performing-arts-festival-2027-open").decisionGuide.quebecAssessment.state, "verify");
  assert.match(festivalRadar.find((record) => record.id === "jolt-performing-arts-festival-2027-open").decisionGuide.applicantCost.ja, /35米ドル/);
  assert.match(festivalRadar.find((record) => record.id === "jolt-performing-arts-festival-2027-open").decisionGuide.organizerSupport.ja, /技術支援の保証は掲載されていません/);
  assert.equal(festivalRadar.find((record) => record.id === "subscena-performance-residency-2027-open").status, "watch");
  assert.equal(festivalRadar.find((record) => record.id === "subscena-performance-residency-2027-open").deadlineDate, "2026-08-20");
  assert.equal(festivalRadar.find((record) => record.id === "subscena-performance-residency-2027-open").family, "circus");
  assert.equal(festivalRadar.find((record) => record.id === "subscena-performance-residency-2027-open").decisionGuide.quebecAssessment.state, "supported");
  assert.match(festivalRadar.find((record) => record.id === "subscena-performance-residency-2027-open").decisionGuide.applicantCost.ja, /応募料は掲載されていません/);
  assert.match(festivalRadar.find((record) => record.id === "subscena-performance-residency-2027-open").decisionGuide.organizerSupport.ja, /団体500ユーロ/);
  assert.equal(festivalRadar.find((record) => record.id === "visegrad-performing-artist-residency-2027-upcoming").status, "watch");
  assert.equal(festivalRadar.find((record) => record.id === "visegrad-performing-artist-residency-2027-upcoming").deadlineDate, "2026-10-25");
  assert.equal(festivalRadar.find((record) => record.id === "visegrad-performing-artist-residency-2027-upcoming").participation, "regional_conditions");
  assert.equal(festivalRadar.find((record) => record.id === "visegrad-performing-artist-residency-2027-upcoming").decisionGuide.quebecAssessment.state, "conditional");
  assert.match(festivalRadar.find((record) => record.id === "visegrad-performing-artist-residency-2027-upcoming").decisionGuide.access.ja, /V4諸国の国籍者/);
  assert.match(festivalRadar.find((record) => record.id === "visegrad-performing-artist-residency-2027-upcoming").decisionGuide.organizerSupport.ja, /2,500ユーロ/);
  assert.equal(festivalRadar.find((record) => record.id === "circo-fest-canada-2027-open").status, "open");
  assert.equal(festivalRadar.find((record) => record.id === "circo-fest-canada-2027-open").deadlineDate, "2027-01-31");
  assert.equal(festivalRadar.find((record) => record.id === "circo-fest-canada-2027-open").participation, "open_access");
  assert.equal(festivalRadar.find((record) => record.id === "circo-fest-canada-2027-open").decisionGuide.quebecAssessment.state, "self_funded");
  assert.match(festivalRadar.find((record) => record.id === "circo-fest-canada-2027-open").decisionGuide.applicantCost.ja, /エアリアルソロ195/);
  assert.match(festivalRadar.find((record) => record.id === "circo-fest-canada-2027-open").decisionGuide.organizerSupport.ja, /最大25フィート/);

  const firstCircusFundingBatch = [
    "cirque-de-demain-2027",
    "circusstad-circunstruction-15",
    "circa-residencies-2027-28",
    "dynamo-circus-residency-2027-28",
    "out-there-supported-residency-open",
    "irish-aerial-wild-card-residency-open",
    "cirko-w-coproduction-2028-regional",
    "feten-gijon-2027-open",
  ].map((id) => festivalRadar.find((record) => record.id === id));
  assert.ok(firstCircusFundingBatch.every(Boolean));
  assert.ok(firstCircusFundingBatch.every((record) => record.linkedOpportunityId || record.fundingReview));
  assert.equal(festivalRadar.find((record) => record.id === "cirque-de-demain-2027").linkedOpportunityId, "cirque-de-demain-2027");
  assert.equal(festivalRadar.find((record) => record.id === "feten-gijon-2027-open").fundingReview.fundingMatches.length, 2);
  for (const id of [
    "circusstad-circunstruction-15",
    "cairo-film-2026",
    "contact-ouest-repertoire-2027-28",
    "cubadupa-2027-open",
    "cirko-w-coproduction-2028-regional",
    "kyoto-art-center-performing-arts-2027-open",
    "solostage-krakow-2026-open",
    "smethwick-puppetry-2027-open",
    "bergen-fringe-2027",
    "francofete-acadie-2027-28",
    "inaf-norway-2027-open",
    "unima-abidjan-practice-research-2026-open",
    "world-buskers-festival-2027-open",
    "ypam-fringe-2027",
    "imaginarius-2027",
    "sxsw-film-2027",
    "fifdh-2027",
    "feten-gijon-2027-open",
    "jskd-cankarjeva-puppetry-2026-open",
    "unima-passport-prelet-2026-open",
    "directors-in-tya-2027-open",
    "idfa-docs-for-sale-2026",
    "cirque-de-demain-2027",
    "iffr-2027",
    "sundance-film-2027",
    "aoca-africa-circus-partner-route-2027",
    "prague-fringe-2027",
  ]) {
    const refreshedOnAugust19 = new Set([
      "bergen-fringe-2027",
      "world-buskers-festival-2027-open",
      "lize-puppet-residency-next-watch",
      "iffr-2027",
    ]);
    const refreshedOnDecember25 = new Set([
      "circusstad-circunstruction-15",
      "contact-ouest-repertoire-2027-28",
      "kyoto-art-center-performing-arts-2027-open",
      "solostage-krakow-2026-open",
      "smethwick-puppetry-2027-open",
      "bergen-fringe-2027",
      "inaf-norway-2027-open",
      "world-buskers-festival-2027-open",
      "ypam-fringe-2027",
      "sxsw-film-2027",
      "directors-in-tya-2027-open",
      "idfa-docs-for-sale-2026",
      "cirque-de-demain-2027",
      "sundance-film-2027",
      "aoca-africa-circus-partner-route-2027",
      "prague-fringe-2027",
    ]);
    const expectedVerifiedAt = refreshedOnDecember25.has(id)
      ? "2026-12-25"
      : refreshedOnAugust19.has(id)
      ? "2026-08-19"
      : ["cubadupa-2027-open", "cirko-w-coproduction-2028-regional"].includes(id)
      ? "2026-08-16"
      : id === "iffr-2027"
        ? "2026-08-07"
        : ["cairo-film-2026", "imaginarius-2027", "sundance-film-2027"].includes(id)
          ? "2026-08-05"
          : "2026-07-30";
    assert.equal(festivalRadar.find((record) => record.id === id).verifiedAt, expectedVerifiedAt, `${id} should use the current source audit`);
  }
  for (const id of [
    "rideau-showcase-watch",
    "banff-independent-theatre-dance-2027-28-upcoming",
    "visegrad-performing-artist-residency-2027-upcoming",
    "roseq-seasonal-2027-28",
    "adelaide-fringe-2027",
    "new-york-city-fringe-next-watch",
    "calendureta-2027-upcoming",
  ]) {
    assert.equal(festivalRadar.find((record) => record.id === id)?.verifiedAt, "2026-12-24", `${id} should use the current source audit`);
  }
  const directorsInTya = festivalRadar.find((record) => record.id === "directors-in-tya-2027-open");
  assert.match(directorsInTya.decisionGuide.organizerSupport.ja, /宿泊/);
  assert.match(directorsInTya.decisionGuide.organizerSupport.ja, /食事/);
  assert.match(directorsInTya.decisionGuide.access.ja, /国内センターがない国/);
  const sxswFilm = festivalRadar.find((record) => record.id === "sxsw-film-2027");
  assert.equal(sxswFilm.status, "watch");
  assert.equal(sxswFilm.deadlineTimeZone, "Official conflict: CT/PT");
  assert.match(sxswFilm.deadlineLabel.ja, /公式ページ間/);
  assert.equal(festivalRadar.find((record) => record.id === "rideau-showcase-watch").status, "watch");
  assert.equal(festivalRadar.find((record) => record.id === "new-york-city-fringe-next-watch")?.status, "watch");
  assert.match(festivalRadar.find((record) => record.id === "sundance-film-2027").deadlineLabel.ja, /国際短編/);
  const roseqSeasonal = festivalRadar.find((record) => record.id === "roseq-seasonal-2027-28");
  assert.equal(roseqSeasonal.status, "watch");
  assert.equal(roseqSeasonal.decisionGuide.quebecAssessment.state, "conditional");
  assert.match(roseqSeasonal.decisionGuide.access.ja, /国籍条件/);
  assert.equal(roseqSeasonal.fundingReview.status, "pending_terms");
  assert.equal(festivalRadar.find((record) => record.id === "prague-fringe-2027").status, "watch");
  assert.match(festivalRadar.find((record) => record.id === "prague-fringe-2027").deadlineLabel.ja, /土曜日/);
  assert.equal(festivalRadar.find((record) => record.id === "fifdh-2027").status, "watch");
  assert.equal(festivalRadar.find((record) => record.id === "feten-gijon-2027-open").status, "watch");
  assert.equal(festivalRadar.find((record) => record.id === "jskd-cankarjeva-puppetry-2026-open").status, "watch");
  assert.equal(festivalRadar.find((record) => record.id === "francofete-acadie-2027-28").status, "watch");
  assert.equal(festivalRadar.find((record) => record.id === "francofete-acadie-2027-28").deadlineDate, "2026-05-29");
  assert.equal(festivalRadar.find((record) => record.id === "idfa-forum-2026").status, "watch");
  assert.equal(festivalRadar.find((record) => record.id === "idfa-forum-2026").verifiedAt, "2026-07-24");
  const wjf = opportunities.find((record) => record.id === "wjf-23-seattle");
  assert.equal(wjf.verifiedAt, "2026-08-05");
  assert.equal(wjf.deadlineDate, "2026-10-31");
  assert.match(wjf.deadlineLabel.ja, /300米ドルの登録期間最終日/);
  assert.match(wjf.deadlineLabel.ja, /500米ドル/);

  const secondFundingBatch = [
    ["jskd-cankarjeva-puppetry-2026-open", 1],
    ["imaginarius-2027", 2],
    ["solostage-krakow-2026-open", 2],
  ];
  for (const [id, expectedMatches] of secondFundingBatch) {
    const record = festivalRadar.find((item) => item.id === id);
    assert.equal(record.fundingReview.status, "suggested", `${id} should expose reviewed leads`);
    assert.equal(record.fundingReview.fundingMatches.length, expectedMatches, `${id} reviewed lead count`);
  }

  const thirdFundingBatch = new Map([
    ["contact-ouest-repertoire-2027-28", ["reviewed_no_match", 0]],
    ["bergen-fringe-2027", ["suggested", 2]],
    ["cubadupa-2027-open", ["pending_terms", 0]],
  ]);
  for (const [id, [expectedStatus, expectedMatches]] of thirdFundingBatch) {
    const record = festivalRadar.find((item) => item.id === id);
    assert.equal(record.fundingReview.status, expectedStatus, `${id} funding review status`);
    assert.equal(record.fundingReview.fundingMatches.length, expectedMatches, `${id} reviewed lead count`);
  }

  const fourthFundingBatch = new Map([
    ["carthage-theatre-days-2026-open", ["suggested", 2]],
    ["kyoto-art-center-performing-arts-2027-open", ["suggested", 1]],
    ["ypam-fringe-2027", ["suggested", 1]],
  ]);
  for (const [id, [expectedStatus, expectedMatches]] of fourthFundingBatch) {
    const record = festivalRadar.find((item) => item.id === id);
    assert.equal(record.fundingReview.status, expectedStatus, `${id} funding review status`);
    assert.equal(record.fundingReview.fundingMatches.length, expectedMatches, `${id} reviewed lead count`);
  }
  assert.deepEqual(
    festivalRadar.find((record) => record.id === "carthage-theatre-days-2026-open").fundingReview.fundingMatches.map((match) => match.fundingId),
    ["calq-circulation", "cca-microgrants"],
  );
  assert.deepEqual(
    festivalRadar.find((record) => record.id === "kyoto-art-center-performing-arts-2027-open").fundingReview.fundingMatches.map((match) => match.fundingId),
    ["cca-residencies"],
  );

  const fifthFundingBatch = new Map([
    ["inaf-norway-2027-open", ["suggested", 2]],
    ["unima-passport-prelet-2026-open", ["reviewed_no_match", 0]],
    ["smethwick-puppetry-2027-open", ["pending_terms", 0]],
  ]);
  for (const [id, [expectedStatus, expectedMatches]] of fifthFundingBatch) {
    const record = festivalRadar.find((item) => item.id === id);
    assert.equal(record.fundingReview.status, expectedStatus, `${id} funding review status`);
    assert.equal(record.fundingReview.fundingMatches.length, expectedMatches, `${id} reviewed lead count`);
  }
  const unimaPassport = festivalRadar.find((record) => record.id === "unima-passport-prelet-2026-open");
  assert.equal(unimaPassport.status, "watch");
  assert.equal(unimaPassport.deadlineDate, null);
  assert.match(unimaPassport.deadlineLabel.ja, /すべて授与済み/);
  assert.deepEqual(
    festivalRadar.find((record) => record.id === "inaf-norway-2027-open").fundingReview.fundingMatches.map((match) => match.fundingId),
    ["calq-circulation", "cca-microgrants"],
  );

  const sixthFundingBatch = new Map([
    ["idfa-forum-2026", ["pending_terms", 0]],
    ["sxsw-film-2027", ["pending_terms", 0]],
    ["fifdh-2027", ["suggested", 1]],
    ["pesta-boneka-puppet-camp-2026-open", ["reviewed_no_match", 0]],
  ]);
  for (const [id, [expectedStatus, expectedMatches]] of sixthFundingBatch) {
    const record = festivalRadar.find((item) => item.id === id);
    assert.equal(record.fundingReview.status, expectedStatus, `${id} funding review status`);
    assert.equal(record.fundingReview.fundingMatches.length, expectedMatches, `${id} reviewed lead count`);
  }
  assert.deepEqual(
    festivalRadar.find((record) => record.id === "fifdh-2027").fundingReview.fundingMatches.map((match) => match.fundingId),
    ["cca-microgrants"],
  );

  const seventhFundingBatch = new Map([
    ["adelaide-fringe-2027", ["suggested", 1]],
    ["sundance-film-2027", ["pending_terms", 0]],
    ["iffr-2027", ["pending_terms", 0]],
    ["cairo-film-2026", ["pending_terms", 0]],
    ["rideau-showcase-watch", ["pending_terms", 0]],
    ["prague-fringe-2027", ["suggested", 2]],
    ["cubadupa-2027-open", ["pending_terms", 0]],
    ["world-buskers-festival-2027-open", ["suggested", 1]],
    ["nelson-fringe-2027-upcoming", ["suggested", 2]],
    ["new-zealand-fringe-2027-watch", ["pending_terms", 0]],
    ["cirko-w-coproduction-2028-regional", ["reviewed_no_match", 0]],
    ["fiams-saguenay-2027-open", ["pending_terms", 0]],
    ["lize-puppet-residency-next-watch", ["pending_terms", 0]],
  ]);
  for (const [id, [expectedStatus, expectedMatches]] of seventhFundingBatch) {
    const record = festivalRadar.find((item) => item.id === id);
    assert.equal(record.fundingReview.status, expectedStatus, `${id} funding review status`);
    assert.equal(record.fundingReview.fundingMatches.length, expectedMatches, `${id} reviewed lead count`);
  }
  assert.deepEqual(
    festivalRadar.find((record) => record.id === "adelaide-fringe-2027").fundingReview.fundingMatches.map((match) => match.fundingId),
    ["cca-microgrants"],
  );
  assert.deepEqual(
    festivalRadar.find((record) => record.id === "prague-fringe-2027").fundingReview.fundingMatches.map((match) => match.fundingId),
    ["calq-circulation", "cca-microgrants"],
  );
  assert.deepEqual(
    festivalRadar.find((record) => record.id === "world-buskers-festival-2027-open").fundingReview.fundingMatches.map((match) => match.fundingId),
    ["calq-circulation"],
  );
  assert.deepEqual(
    festivalRadar.find((record) => record.id === "nelson-fringe-2027-upcoming").fundingReview.fundingMatches.map((match) => match.fundingId),
    ["calq-circulation", "cca-microgrants"],
  );
  const pestaBoneka = festivalRadar.find((record) => record.id === "pesta-boneka-puppet-camp-2026-open");
  assert.equal(pestaBoneka.status, "watch");
  assert.equal(pestaBoneka.networkSourceUrl, "https://bit.ly/shanksmare");

  const destinos = festivalRadar.find((record) => record.id === "destinos-chicago-2026-open");
  assert.equal(destinos.status, "watch");
  assert.equal(destinos.sourceUrl, "https://forms.gle/D2i4p9ndywn231qW7");
  assert.equal(destinos.networkSourceUrl, "https://www.clata.org/en/");
  const carthage = festivalRadar.find((record) => record.id === "carthage-theatre-days-2026-open");
  assert.equal(carthage.networkSourceUrl, "https://jtcarthage.tn/");
  const iffr = festivalRadar.find((record) => record.id === "iffr-2027");
  assert.equal(iffr.status, "watch");
  assert.equal(iffr.sourceUrl, "https://iffr.com/en/iffr-pro-submissions/film-entry");
  assert.equal(iffr.networkSourceUrl, "https://iffr.com/en/frequently-asked-questions/professionals-faq/film-entry-submission-materials");
  const carthageAccessFallback = festivalRadar.find((record) => record.id === "carthage-theatre-days-2026-open");
  assert.equal(carthageAccessFallback.networkSourceUrl, "https://jtcarthage.tn/");
  const faot = festivalRadar.find((record) => record.id === "faot-alamos-performing-arts-next-watch");
  assert.equal(faot.networkSourceUrl, "https://isc.sonora.gob.mx/acciones/actividades/convoca-gobierno-de-sonora-a-artistas-para-formar-parte-del-faot-2027");
  const uctLiveArt = festivalRadar.find((record) => record.id === "uct-ica-live-art-next-watch");
  assert.equal(uctLiveArt.networkSourceUrl, "https://humanities.uct.ac.za/ica/projects/ica-live-art-festival");
  assert.equal(uctLiveArt.verifiedAt, "2026-07-22");

  const chalonOff = festivalRadar.find((record) => record.id === "chalon-dans-la-rue-off-next-watch");
  assert.equal(chalonOff.status, "open");
  assert.equal(chalonOff.sourceUrl, "https://www.chalondanslarue.com/fr/nos-activites/le-festival/candidatures-festival");
  assert.equal(chalonOff.networkSourceUrl, "https://www.chalondanslarue.com/");
  assert.equal(chalonOff.verifiedAt, "2026-12-25");

  const repairedWatchSources = new Map([
    ["cinars-biennale-2026-official-watch", ["https://cinars.org/en/call-for-applications", "https://cinars.org/en/about-the-biennale"]],
    ["en-piste-mentorat-pancanadien-2026-watch", ["https://enpiste.qc.ca/appel-de-candidature-projet-de-mentorat-pancanadien/", undefined]],
  ]);
  // 2027年回の募集が始まったので、監視の一覧から外してリンクだけ確かめる
  const subotica = festivalRadar.find((record) => record.id === "subotica-childrens-theatre-next-watch");
  assert.equal(subotica.sourceUrl, "https://www.lutfestsubotica.net/en/main-programme");
  assert.equal(subotica.networkSourceUrl, "https://www.lutfestsubotica.net/");
  assert.equal(subotica.verifiedAt, "2026-12-25");
  for (const [id, [sourceUrl, networkSourceUrl]] of repairedWatchSources) {
    const record = festivalRadar.find((item) => item.id === id);
    assert.equal(record.status, "watch", `${id} remains a monitoring record`);
    assert.equal(record.sourceUrl, sourceUrl, `${id} primary source`);
    assert.equal(record.networkSourceUrl, networkSourceUrl, `${id} official fallback`);
    assert.equal(record.verifiedAt, ["cinars-biennale-2026-official-watch", "en-piste-mentorat-pancanadien-2026-watch"].includes(id) ? "2026-08-05" : "2026-07-22", `${id} verification date`);
  }

  assert.equal(
    festivalRadar.filter((record) => record.participation === "eligibility_check").length,
    0,
    "every retained radar entry must be classified from its primary-source evidence",
  );
  assert.equal(
    festivalRadar.find((record) => record.id === "fringemtl-2027-watch")?.sourceUrl,
    "https://www.montrealfringe.ca/inscriptions-off",
  );
  assert.equal(
    festivalRadar.find((record) => record.id === "halifax-fringe-2027-watch")?.sourceUrl,
    "https://halifaxfringe.ca/",
  );

  const representation = funding.find((record) => record.id === "cca-representation");
  assert.ok(representation);
  assert.deepEqual(representation.profiles, ["organization"]);
  assert.deepEqual(representation.residencies, ["canada"]);

  const newcomer = funding.find((record) => record.id === "tac-newcomer-mentorship");
  assert.ok(newcomer.eligibility.individualStatuses.includes("temporary_work"));
  assert.equal(newcomer.eligibility.sinRequired, true);
  assert.equal(newcomer.eligibility.arrivalOnOrAfter, "2020-01-01");

  const ottawa = funding.find((record) => record.id === "ottawa-creation-production");
  assert.deepEqual(ottawa.residencies, ["ottawa"]);
  assert.ok(ottawa.eligibility.verificationStatuses.includes("temporary_work"));

  const artworks = funding.find((record) => record.id === "artworks-to-newcomer");
  assert.equal(artworks.kind, "paid_program");
  assert.equal(artworks.eligibility.arrivalOnOrAfter, "2019-01-01");
  assert.ok(artworks.eligibility.conditionalStatuses.includes("temporary_work"));

  const leLevier = funding.find((record) => record.id === "quebec-city-le-levier");
  assert.deepEqual(leLevier.residencies, ["quebec_city"]);
  assert.deepEqual(leLevier.eligibility.individualStatuses, ["citizen", "permanent"]);
  assert.equal(leLevier.eligibility.professionalPracticeVerificationRequired, true);

  const oifMobility = funding.find((record) => record.id === "oif-artist-mobility-2026");
  assert.deepEqual(oifMobility.profiles, ["artist", "collective"]);
  assert.ok(oifMobility.eligibility.verificationStatuses.includes("temporary_work"));

  const enPisteReimbursement = funding.find((record) => record.id === "en-piste-training-expense-reimbursement-2026");
  assert.deepEqual(enPisteReimbursement.residencies, ["quebec"]);
  assert.deepEqual(enPisteReimbursement.disciplines, ["circus"]);
  assert.equal(enPisteReimbursement.eligibility.individualStatuses, undefined);
  assert.equal(enPisteReimbursement.eligibility.professionalPracticeVerificationRequired, true);

  const personalizedTraining = funding.find((record) => record.id === "en-piste-personalized-training-2026");
  assert.deepEqual(personalizedTraining.residencies, ["quebec"]);
  assert.ok(personalizedTraining.eligibility.verificationStatuses.includes("temporary_work"));
  assert.equal(personalizedTraining.eligibility.professionalPracticeVerificationRequired, true);

  const firstRideau = funding.find((record) => record.id === "en-piste-mon-premier-rideau");
  assert.deepEqual(firstRideau.residencies, ["quebec"]);
  assert.ok(firstRideau.eligibility.individualStatuses.includes("temporary_work"));
  assert.ok(!firstRideau.eligibility.individualStatuses.includes("temporary_no_work"));

  const microGrants = funding.find((record) => record.id === "cca-microgrants");
  assert.equal(microGrants.name, "Canada Council — Micro-grants");
  assert.equal(microGrants.verifiedAt, "2026-12-24");
  assert.equal(microGrants.sourceUrl, "https://canadacouncil.ca/funding/grants/arts-across-canada-and-abroad");

  for (const record of opportunities.filter((item) => item.country !== "Canada")) {
    assert.ok(
      record.fundingMatches.some((match) => match.fundingId === "cca-microgrants"),
      `Missing Canada-wide micro-grant screen: ${record.id}`,
    );
  }
});
