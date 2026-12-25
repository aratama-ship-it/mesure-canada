"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import fundingData from "../data/funding.json";
import festivalRadarData from "../data/festival-radar.json";
import opportunityData from "../data/opportunities.json";
import { evaluateFundingEligibility, supportsResidence } from "./eligibility.mjs";
import { currentFunding } from "./funding-schedule.mjs";

type Language = "fr" | "en" | "ja";
type Profile = "artist" | "collective" | "organization";
type Country = "canada" | "united_states";
type ProvinceKey = "quebec" | "ontario" | "british_columbia" | "alberta" | "saskatchewan" | "manitoba" | "new_brunswick" | "nova_scotia" | "prince_edward_island" | "newfoundland_labrador" | "yukon" | "northwest_territories" | "nunavut";
type UsRegionKey = "new_york" | "vermont" | "maine" | "new_hampshire" | "massachusetts" | "california" | "chicago_metro" | "illinois_non_chicago" | "austin_msa" | "houston_city" | "texas_other" | "us_new_england_other" | "us_mid_atlantic_other" | "us_midwest" | "us_mid_america" | "us_south" | "us_west";
type RegionKey = ProvinceKey | UsRegionKey;
type Residence = "montreal" | "quebec_city" | "quebec" | "gatineau" | "toronto" | "gta" | "ottawa" | "british_columbia" | "alberta" | "saskatchewan" | "manitoba" | "new_brunswick" | "nova_scotia" | "prince_edward_island" | "newfoundland_labrador" | "yukon" | "northwest_territories" | "nunavut" | UsRegionKey;
type ResidenceScope = "canada" | "quebec" | "quebec_city" | "montreal" | "ontario" | "gta" | "toronto" | "ottawa" | "british_columbia" | "alberta" | "saskatchewan" | "manitoba" | "new_brunswick" | "nova_scotia" | "prince_edward_island" | "newfoundland_labrador" | "yukon" | "northwest_territories" | "nunavut" | "united_states" | "us_new_england" | "us_mid_atlantic" | "us_midwest" | "us_mid_america" | "us_south" | "us_west" | "new_york" | "vermont" | "maine" | "new_hampshire" | "massachusetts" | "california" | "illinois" | "illinois_non_chicago" | "chicago_metro" | "texas" | "austin_msa" | "houston_city";
type Discipline = "all" | "circus" | "theatre" | "dance" | "music" | "media";
type RadarFamily = "all" | "circus" | "street" | "fringe" | "film" | "showcase";
type RadarSearchTag = "all" | "regional_festival" | "event_performance" | "choreographer_development" | "residency";
type RadarSearchTagKey = Exclude<RadarSearchTag, "all">;
type RadarParticipation = "international" | "open_access" | "selection" | "regional_conditions" | "language_conditions" | "eligibility_check";
type RadarStatus = "open" | "upcoming" | "watch";
type CoverageKey =
  | "travel"
  | "stay"
  | "visa"
  | "transport"
  | "promotion"
  | "market"
  | "touring"
  | "fees"
  | "production"
  | "research"
  | "creation"
  | "recording"
  | "mentorship"
  | "training";
type MatchState = "possible" | "conditional" | "verify" | "ineligible";
type FundingMatchState = Exclude<MatchState, "ineligible">;
type LegalStatus =
  | "citizen"
  | "permanent"
  | "protected"
  | "permanent_pending"
  | "temporary_work"
  | "temporary_no_work"
  | "unsure";
type ProvinceHistory = "twelve_plus" | "six_to_eleven" | "under_six" | "unsure";
type TorontoHistory = "meets" | "does_not" | "unsure";
type CollectiveComposition =
  | "all"
  | "three_quarters"
  | "two_thirds"
  | "majority_qualified"
  | "half_qualified"
  | "under_half"
  | "unsure";
type CollectiveSize = "two" | "three_plus" | "unsure";
type OrganizationRegistration = "yes" | "no" | "unsure";
type YesNoUnsure = "yes" | "no" | "unsure";
type CanadaArrival = "after_2020" | "in_2019" | "before_2019" | "unsure";
type AgeBand = "under_18" | "eighteen_thirty" | "over_thirty" | "unsure";
type EligibilityReasonKey =
  | "statusUnknown"
  | "statusNotAccepted"
  | "statusConditional"
  | "statusVerification"
  | "provinceHistoryUnknown"
  | "provinceHistoryTooShort"
  | "torontoHistoryUnknown"
  | "torontoHistoryTooShort"
  | "groupUnknown"
  | "groupNotEnough"
  | "groupSizeUnknown"
  | "organizationUnknown"
  | "organizationNotEligible"
  | "organizationProgramCheck"
  | "usOrganizationUnknown"
  | "usOrganizationNotEligible"
  | "fiscalSponsorUnknown"
  | "fiscalSponsorMissing"
  | "sinUnknown"
  | "sinMissing"
  | "usPaymentUnknown"
  | "usPaymentMissing"
  | "arrivalUnknown"
  | "arrivalTooEarly"
  | "ageUnknown"
  | "ageOutOfRange"
  | "professionalPracticeCheck";

type Localized = Record<Language, string>;

type FundingMatch = {
  fundingId: string;
  state: FundingMatchState;
  note: Localized;
};

type RadarFundingReview = {
  status: "suggested" | "reviewed_no_match" | "pending_terms";
  verifiedAt: string;
  note: Localized;
  fundingMatches: FundingMatch[];
};

type FestivalRadar = {
  id: string;
  title: string;
  country: string;
  city: string;
  region: string;
  family: Exclude<RadarFamily, "all">;
  participation: RadarParticipation;
  status: RadarStatus;
  deadlineDate: string | null;
  // YYYY-MM-DD, only when the organizer officially gives an exact opening date.
  openDate?: string;
  deadlineLabel: Localized;
  deadlineTimeZone?: string;
  nextCheckDate: string;
  sourceUrl: string;
  networkSourceUrl?: string;
  verifiedAt: string;
  linkedOpportunityId?: string;
  decisionGuide?: OpportunityDecisionGuide;
  fundingReview?: RadarFundingReview;
};

type OpportunityPracticality = "supported" | "conditional" | "self_funded" | "verify" | "not_direct";

type OpportunityDecisionGuide = {
  access: Localized;
  applicantCost: Localized;
  organizerSupport: Localized;
  quebecAssessment: {
    state: OpportunityPracticality;
    note: Localized;
  };
};

type Opportunity = {
  id: string;
  title: string;
  organizer: string;
  country: string;
  city: string;
  status: "open" | "rolling" | "upcoming";
  openDate?: string;
  deadlineDate: string | null;
  deadlineLabel: Localized;
  deadlineTimeZone?: string;
  profiles: Profile[];
  disciplines: Exclude<Discipline, "all">[];
  summary: Localized;
  requirements: Record<Language, string[]>;
  decisionGuide: OpportunityDecisionGuide;
  applicationLanguages: string[];
  sourceUrl: string;
  verifiedAt: string;
  fundingMatches: FundingMatch[];
};

type CandidateStatus = "open" | "rolling" | "upcoming";
type CandidateStatusFilter = "all" | "active" | "upcoming";
type CandidateRegionFilter = "all" | "canada" | "north_america" | "latin_america" | "europe" | "asia" | "oceania" | "africa" | "middle_east" | "global";
type CandidateParticipationFilter = "all" | "international" | "open_access" | "selection" | "conditions";
type CandidateSupportFilter = "all" | OpportunityPracticality;
type CandidateSort = "deadline" | "support" | "title";
type FundingSection = "direct" | "radar" | "regional";
type CandidateRoute =
  | {
    candidateId: string;
    source: "call";
    status: CandidateStatus;
    opportunity: Opportunity;
  }
  | {
    candidateId: string;
    source: "radar";
    status: Exclude<RadarStatus, "watch">;
    radar: FestivalRadar;
  };

type Funding = {
  id: string;
  deadlineDate: string | null;
  deadlineTimeZone?: string;
  deadlineTime?: string;
  afterDeadline?: { deadline: Localized; deadlineDate?: string; availability?: "closed" }[];
  nextCheckDate: string;
  name: string;
  funder: string;
  profiles: Profile[];
  residencies: ResidenceScope[];
  disciplines: Discipline[];
  purpose: "mobility_export" | "home_base_creation" | "career_support";
  kind: "grant" | "paid_program";
  availability?: "closed";
  deadline: Localized;
  amount: Localized;
  coverage: CoverageKey[];
  cashflow: Localized;
  eligibility: {
    individualStatuses?: LegalStatus[];
    representativeStatuses?: LegalStatus[];
    conditionalStatuses?: LegalStatus[];
    verificationStatuses?: LegalStatus[];
    minimumProvinceMonths?: 6 | 12;
    minimumTorontoMonths?: 12;
    collectiveRule?: "cca_half" | "cam_two_thirds" | "oac_half" | "tac_majority" | "ottawa_half" | "afa_all" | "sk_half" | "ns_majority" | "pei_majority" | "yukon_three_quarters" | "usai_half";
    organizationRegisteredInCanada?: true;
    organizationRegisteredInUs?: true;
    fiscalSponsorRequired?: true;
    organizationVerificationRequired?: true;
    professionalPracticeVerificationRequired?: true;
    sinRequired?: true;
    usPaymentEligibilityRequired?: true;
    arrivalOnOrAfter?: "2019-01-01" | "2020-01-01";
    ageRange?: { min?: 16 | 18; max?: 30 };
    note: Localized;
    sourceUrl: string;
    verifiedAt: string;
  };
  sourceUrl: string;
  verifiedAt: string;
};

type Assessment = { state: MatchState; reasonKeys: EligibilityReasonKey[] };

const opportunities = opportunityData as Opportunity[];
const fundingPrograms = fundingData as Funding[];
const festivalRadar = festivalRadarData as FestivalRadar[];
const candidatePageSize = 5;
const fundingPageSize = 3;
const feedbackFormUrl = "https://docs.google.com/forms/d/e/1FAIpQLSc1pPGdqvVjMyocYNT7q-4JcVkn-c7c__ef1cveCDZ1Jf6hAQ/viewform";
const SITE_VERSION = `v${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo" }).format(new Date())}`;
const protectedPersonGlossaryUrl = "https://www.canada.ca/en/services/immigration-citizenship/helpcentre/glossary.html#protected_person";
const languageStorageKey = "mesure-canada-language";
const languageChangeEvent = "mesure-canada-language-change";
const savedCandidatesStorageKey = "mesure-canada-saved-candidates-v1";
const savedCandidatesChangeEvent = "mesure-canada-saved-candidates-change";
const savedCandidateLimit = 3;
let inMemoryLanguage: Language = "fr";
const emptySavedCandidateIds: readonly string[] = [];
let inMemorySavedCandidateIds: readonly string[] = emptySavedCandidateIds;
let lastSavedCandidateStorageValue: string | null = null;

function isLanguage(value: string | null): value is Language {
  return value === "fr" || value === "en" || value === "ja";
}

function subscribeToLanguage(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(languageChangeEvent, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(languageChangeEvent, callback);
  };
}

function getLanguageSnapshot(): Language {
  try {
    const savedLanguage = window.localStorage.getItem(languageStorageKey);
    if (isLanguage(savedLanguage)) return savedLanguage;
  } catch {
    // Fall back to memory when browser storage is unavailable.
  }
  return inMemoryLanguage;
}

function getServerLanguageSnapshot(): Language {
  return "fr";
}

function usePersistentLanguage() {
  const language = useSyncExternalStore<Language>(
    subscribeToLanguage,
    getLanguageSnapshot,
    getServerLanguageSnapshot,
  );

  useEffect(() => {
    document.documentElement.lang = language === "fr" ? "fr-CA" : language === "en" ? "en-CA" : "ja";
  }, [language]);

  const setLanguage = (nextLanguage: Language) => {
    inMemoryLanguage = nextLanguage;
    try {
      window.localStorage.setItem(languageStorageKey, nextLanguage);
    } catch {
      // Language still changes for the current page when storage is unavailable.
    }
    window.dispatchEvent(new Event(languageChangeEvent));
  };

  return [language, setLanguage] as const;
}

function parseSavedCandidateIds(value: string | null): readonly string[] {
  if (!value) return emptySavedCandidateIds;
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return emptySavedCandidateIds;
    return [...new Set(parsed.filter((item): item is string => typeof item === "string"))].slice(0, savedCandidateLimit);
  } catch {
    return emptySavedCandidateIds;
  }
}

function subscribeToSavedCandidates(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(savedCandidatesChangeEvent, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(savedCandidatesChangeEvent, callback);
  };
}

function getSavedCandidateIdsSnapshot(): readonly string[] {
  try {
    const storedValue = window.localStorage.getItem(savedCandidatesStorageKey);
    if (storedValue !== lastSavedCandidateStorageValue) {
      inMemorySavedCandidateIds = parseSavedCandidateIds(storedValue);
      lastSavedCandidateStorageValue = storedValue;
    }
  } catch {
    // Keep the in-memory shortlist when browser storage is unavailable.
  }
  return inMemorySavedCandidateIds;
}

function getServerSavedCandidateIdsSnapshot(): readonly string[] {
  return emptySavedCandidateIds;
}

function useSavedCandidateIds() {
  const savedCandidateIds = useSyncExternalStore<readonly string[]>(
    subscribeToSavedCandidates,
    getSavedCandidateIdsSnapshot,
    getServerSavedCandidateIdsSnapshot,
  );

  const setSavedCandidateIds = (nextCandidateIds: readonly string[]) => {
    const normalizedIds = parseSavedCandidateIds(JSON.stringify(nextCandidateIds));
    const storedValue = JSON.stringify(normalizedIds);
    inMemorySavedCandidateIds = normalizedIds;
    lastSavedCandidateStorageValue = storedValue;
    try {
      window.localStorage.setItem(savedCandidatesStorageKey, storedValue);
    } catch {
      // The shortlist still works for the current page when storage is unavailable.
    }
    window.dispatchEvent(new Event(savedCandidatesChangeEvent));
  };

  return [savedCandidateIds, setSavedCandidateIds] as const;
}

const copy = {
  fr: {
    edition: "Canada + États-Unis · bêta",
    ledgerEdition: "Canada + États-Unis · Registre de veille",
    radarLink: "Consulter le registre de veille",
    backToSearch: "Retour à la recherche d’occasions",
    aboutNav: "À propos de MESURE",
    sourceNotice: {
      label: "À propos des informations",
      text: "Les informations sont recueillies et organisées à partir des sources primaires des organisateurs. Elles peuvent différer des informations les plus récentes en raison du délai de mise à jour. Vérifiez toujours les détails sur chaque site officiel.",
    },
    siteNotice: {
      label: "BÊTA",
      text: "Informations collectées à partir des sources primaires des organisateurs.",
    },
    betaNotice: {
      label: "BÊTA",
      before: "Ce site est actuellement en version bêta. Pour nous transmettre une suggestion, un commentaire ou une correction, utilisez",
      link: "le formulaire",
      after: ".",
    },
    eyebrow: "Du Canada et des États-Unis vers les festivals, les diffuseurs et les résidences du monde entier",
    headline: "Découvrez où votre art pourrait vous mener.",
    intro:
      "Explorez des appels vérifiés en cirque, arts de la rue, festivals Fringe, arts de la scène, cinéma, vitrines professionnelles et résidences. Des possibilités de financement sont ensuite proposées, uniquement lorsqu’elles peuvent être étayées par les critères officiels.",
    stamp: `${festivalRadar.length} possibilités au Canada, aux États-Unis et à l’international · ${opportunities.length} appels dont le financement a été analysé · ${fundingPrograms.length} programmes de soutien · dernières mises à jour le 25 décembre 2026`,
    baseKicker: "Votre point de départ",
    baseHeading: "Où résidez-vous actuellement?",
    baseNote: "Votre pays, votre État ou votre province de résidence déterminent les programmes affichés; la nationalité est évaluée séparément.",
    mobileUi: {
      currentBase: "Lieu actuel",
      currentProfile: "Profil actuel",
      change: "Modifier",
      collapse: "Réduire",
      detail: "Fiche pratique",
      closeDetail: "Fermer",
    },
    countryLabel: "Pays de résidence",
    countries: { canada: "Canada", united_states: "États-Unis" },
    usPriorityRegions: "États et zones urbaines prioritaires",
    usOtherRegions: "Autres régions américaines",
    usBetaNote: "La phase 2 ajoute la Californie, l’Illinois et le Texas. Choisissez la zone la plus précise: certaines enveloppes sont municipales ou excluent le Grand Chicago.",
    regions: { quebec: "Québec", ontario: "Ontario", british_columbia: "Colombie-Britannique", alberta: "Alberta", saskatchewan: "Saskatchewan", manitoba: "Manitoba", new_brunswick: "Nouveau-Brunswick", nova_scotia: "Nouvelle-Écosse", prince_edward_island: "Île-du-Prince-Édouard", newfoundland_labrador: "Terre-Neuve-et-Labrador", yukon: "Yukon", northwest_territories: "Territoires du Nord-Ouest", nunavut: "Nunavut" },
    otherRegions: "Autres provinces et territoires",
    residences: {
      montreal: "Île de Montréal",
      quebec_city: "Ville de Québec",
      quebec: "Ailleurs au Québec",
      gatineau: "Gatineau",
      toronto: "Ville de Toronto",
      gta: "RGT hors Toronto",
      ottawa: "Ville d’Ottawa",
      british_columbia: "Colombie-Britannique",
      alberta: "Alberta",
      saskatchewan: "Saskatchewan",
      manitoba: "Manitoba",
      new_brunswick: "Nouveau-Brunswick",
      nova_scotia: "Nouvelle-Écosse",
      prince_edward_island: "Île-du-Prince-Édouard",
      newfoundland_labrador: "Terre-Neuve-et-Labrador",
      yukon: "Yukon",
      northwest_territories: "Territoires du Nord-Ouest",
      nunavut: "Nunavut",
      new_york: "État de New York",
      vermont: "Vermont",
      maine: "Maine",
      new_hampshire: "New Hampshire",
      massachusetts: "Massachusetts",
      california: "Californie",
      chicago_metro: "Grand Chicago",
      illinois_non_chicago: "Illinois hors Grand Chicago",
      austin_msa: "Région métropolitaine d’Austin",
      houston_city: "Ville de Houston",
      texas_other: "Texas hors Austin / Houston",
      us_new_england_other: "Autre État de la Nouvelle-Angleterre",
      us_mid_atlantic_other: "Autre État du Mid-Atlantic",
      us_midwest: "Région Arts Midwest",
      us_mid_america: "Région Mid-America",
      us_south: "Sud des États-Unis",
      us_west: "Ouest des États-Unis",
    },
    profileHeading: "Votre situation",
    profile: "Vous présentez une demande à titre de…",
    discipline: "Votre discipline",
    profiles: { artist: "Artiste individuel·le", collective: "Collectif non incorporé", organization: "Organisme / compagnie" },
    disciplines: { all: "Toutes", circus: "Cirque / jonglerie", theatre: "Théâtre", dance: "Danse", music: "Musique", media: "Arts médiatiques / éducation artistique" },
    legalStatusArtist: "Votre statut de résidence ou d’immigration",
    legalStatusCollective: "Statut de la personne responsable",
    legalStatuses: {
      unsure: "Je ne sais pas / à vérifier",
      citizen: "Citoyenneté canadienne",
      permanent: "Résidence permanente",
      protected: "Personne protégée",
      permanent_pending: "Demande de résidence permanente en cours",
      temporary_work: "Statut temporaire avec autorisation de travail valide",
      temporary_no_work: "Statut temporaire sans autorisation de travail",
    },
    legalStatusesUs: { unsure: "Je ne sais pas / à vérifier", citizen: "Citoyenneté américaine", permanent: "Résidence permanente (Green Card)", protected: "Statut de réfugié, d’asile ou autre protection", permanent_pending: "Demande de résidence permanente en cours", temporary_work: "Statut temporaire avec autorisation de travail", temporary_no_work: "Statut temporaire sans autorisation de travail" },
    provinceHistory: { quebec: "Durée de résidence au Québec — pour vous ou les membres admissibles", ontario: "Durée de résidence en Ontario — pour vous ou les membres admissibles", british_columbia: "Durée de résidence en Colombie-Britannique — pour vous ou les membres admissibles", alberta: "Durée de résidence en Alberta — pour vous ou les membres admissibles", saskatchewan: "Durée de résidence en Saskatchewan — pour vous ou les membres admissibles", manitoba: "Durée de résidence au Manitoba — pour vous ou les membres admissibles", new_brunswick: "Durée de résidence au Nouveau-Brunswick — pour vous ou les membres admissibles", nova_scotia: "Durée de résidence en Nouvelle-Écosse — pour vous ou les membres admissibles", prince_edward_island: "Durée de résidence à l’Île-du-Prince-Édouard — pour vous ou les membres admissibles", newfoundland_labrador: "Durée de résidence à Terre-Neuve-et-Labrador — pour vous ou les membres admissibles", yukon: "Durée de résidence au Yukon — pour vous ou les membres admissibles", northwest_territories: "Durée de résidence aux Territoires du Nord-Ouest — pour vous ou les membres admissibles", nunavut: "Durée de résidence au Nunavut — pour vous ou les membres admissibles", new_york: "Depuis combien de temps résidez-vous dans l’État de New York?", vermont: "Depuis combien de temps résidez-vous au Vermont?", maine: "Depuis combien de temps résidez-vous dans le Maine?", new_hampshire: "Depuis combien de temps résidez-vous au New Hampshire?", massachusetts: "Depuis combien de temps résidez-vous au Massachusetts?", california: "Depuis combien de temps résidez-vous en Californie?", chicago_metro: "Depuis combien de temps résidez-vous en Illinois?", illinois_non_chicago: "Depuis combien de temps résidez-vous en Illinois?", austin_msa: "Depuis combien de temps résidez-vous au Texas?", houston_city: "Depuis combien de temps résidez-vous au Texas?", texas_other: "Depuis combien de temps résidez-vous au Texas?", us_new_england_other: "Depuis combien de temps résidez-vous dans cet État?", us_mid_atlantic_other: "Depuis combien de temps résidez-vous dans cet État ou territoire?", us_midwest: "Depuis combien de temps résidez-vous dans cet État?", us_mid_america: "Depuis combien de temps résidez-vous dans cet État?", us_south: "Depuis combien de temps résidez-vous dans cet État ou territoire?", us_west: "Depuis combien de temps résidez-vous dans cet État ou territoire?" },
    provinceHistories: { unsure: "Je ne sais pas / à vérifier", twelve_plus: "12 mois ou plus", six_to_eleven: "De 6 à moins de 12 mois", under_six: "Moins de 6 mois" },
    torontoHistory: "Résidence dans la ville de Toronto pendant au moins un an",
    torontoHistories: { unsure: "Je ne sais pas / à vérifier", meets: "Oui", does_not: "Non" },
    sinStatus: "Avez-vous un numéro d’assurance sociale (NAS) valide?",
    usPaymentStatus: "Pour la voie destinée aux personnes qui n’ont pas la citoyenneté américaine à Houston, remplissez-vous les trois conditions : SSN actif, compte de chèques américain et capacité à recevoir directement la subvention?",
    yesNoUnsure: { unsure: "Je ne sais pas / à vérifier", yes: "Oui", no: "Non" },
    canadaArrival: "Date d’arrivée au Canada",
    canadaArrivals: { unsure: "Je ne sais pas / à vérifier", after_2020: "Après le 1er janvier 2020", in_2019: "Du 1er janvier 2019 au 1er janvier 2020", before_2019: "Avant le 1er janvier 2019" },
    ageBand: "Votre tranche d’âge",
    ageBands: { unsure: "Je préfère vérifier", under_18: "Moins de 18 ans", eighteen_thirty: "18 à 30 ans", over_thirty: "Plus de 30 ans" },
    collectiveSize: "Taille du collectif",
    collectiveSizes: { unsure: "Je ne sais pas / à vérifier", two: "2 membres principaux", three_plus: "3 membres principaux ou plus" },
    collectiveComposition: "Part des membres qui satisfont le statut et la résidence demandés",
    collectiveCompositions: {
      unsure: "Je ne sais pas / à vérifier",
      all: "Tous les membres principaux",
      three_quarters: "Au moins les trois quarts",
      two_thirds: "Au moins les deux tiers",
      majority_qualified: "Plus de la moitié",
      half_qualified: "Exactement la moitié",
      under_half: "Moins de la moitié",
    },
    collectiveCompositionNote: "Pour le Conseil des arts du Canada, les deux membres d’un duo doivent être admissibles.",
    organizationRegistration: "Statut juridique de l’organisme",
    organizationRegistrations: { unsure: "Je ne sais pas / à vérifier", yes: "Constitué ou enregistré au Canada", no: "Non constitué ou non enregistré au Canada" },
    organizationRegistrationsUs: { unsure: "Je ne sais pas / à vérifier", yes: "Entité américaine admissible (organisme, gouvernement ou tribu)", no: "Aucune entité américaine admissible" },
    fiscalSponsor: "Avez-vous un organisme américain admissible pouvant agir comme fiscal sponsor?",
    fiscalSponsorNote: "Certains programmes exigent un fiscal sponsor, tandis que d’autres l’interdisent. MESURE évalue chaque règle séparément.",
    privacyNotice: {
      label: "Confidentialité",
      text: "Vos réponses restent dans cette page pendant votre visite. MESURE ne les enregistre pas et ne les transmet pas. Le formulaire de commentaires Google est un service distinct.",
    },
    profileNote: "La présélection est volontairement prudente. Une réponse inconnue produit « à confirmer », jamais une admissibilité positive.",
    callsHeading: "Appels pertinents",
    callsCount: "résultats",
    candidateFilters: {
      heading: "Filtrer les appels",
      statusLabel: "Statut",
      regionLabel: "Région",
      participationLabel: "Accès",
      supportLabel: "Prise en charge",
      sortLabel: "Trier",
      status: { all: "Tous les statuts", active: "Ouverts maintenant", upcoming: "À venir" },
      regions: { all: "Toutes les régions", canada: "Canada", north_america: "Amérique du Nord hors Canada", latin_america: "Amérique latine", europe: "Europe", asia: "Asie", oceania: "Océanie", africa: "Afrique", middle_east: "Moyen-Orient", global: "Mondial / itinérant" },
      participation: { all: "Tous les accès", international: "Candidature internationale", open_access: "Accès libre", selection: "Sélection sur dossier", conditions: "Conditions locales ou linguistiques" },
      support: { all: "Toutes les situations", supported: "Soutien logistique important", conditional: "À décider après vérification", self_funded: "Autofinancement à prévoir", verify: "Contacter l’organisateur", not_direct: "Pas de candidature directe" },
      sort: { deadline: "État puis échéance", support: "Soutien le plus fort", title: "Titre A–Z" },
      reset: "Réinitialiser les filtres",
    },
    selectPrompt: { heading: "Choisissez un appel pour ouvrir sa fiche", body: "La réalité de l’accès, les coûts à votre charge, le soutien de l’organisateur et les aides reliées apparaîtront ici." },
    candidateCard: { caution: "Élément déterminant", pending: "Les coûts et conditions d’accueil n’ont pas encore été examinés en détail." },
    deadlineTimeZone: { label: "Fuseau horaire", unknown: "Heure locale à confirmer", noDate: "Échéance non publiée" },
    glossary: {
      heading: "Termes utilisés sur MESURE",
      intro: "Trois mots qui changent souvent l’admissibilité ou la nature d’une occasion.",
      officialDefinition: "Définition officielle d’IRCC",
      protected: { term: "Personne protégée", short: "Statut officiel distinct d’une demande d’asile en attente.", definition: "Statut déterminé par la CISR ou IRCC après une décision favorable de protection. Vérifiez le document officiel qui confirme votre statut." },
      collective: { term: "Collectif non incorporé", short: "Groupe d’artistes sans personne morale distincte.", definition: "Des artistes qui travaillent et déposent ensemble sans organisme incorporé distinct. Chaque bailleur peut appliquer sa propre définition." },
      showcase: { term: "Vitrine professionnelle", short: "Présentation courte destinée aux diffuseurs et programmateurs.", definition: "Présentation conçue pour obtenir une programmation, une tournée ou des rencontres professionnelles; ce n’est pas nécessairement un engagement public ordinaire." },
    },
    shortlist: {
      heading: "Candidatures à garder",
      count: (count: number) => `${count} / ${savedCandidateLimit}`,
      empty: "Enregistrez jusqu’à trois appels pour les comparer sans créer de compte.",
      save: "Garder",
      saved: "Gardé",
      remove: "Retirer",
      limit: "Trois appels maximum. Retirez-en un pour en garder un autre.",
      compare: "Comparer les candidatures gardées",
      fields: { deadline: "Échéance", access: "Accès", applicantCost: "Coûts à votre charge", organizerSupport: "Soutien de l’organisateur", funding: "Aides reliées", action: "Fiche" },
      fundingPending: "Aucune aide directement reliée pour l’instant",
      practicalReviewPending: "Conditions pratiques à vérifier",
      open: "Ouvrir la fiche",
    },
    actionChecklist: {
      heading: "Prochaines actions",
      intro: "Cochez au fur et à mesure. Cette liste reste uniquement dans cette page.",
      fit: "Confirmer que le projet et l’équipe satisfont les conditions d’accès",
      organizer: "Demander par écrit les conditions manquantes à l’organisateur",
      costs: "Chiffrer le reste à charge et l’avance de trésorerie",
      funding: "Vérifier les aides reliées et leurs échéances",
      apply: "Fixer une échéance personnelle et préparer la candidature",
      official: "Ouvrir l’appel officiel",
    },
    showMoreCalls: (count: number, remaining: number) => `Voir ${count} possibilités de plus · ${remaining} restantes`,
    showMoreFunding: (count: number, remaining: number) => `Voir ${count} aides de plus · ${remaining} restantes`,
    radar: {
      kicker: "Radar international",
      heading: "Festivals et marchés à suivre, sans confondre les cycles terminés avec les possibilités actives.",
      intro: "Un registre fondé sur des sources officielles pour le cirque, les arts de la rue, les festivals Fringe, le cinéma et les marchés professionnels. Chaque fiche indique si la possibilité est ouverte, annoncée ou à surveiller.",
      count: "possibilités recensées",
      regions: "régions",
      all: "Tous",
      familyFilter: "Discipline / réseau",
      formatFilter: "Type d’occasion",
      families: { circus: "Cirque", street: "Arts de la rue", fringe: "Fringe", film: "Cinéma", showcase: "Vitrines / marchés" },
      searchTags: {
        regional_festival: "Appels de festivals régionaux",
        event_performance: "Prestations événementielles",
        choreographer_development: "Développement chorégraphique",
        residency: "Résidences / création sur place",
      },
      searchTagDescriptions: {
        regional_festival: "Trouver des appels de festivals et de scènes régionales",
        event_performance: "Trouver des inscriptions et sélections pour se produire",
        choreographer_development: "Trouver des programmes destinés aux chorégraphes",
        residency: "Trouver des résidences et des périodes de création sur place",
      },
      noTagResults: "Aucune possibilité vérifiée ne correspond encore à cette catégorie.",
      participation: { international: "Candidature internationale", open_access: "Accès libre", selection: "Sélection sur dossier", regional_conditions: "Conditions locales à vérifier", language_conditions: "Conditions linguistiques à vérifier", eligibility_check: "Admissibilité à confirmer" },
      status: { open: "Ouvert", upcoming: "À venir", watch: "À surveiller" },
      official: "Voir la source officielle ↗",
      network: "Voir aussi une source officielle complémentaire ↗",
      nextCheck: "Prochaine vérification",
      verified: "Vérifié le",
      note: "Le registre n’affirme jamais qu’un appel est ouvert au-delà de la date vérifiée. Ouvrez la source avant de préparer un dossier.",
      candidateSource: "Possibilité active repérée",
      candidateChosen: "Possibilité sélectionnée dans le radar",
      fundingCheck: "Financement à vérifier séparément",
      fundingCheckNote: "Cette possibilité est ouverte ou annoncée, mais ses conditions et ses dépenses ne sont pas assez détaillées pour y associer automatiquement un financement. Vérifiez d’abord l’appel officiel, puis le programme de financement.",
      fundingReviewHeading: "Analyse du financement",
      fundingReviewStatus: {
        suggested: "Possibilités étayées par les critères officiels",
        reviewed_no_match: "Analyse terminée : aucune correspondance suffisamment étayée",
        pending_terms: "En attente de modalités suffisantes",
      },
      fundingSuggested: "Possibilités de financement à envisager sous conditions",
      fundingSuggestedForProfile: "Aucune possibilité analysée ne correspond au profil et au lieu de résidence sélectionnés.",
      fundingReviewed: "Analyse du financement effectuée le",
      fundingLinked: "Financement lié dans la fiche détaillée",
    },
    noResults: "Aucun appel de l’échantillon ne correspond à ce profil. Essayez une autre discipline.",
    fundingHeading: "Plan de financement",
    chosen: "Occasion choisie",
    officialCall: "Voir l’appel officiel ↗",
    decisionGuideHeading: "Décider avant de budgéter",
    decisionLabels: { access: "Possibilité de déposer", applicantCost: "Coûts à assumer", organizerSupport: "Pris en charge par l’organisateur", quebec: "Évaluation selon votre lieu de résidence" },
    practicality: { supported: "Soutien logistique important", conditional: "À décider après vérification", self_funded: "Autofinancement à prévoir", verify: "Contacter d’abord l’organisateur", not_direct: "Pas de candidature directe depuis votre lieu de résidence" },
    decisionGuideNote: "Évaluation de MESURE fondée sur les conditions publiées; elle ne mesure ni la probabilité de sélection ni la qualité artistique.",
    fundingFor: "Programmes directement associés",
    noFunding: "Aucun programme n’est directement lié à cet appel. Les autres programmes accessibles depuis votre lieu de résidence restent visibles ci-dessous, sans laisser entendre qu’un lien a été établi.",
    regionalHeading: "Autres programmes accessibles depuis votre lieu de résidence",
    regionalNote: "Ce programme correspond à votre lieu de résidence et à votre profil, mais n’est pas encore lié à cet appel précis. Vérifiez l’objet du financement avant de l’inclure au budget.",
    officialFunding: "Vérifier le programme officiel ↗",
    eligibilityHeading: "Contrôle d’admissibilité",
    eligibilitySource: "Vérifier les critères officiels ↗",
    eligibilityReasons: {
      statusUnknown: "Le statut de séjour doit être confirmé.",
      statusNotAccepted: "Le statut sélectionné n’est pas accepté par ce programme.",
      statusConditional: "Ce statut peut être considéré, sous réserve d’une autorisation valide et des conditions propres au programme.",
      statusVerification: "La page officielle ne tranche pas ce statut; contactez le programme.",
      provinceHistoryUnknown: "La durée de résidence dans l’État, la province ou le territoire doit être confirmée.",
      provinceHistoryTooShort: "La durée de résidence est inférieure au minimum exigé par ce programme.",
      torontoHistoryUnknown: "La durée de résidence dans la ville de Toronto doit être confirmée.",
      torontoHistoryTooShort: "Ce programme exige au moins un an de résidence dans la ville de Toronto.",
      groupUnknown: "La composition du collectif doit être confirmée.",
      groupNotEnough: "Le collectif n’atteint pas le seuil de membres admissibles.",
      groupSizeUnknown: "Le nombre de membres principaux doit être confirmé.",
      organizationUnknown: "Le statut de constitution ou d’enregistrement au Canada doit être confirmé.",
      organizationNotEligible: "Un organisme constitué ou enregistré au Canada est requis.",
      usOrganizationUnknown: "Le statut de l’entité américaine doit être confirmé.",
      usOrganizationNotEligible: "Une entité américaine admissible est requise.",
      fiscalSponsorUnknown: "La disponibilité d’un fiscal sponsor doit être confirmée.",
      fiscalSponsorMissing: "Ce programme exige un fiscal sponsor admissible.",
      organizationProgramCheck: "Les conditions propres à l’organisme doivent être vérifiées dans le guide.",
      sinUnknown: "La possession d’un NAS doit être confirmée.",
      sinMissing: "Un NAS valide est requis pour ce programme.",
      usPaymentUnknown: "Les conditions de paiement de la voie non-citoyenne de Houston doivent être confirmées.",
      usPaymentMissing: "La voie destinée aux personnes qui n’ont pas la citoyenneté américaine à Houston exige un SSN actif, un compte de chèques américain et la capacité de recevoir directement les fonds.",
      arrivalUnknown: "La date d’arrivée au Canada doit être confirmée.",
      arrivalTooEarly: "La date d’arrivée ne correspond pas à la cohorte de nouveaux arrivants.",
      ageUnknown: "L’âge doit être confirmé.",
      ageOutOfRange: "La tranche d’âge ne correspond pas au programme.",
      professionalPracticeCheck: "Le statut professionnel, la reconnaissance par les pairs et les preuves de revenus doivent être vérifiés.",
    },
    states: { possible: "Critères apparemment satisfaits", conditional: "Possible sous condition", verify: "À confirmer", ineligible: "Non admissible selon ces réponses" },
    purposes: { mobility_export: "Mobilité / diffusion", home_base_creation: "Création locale", career_support: "Parcours / mentorat" },
    kinds: { grant: "Subvention", paid_program: "Programme rémunéré" },
    closed: "Cohorte fermée",
    coverage: { travel: "transport", stay: "séjour", visa: "visa", transport: "équipement", promotion: "promotion", market: "prospection", touring: "tournée", fees: "honoraires", production: "production", research: "recherche", creation: "création", recording: "enregistrement", mentorship: "mentorat", training: "formation" },
    sourceNote: "Outil de présélection seulement. Avant toute décision, consultez la page officielle, sa date de vérification et les pièces justificatives demandées.",
    verified: "Information officielle vérifiée le",
    languageLabel: "Langue d’affichage",
    matcherLabel: "Correspondance entre appels et financement",
    eligibleCostsLabel: "Types de dépenses admissibles",
    aboutSummary: "À propos de MESURE et règles de confiance",
    whyKicker: "Pourquoi MESURE",
    whyTitle: "Une liste dit ce qui existe. Une mesure dit ce qui manque.",
    whyBody: "Les sites officiels font foi. MESURE relie une occasion réelle aux aides accessibles selon le lieu de résidence, le statut, l’historique local et le moment du projet.",
    rulesKicker: "Règles de confiance",
    rulesTitle: "Aucune « correspondance parfaite » inventée.",
    rules: ["Le lieu de résidence et le statut d’immigration sont deux questions distinctes.", "Si un guide municipal ne précise pas une condition, le résultat devient « à confirmer »; aucune admissibilité n’est supposée.", "Chaque règle déterminante renvoie vers une source officielle et une date de vérification."],
    seriesTitle: "Collection Monosashi",
    seriesLede: "Comparer par conditions et par sources, pas par réputation.",
    seriesNote: "Sites en japonais, pour le Japon.",
    footer: "MESURE — Canada + États-Unis · bêta",
    footerNote: "Échantillon limité. Aucun résultat ne garantit l’admissibilité ni l’obtention d’une aide.",
    status: { open: "Ouvert", rolling: "En continu", upcoming: "Bientôt", closed: "Fermé" },
  },
  en: {
    edition: "Canada + U.S. · beta",
    ledgerEdition: "Canada + U.S. · Monitoring ledger",
    radarLink: "Open the monitoring ledger",
    backToSearch: "Back to opportunity search",
    aboutNav: "About MESURE",
    sourceNotice: {
      label: "About the listings",
      text: "Listings are collected and organized from organizers’ primary sources. Because updates take time, displayed details may differ from the latest information. Always confirm details on each official website.",
    },
    siteNotice: {
      label: "BETA",
      text: "Listings are compiled from organizers’ primary sources.",
    },
    betaNotice: {
      label: "BETA",
      before: "This website is currently in beta. To send a request, comment or correction, please use",
      link: "the feedback form",
      after: ".",
    },
    eyebrow: "From Canada and the U.S. to festivals, venues and residencies worldwide",
    headline: "Find where your art could go next.",
    intro: "Explore verified opportunities across circus, street arts, Fringe, the performing arts, film, professional showcases and residencies. Potential funding appears only when a connection can be supported by official criteria.",
    stamp: `${festivalRadar.length} Canada, U.S. and international opportunity listings · ${opportunities.length} calls with funding links reviewed · ${fundingPrograms.length} support programs · latest updates December 25, 2026`,
    baseKicker: "Your starting point",
    baseHeading: "Where do you currently live?",
    baseNote: "The programs shown depend on your country, state or province of residence; nationality is assessed separately.",
    mobileUi: {
      currentBase: "Current base",
      currentProfile: "Current profile",
      change: "Change",
      collapse: "Collapse",
      detail: "Practical brief",
      closeDetail: "Close",
    },
    countryLabel: "Country of residence",
    countries: { canada: "Canada", united_states: "United States" },
    usPriorityRegions: "Priority states and city areas",
    usOtherRegions: "Other U.S. regions",
    usBetaNote: "Phase 2 adds California, Illinois and Texas. Choose the most precise area: some funds are city-only or exclude the Chicago Metro region.",
    regions: { quebec: "Québec", ontario: "Ontario", british_columbia: "British Columbia", alberta: "Alberta", saskatchewan: "Saskatchewan", manitoba: "Manitoba", new_brunswick: "New Brunswick", nova_scotia: "Nova Scotia", prince_edward_island: "Prince Edward Island", newfoundland_labrador: "Newfoundland and Labrador", yukon: "Yukon", northwest_territories: "Northwest Territories", nunavut: "Nunavut" },
    otherRegions: "Other provinces and territories",
    residences: { montreal: "Island of Montréal", quebec_city: "City of Québec", quebec: "Elsewhere in Québec", gatineau: "Gatineau", toronto: "City of Toronto", gta: "GTA outside Toronto", ottawa: "City of Ottawa", british_columbia: "British Columbia", alberta: "Alberta", saskatchewan: "Saskatchewan", manitoba: "Manitoba", new_brunswick: "New Brunswick", nova_scotia: "Nova Scotia", prince_edward_island: "Prince Edward Island", newfoundland_labrador: "Newfoundland and Labrador", yukon: "Yukon", northwest_territories: "Northwest Territories", nunavut: "Nunavut", new_york: "New York State", vermont: "Vermont", maine: "Maine", new_hampshire: "New Hampshire", massachusetts: "Massachusetts", california: "California", chicago_metro: "Chicago Metro", illinois_non_chicago: "Illinois outside Chicago Metro", austin_msa: "Austin metropolitan area", houston_city: "City of Houston", texas_other: "Texas outside Austin / Houston", us_new_england_other: "Other New England state", us_mid_atlantic_other: "Other Mid-Atlantic state or territory", us_midwest: "Arts Midwest region", us_mid_america: "Mid-America region", us_south: "Southern U.S. region", us_west: "Western U.S. region" },
    profileHeading: "Your situation",
    profile: "You are applying as…",
    discipline: "Your discipline",
    profiles: { artist: "Individual artist", collective: "Unincorporated collective", organization: "Organization / company" },
    disciplines: { all: "All", circus: "Circus / juggling", theatre: "Theatre", dance: "Dance", music: "Music", media: "Media arts / arts education" },
    legalStatusArtist: "Your immigration or residency status",
    legalStatusCollective: "Status of the application representative",
    legalStatuses: { unsure: "Not sure / needs checking", citizen: "Canadian citizen", permanent: "Permanent resident", protected: "Protected Person", permanent_pending: "Permanent residence application pending", temporary_work: "Temporary status with valid work authorization", temporary_no_work: "Temporary status without work authorization" },
    legalStatusesUs: { unsure: "Not sure / needs checking", citizen: "U.S. citizen", permanent: "Lawful permanent resident (Green Card)", protected: "Refugee, asylee or other protected status", permanent_pending: "Permanent residence application pending", temporary_work: "Temporary status with work authorization", temporary_no_work: "Temporary status without work authorization" },
    provinceHistory: { quebec: "Length of residence in Québec — for you or the qualifying members", ontario: "Length of residence in Ontario — for you or the qualifying members", british_columbia: "Length of residence in British Columbia — for you or the qualifying members", alberta: "Length of residence in Alberta — for you or the qualifying members", saskatchewan: "Length of residence in Saskatchewan — for you or the qualifying members", manitoba: "Length of residence in Manitoba — for you or the qualifying members", new_brunswick: "Length of residence in New Brunswick — for you or the qualifying members", nova_scotia: "Length of residence in Nova Scotia — for you or the qualifying members", prince_edward_island: "Length of residence in Prince Edward Island — for you or the qualifying members", newfoundland_labrador: "Length of residence in Newfoundland and Labrador — for you or the qualifying members", yukon: "Length of residence in Yukon — for you or the qualifying members", northwest_territories: "Length of residence in the Northwest Territories — for you or the qualifying members", nunavut: "Length of residence in Nunavut — for you or the qualifying members", new_york: "How long have you lived in New York State?", vermont: "How long have you lived in Vermont?", maine: "How long have you lived in Maine?", new_hampshire: "How long have you lived in New Hampshire?", massachusetts: "How long have you lived in Massachusetts?", california: "How long have you lived in California?", chicago_metro: "How long have you lived in Illinois?", illinois_non_chicago: "How long have you lived in Illinois?", austin_msa: "How long have you lived in Texas?", houston_city: "How long have you lived in Texas?", texas_other: "How long have you lived in Texas?", us_new_england_other: "How long have you lived in this state?", us_mid_atlantic_other: "How long have you lived in this state or territory?", us_midwest: "How long have you lived in this state?", us_mid_america: "How long have you lived in this state?", us_south: "How long have you lived in this state or territory?", us_west: "How long have you lived in this state or territory?" },
    provinceHistories: { unsure: "Not sure / needs checking", twelve_plus: "12 months or more", six_to_eleven: "6 to under 12 months", under_six: "Under 6 months" },
    torontoHistory: "At least one year living in the City of Toronto",
    torontoHistories: { unsure: "Not sure / needs checking", meets: "Yes", does_not: "No" },
    sinStatus: "Do you have a valid Social Insurance Number (SIN)?",
    usPaymentStatus: "For Houston applicants who are not U.S. citizens, can you meet all three conditions: an active SSN, a domestic U.S. checking account and the ability to accept the grant directly?",
    yesNoUnsure: { unsure: "Not sure / needs checking", yes: "Yes", no: "No" },
    canadaArrival: "When did you arrive in Canada?",
    canadaArrivals: { unsure: "Not sure / needs checking", after_2020: "After January 1, 2020", in_2019: "January 1, 2019 to January 1, 2020", before_2019: "Before January 1, 2019" },
    ageBand: "Your age range",
    ageBands: { unsure: "Prefer to check", under_18: "Under 18", eighteen_thirty: "18–30", over_thirty: "Over 30" },
    collectiveSize: "Collective size",
    collectiveSizes: { unsure: "Not sure / needs checking", two: "2 core members", three_plus: "3 or more core members" },
    collectiveComposition: "Share of members meeting the relevant status and residence rules",
    collectiveCompositions: { unsure: "Not sure / needs checking", all: "All core members", three_quarters: "At least three quarters", two_thirds: "At least two thirds", majority_qualified: "More than half", half_qualified: "Exactly half", under_half: "Fewer than half" },
    collectiveCompositionNote: "For Canada Council, both members of a duo must qualify.",
    organizationRegistration: "Organization’s legal status",
    organizationRegistrations: { unsure: "Not sure / needs checking", yes: "Incorporated or registered in Canada", no: "Not incorporated or registered in Canada" },
    organizationRegistrationsUs: { unsure: "Not sure / needs checking", yes: "Eligible U.S. nonprofit, government or tribal entity", no: "No eligible U.S. entity" },
    fiscalSponsor: "Do you have an eligible U.S. fiscal sponsor?",
    fiscalSponsorNote: "Some programs require one and others prohibit one. MESURE evaluates each rule separately.",
    privacyNotice: {
      label: "Privacy",
      text: "Your answers stay in this page during your visit. MESURE does not store or transmit them. The Google feedback form is a separate service.",
    },
    profileNote: "The pre-screen is deliberately conservative. An unknown answer becomes “needs confirmation,” never a positive eligibility result.",
    callsHeading: "Relevant opportunities",
    callsCount: "results",
    candidateFilters: {
      heading: "Filter opportunities",
      statusLabel: "Status",
      regionLabel: "Region",
      participationLabel: "Application method",
      supportLabel: "Practical support",
      sortLabel: "Sort",
      status: { all: "All statuses", active: "Open now", upcoming: "Upcoming" },
      regions: { all: "All regions", canada: "Canada", north_america: "North America outside Canada", latin_america: "Latin America", europe: "Europe", asia: "Asia", oceania: "Oceania", africa: "Africa", middle_east: "Middle East", global: "Global / touring" },
      participation: { all: "All application methods", international: "International applicants accepted", open_access: "Open access", selection: "Selection required", conditions: "Regional or language conditions" },
      support: { all: "All practical situations", supported: "Strong logistical support", conditional: "Decide after checking", self_funded: "Self-funding required", verify: "Contact the organizer", not_direct: "No direct application" },
      sort: { deadline: "Status then deadline", support: "Strongest support", title: "Title A–Z" },
      reset: "Reset filters",
    },
    selectPrompt: { heading: "Choose a call to open its practical brief", body: "Application access, costs you carry, organizer support, and any linked funding will appear here." },
    candidateCard: { caution: "Key consideration", pending: "Costs and hosting conditions have not yet been reviewed in detail." },
    deadlineTimeZone: { label: "Time zone", unknown: "Local cutoff time to confirm", noDate: "Deadline not published" },
    glossary: {
      heading: "Terms used on MESURE",
      intro: "Three terms that often change eligibility or the nature of an opportunity.",
      officialDefinition: "Official IRCC definition",
      protected: { term: "Protected Person", short: "An official status, not a refugee claim awaiting a decision.", definition: "A status determined by the IRB or IRCC after a positive protection decision. Check the official document that confirms your status." },
      collective: { term: "Unincorporated collective", short: "Artists working together without a separate legal entity.", definition: "Artists who work and apply together without a separately incorporated organization. Each funder may use its own definition." },
      showcase: { term: "Showcase", short: "A short professional presentation for presenters and programmers.", definition: "A presentation intended to lead to programming, touring, or professional meetings; it is not necessarily a standard public booking." },
    },
    shortlist: {
      heading: "Saved candidates",
      count: (count: number) => `${count} / ${savedCandidateLimit}`,
      empty: "Save up to three calls and compare them without creating an account.",
      save: "Save",
      saved: "Saved",
      remove: "Remove",
      limit: "Three-call limit reached. Remove one before saving another.",
      compare: "Compare saved candidates",
      fields: { deadline: "Deadline", access: "Access", applicantCost: "Your costs", organizerSupport: "Organizer support", funding: "Linked funding", action: "Brief" },
      fundingPending: "No directly linked funding yet",
      practicalReviewPending: "Practical terms still need review",
      open: "Open brief",
    },
    actionChecklist: {
      heading: "Next actions",
      intro: "Check these off as you go. This checklist stays only on the current page.",
      fit: "Confirm that the project and team meet the access conditions",
      organizer: "Ask the organizer for missing terms in writing",
      costs: "Estimate your uncovered costs and cash-flow needs",
      funding: "Check linked funding and its deadlines",
      apply: "Set an internal deadline and prepare the application",
      official: "Open the official call",
    },
    showMoreCalls: (count: number, remaining: number) => `Show ${count} more · ${remaining} remaining`,
    showMoreFunding: (count: number, remaining: number) => `Show ${count} more funding programs · ${remaining} remaining`,
    radar: {
      kicker: "International radar",
      heading: "Festivals and markets to follow—without treating closed cycles as current opportunities.",
      intro: "A register based on official sources for circus, street arts, Fringe, film and professional markets. Each entry shows whether the opportunity is open, expected to open or worth monitoring.",
      count: "verified listings",
      regions: "regions",
      all: "All",
      familyFilter: "Discipline / network",
      formatFilter: "Opportunity type",
      families: { circus: "Circus", street: "Street arts", fringe: "Fringe", film: "Film", showcase: "Showcases / markets" },
      searchTags: {
        regional_festival: "Regional festival calls",
        event_performance: "Event performances",
        choreographer_development: "Choreographer development",
        residency: "Artist residencies",
      },
      searchTagDescriptions: {
        regional_festival: "Find festival and regional performance calls",
        event_performance: "Find event performance registrations and selections",
        choreographer_development: "Find development programs for choreographers",
        residency: "Find artist-in-residence and on-site creation opportunities",
      },
      noTagResults: "No verified opportunity matches this category yet.",
      participation: { international: "International applicants accepted", open_access: "Open access", selection: "Selection required", regional_conditions: "Local conditions to check", language_conditions: "Language conditions to check", eligibility_check: "Eligibility to confirm" },
      status: { open: "Open", upcoming: "Opening soon", watch: "Watch next cycle" },
      official: "Open official source ↗",
      network: "Open an additional official source ↗",
      nextCheck: "Next check",
      verified: "Verified",
      note: "This register never treats an old deadline as live. Open the official source before preparing a submission.",
      candidateSource: "Current opportunity from the radar",
      candidateChosen: "Opportunity selected from the radar",
      fundingCheck: "Funding requires a separate check",
      fundingCheckNote: "This opportunity is open or announced, but its conditions and expenses are not detailed enough to link funding automatically. Check the official call first, then the funding program.",
      fundingReviewHeading: "Funding review",
      fundingReviewStatus: {
        suggested: "Potential funding supported by official criteria",
        reviewed_no_match: "Reviewed: no sufficiently supported match found",
        pending_terms: "Waiting for sufficient terms",
      },
      fundingSuggested: "Potential funding to consider under specific conditions",
      fundingSuggestedForProfile: "None of the reviewed programs fits the selected profile and place of residence.",
      fundingReviewed: "Funding review completed",
      fundingLinked: "Funding linked in the detailed listing",
    },
    noResults: "No call in this sample matches the profile. Try another discipline.",
    fundingHeading: "Funding plan",
    chosen: "Selected opportunity",
    officialCall: "Open official call ↗",
    decisionGuideHeading: "Decide before you budget",
    decisionLabels: { access: "How to apply", applicantCost: "Costs you cover", organizerSupport: "Organizer support", quebec: "Feasibility from where you live" },
    practicality: { supported: "Notable logistical support", conditional: "Decide after checking", self_funded: "Build a self-funded budget", verify: "Contact the organizer first", not_direct: "No direct application from where you live" },
    decisionGuideNote: "MESURE’s assessment is based on published terms; it does not score selection odds or artistic quality.",
    fundingFor: "Directly linked programs",
    noFunding: "No program is directly linked to this call. Other programs available where you live remain visible below, without implying a connection.",
    regionalHeading: "Other programs available where you live",
    regionalNote: "This program fits your place of residence and profile but is not yet linked to this specific call. Check its funding purpose before adding it to the budget.",
    officialFunding: "Check official program ↗",
    eligibilityHeading: "Eligibility checkpoint",
    eligibilitySource: "Check official eligibility rules ↗",
    eligibilityReasons: {
      statusUnknown: "Immigration status still needs confirmation.", statusNotAccepted: "The selected status is not accepted by this program.", statusConditional: "This status may be considered, subject to valid authorization and the program’s specific rules.", statusVerification: "The official page does not resolve this status; contact the program.", provinceHistoryUnknown: "Length of residence in the state, province or territory still needs confirmation.", provinceHistoryTooShort: "The residence period is shorter than this program’s minimum.", torontoHistoryUnknown: "Length of residence in the City of Toronto still needs confirmation.", torontoHistoryTooShort: "This program requires at least one year in the City of Toronto.", groupUnknown: "The collective’s composition still needs confirmation.", groupNotEnough: "The collective does not meet the qualifying-member threshold.", groupSizeUnknown: "The number of core members still needs confirmation.", organizationUnknown: "Canadian incorporation or registration still needs confirmation.", organizationNotEligible: "A Canadian-incorporated or registered organization is required.", usOrganizationUnknown: "Eligible U.S. entity status still needs confirmation.", usOrganizationNotEligible: "An eligible U.S. entity is required.", fiscalSponsorUnknown: "Fiscal sponsor availability still needs confirmation.", fiscalSponsorMissing: "This program requires an eligible fiscal sponsor.", organizationProgramCheck: "Program-specific organization conditions must be checked in the guide.", sinUnknown: "SIN status still needs confirmation.", sinMissing: "A valid SIN is required for this program.", usPaymentUnknown: "Houston’s non-citizen payment conditions still need confirmation.", usPaymentMissing: "Houston’s non-citizen route requires an active SSN, a domestic U.S. checking account and the ability to accept funds directly.", arrivalUnknown: "Arrival date in Canada still needs confirmation.", arrivalTooEarly: "The arrival date does not fit this newcomer cohort.", ageUnknown: "Age still needs confirmation.", ageOutOfRange: "The selected age range does not fit the program.", professionalPracticeCheck: "Professional standing, peer recognition and income evidence still need to be checked."
    },
    states: { possible: "Published criteria appear met", conditional: "Possible with conditions", verify: "Needs confirmation", ineligible: "Not eligible from these answers" },
    purposes: { mobility_export: "Mobility / export", home_base_creation: "Local creation", career_support: "Career / mentorship" },
    kinds: { grant: "Grant", paid_program: "Paid program" },
    closed: "Cohort closed",
    coverage: { travel: "travel", stay: "stay", visa: "visa", transport: "equipment", promotion: "promotion", market: "market access", touring: "touring", fees: "fees", production: "production", research: "research", creation: "creation", recording: "recording", mentorship: "mentorship", training: "training" },
    sourceNote: "Pre-screening only. Before making a decision, review the official page, its verification date and the required supporting documents.",
    verified: "Official information checked",
    languageLabel: "Display language",
    matcherLabel: "Opportunity and funding search",
    eligibleCostsLabel: "Eligible cost types",
    aboutSummary: "About MESURE and its trust rules",
    whyKicker: "Why MESURE",
    whyTitle: "A list tells you what exists. A measure tells you what is missing.",
    whyBody: "Official websites remain authoritative. MESURE connects a real opportunity with programs based on residence, status, local history and timing.",
    rulesKicker: "Trust rules",
    rulesTitle: "No invented “perfect match.”",
    rules: ["Residence and immigration status are separate questions.", "If municipal guidelines do not address a condition, the result becomes “needs confirmation”; eligibility is never assumed.", "Every eligibility-sensitive rule links to an official source and verification date."],
    seriesTitle: "Monosashi series",
    seriesLede: "Compare by conditions and sources, not by reputation.",
    seriesNote: "Japanese-language sites, for Japan.",
    footer: "MESURE — Canada + U.S. · beta",
    footerNote: "Limited sample. No result guarantees eligibility or funding.",
    status: { open: "Open", rolling: "Rolling", upcoming: "Upcoming", closed: "Closed" },
  },
  ja: {
    edition: "カナダ＋米国版 · ベータ",
    ledgerEdition: "カナダ＋米国版 · 監視台帳",
    radarLink: "監視台帳を見る",
    backToSearch: "公募検索へ戻る",
    aboutNav: "MESUREについて",
    sourceNotice: {
      label: "掲載情報について",
      text: "掲載情報は、主催者等の一次情報をもとに収集・整理しています。更新のタイミングにより、最新の情報と異なる場合があります。詳細・最新情報は、必ず各公式サイトでご確認ください。",
    },
    siteNotice: {
      label: "BETA",
      text: "掲載情報は主催者の一次情報をもとに収集した参考情報です。",
    },
    betaNotice: {
      label: "BETA",
      before: "このウェブサイトは現在ベータ版です。ご要望・ご意見、掲載情報の訂正などがありましたら、",
      link: "フォーム",
      after: "よりご連絡いただけると幸いです。",
    },
    eyebrow: "カナダと米国から、世界のフェスティバル・出演公募・滞在制作へ",
    headline: "次に作品を持っていける場所を、見つける。",
    intro: "サーカス、大道芸、フリンジ、舞台、映画、ショーケース、滞在制作の公募を、公式情報をもとに横断して探せます。助成制度は、応募先との対応を確認できた場合に限って、次の手段として表示します。",
    stamp: `${festivalRadar.length}件のカナダ・米国・国際公募／監視ルート · ${opportunities.length}件の助成照合済み公募 · ${fundingPrograms.length}件の支援制度 · 最終更新：2026年12月25日`,
    baseKicker: "物差しのゼロ地点",
    baseHeading: "現在どこに住んでいますか？",
    baseNote: "国・州・準州で表示制度が変わります。国籍・在留資格は次の質問で別に確認します。",
    mobileUi: {
      currentBase: "現在の拠点",
      currentProfile: "現在の条件",
      change: "変更",
      collapse: "小さくする",
      detail: "選んだ公募の詳細",
      closeDetail: "閉じる",
    },
    countryLabel: "居住国",
    countries: { canada: "カナダ", united_states: "アメリカ合衆国" },
    usPriorityRegions: "重点州・都市圏",
    usOtherRegions: "その他の米国地域",
    usBetaNote: "第2段階としてカリフォルニア、イリノイ、テキサスを追加しました。市限定やシカゴ都市圏を除く制度があるため、最も近い地域を選んでください。",
    regions: { quebec: "ケベック州", ontario: "オンタリオ州", british_columbia: "ブリティッシュ・コロンビア州", alberta: "アルバータ州", saskatchewan: "サスカチュワン州", manitoba: "マニトバ州", new_brunswick: "ニューブランズウィック州", nova_scotia: "ノバスコシア州", prince_edward_island: "プリンスエドワードアイランド州", newfoundland_labrador: "ニューファンドランド・ラブラドール州", yukon: "ユーコン準州", northwest_territories: "ノースウエスト準州", nunavut: "ヌナブト準州" },
    otherRegions: "その他の州・準州",
    residences: { montreal: "モントリオール島内", quebec_city: "ケベック・シティ", quebec: "ケベック州内（その他）", gatineau: "ガティノー", toronto: "トロント市", gta: "GTA（トロント市外）", ottawa: "オタワ市", british_columbia: "ブリティッシュ・コロンビア州", alberta: "アルバータ州", saskatchewan: "サスカチュワン州", manitoba: "マニトバ州", new_brunswick: "ニューブランズウィック州", nova_scotia: "ノバスコシア州", prince_edward_island: "プリンスエドワードアイランド州", newfoundland_labrador: "ニューファンドランド・ラブラドール州", yukon: "ユーコン準州", northwest_territories: "ノースウエスト準州", nunavut: "ヌナブト準州", new_york: "ニューヨーク州", vermont: "バーモント州", maine: "メイン州", new_hampshire: "ニューハンプシャー州", massachusetts: "マサチューセッツ州", california: "カリフォルニア州", chicago_metro: "シカゴ都市圏", illinois_non_chicago: "シカゴ都市圏外のイリノイ州", austin_msa: "オースティン都市圏", houston_city: "ヒューストン市", texas_other: "オースティン／ヒューストン以外のテキサス州", us_new_england_other: "ニューイングランドのその他の州", us_mid_atlantic_other: "中部大西洋岸のその他の州・地域", us_midwest: "Arts Midwest地域", us_mid_america: "Mid-America地域", us_south: "米国南部", us_west: "米国西部" },
    profileHeading: "申請者の状況",
    profile: "申請主体",
    discipline: "活動分野",
    profiles: { artist: "個人アーティスト", collective: "法人格のないコレクティブ", organization: "団体・カンパニー" },
    disciplines: { all: "すべて", circus: "サーカス・ジャグリング", theatre: "演劇", dance: "ダンス", music: "音楽", media: "メディア芸術・芸術教育" },
    legalStatusArtist: "国籍・在留資格",
    legalStatusCollective: "申請代表者の在留資格",
    legalStatuses: { unsure: "不明・要確認", citizen: "カナダ市民", permanent: "永住者", protected: "Protected Person（保護対象者）", permanent_pending: "永住権を申請中", temporary_work: "有効な就労許可がある一時滞在", temporary_no_work: "就労許可がない一時滞在" },
    legalStatusesUs: { unsure: "不明・要確認", citizen: "米国市民", permanent: "米国永住者（Green Card）", protected: "難民・亡命認定などの保護資格", permanent_pending: "永住権を申請中", temporary_work: "就労許可がある一時滞在", temporary_no_work: "就労許可がない一時滞在" },
    provinceHistory: { quebec: "本人／対象メンバーのケベック州居住期間", ontario: "本人／対象メンバーのオンタリオ州居住期間", british_columbia: "本人／対象メンバーのブリティッシュ・コロンビア州居住期間", alberta: "本人／対象メンバーのアルバータ州居住期間", saskatchewan: "本人／対象メンバーのサスカチュワン州居住期間", manitoba: "本人／対象メンバーのマニトバ州居住期間", new_brunswick: "本人／対象メンバーのニューブランズウィック州居住期間", nova_scotia: "本人／対象メンバーのノバスコシア州居住期間", prince_edward_island: "本人／対象メンバーのPEI居住期間", newfoundland_labrador: "本人／対象メンバーのニューファンドランド・ラブラドール州居住期間", yukon: "本人／対象メンバーのユーコン準州居住期間", northwest_territories: "本人／対象メンバーのノースウエスト準州居住期間", nunavut: "本人／対象メンバーのヌナブト準州居住期間", new_york: "ニューヨーク州の居住期間", vermont: "バーモント州の居住期間", maine: "メイン州の居住期間", new_hampshire: "ニューハンプシャー州の居住期間", massachusetts: "マサチューセッツ州の居住期間", california: "カリフォルニア州の居住期間", chicago_metro: "イリノイ州の居住期間", illinois_non_chicago: "イリノイ州の居住期間", austin_msa: "テキサス州の居住期間", houston_city: "テキサス州の居住期間", texas_other: "テキサス州の居住期間", us_new_england_other: "現在の州での居住期間", us_mid_atlantic_other: "現在の州・地域での居住期間", us_midwest: "現在の州での居住期間", us_mid_america: "現在の州での居住期間", us_south: "現在の州・地域での居住期間", us_west: "現在の州・地域での居住期間" },
    provinceHistories: { unsure: "不明・要確認", twelve_plus: "12か月以上", six_to_eleven: "6か月以上12か月未満", under_six: "6か月未満" },
    torontoHistory: "トロント市内での居住が1年以上",
    torontoHistories: { unsure: "不明・要確認", meets: "はい", does_not: "いいえ" },
    sinStatus: "有効なSIN（社会保険番号）を持っていますか？",
    usPaymentStatus: "ヒューストンの非米国市民ルートで必要な3条件（有効なSSN、米国内の当座預金口座、助成金を直接受領できること）をすべて満たせますか？",
    yesNoUnsure: { unsure: "不明・要確認", yes: "はい", no: "いいえ" },
    canadaArrival: "カナダへの到着時期",
    canadaArrivals: { unsure: "不明・要確認", after_2020: "2020年1月1日より後", in_2019: "2019年1月1日〜2020年1月1日", before_2019: "2019年1月1日より前" },
    ageBand: "年齢区分",
    ageBands: { unsure: "不明・要確認", under_18: "18歳未満", eighteen_thirty: "18〜30歳", over_thirty: "31歳以上" },
    collectiveSize: "コレクティブの主要メンバー数",
    collectiveSizes: { unsure: "不明・要確認", two: "2人", three_plus: "3人以上" },
    collectiveComposition: "制度の在留資格・居住条件を満たす主要メンバーの割合",
    collectiveCompositions: { unsure: "不明・要確認", all: "全員", three_quarters: "4分の3以上", two_thirds: "3分の2以上", majority_qualified: "半数を超える", half_qualified: "ちょうど半数", under_half: "半数未満" },
    collectiveCompositionNote: "Canada Councilでは、2人組の場合は2人とも対象資格を満たす必要があります。",
    organizationRegistration: "団体の法的登録状況",
    organizationRegistrations: { unsure: "不明・要確認", yes: "カナダで法人化・登録済み", no: "カナダで法人化・登録されていない" },
    organizationRegistrationsUs: { unsure: "不明・要確認", yes: "米国の対象非営利団体・政府・部族組織", no: "対象となる米国組織がない" },
    fiscalSponsor: "対象となる米国Fiscal Sponsorがありますか？",
    fiscalSponsorNote: "必須の制度と利用不可の制度があります。MESUREでは制度ごとに分けて判定します。",
    privacyNotice: {
      label: "プライバシー",
      text: "このページで選んだ回答は、閲覧中のブラウザ内だけで使われます。MESUREは保存・送信しません。Googleのフィードバックフォームは別サービスです。",
    },
    profileNote: "判定は意図的に慎重です。不明な回答は「利用可能」とせず、必ず「要確認」にします。",
    callsHeading: "該当する公募",
    callsCount: "件",
    candidateFilters: {
      heading: "公募を絞り込む",
      statusLabel: "募集状況",
      regionLabel: "地域",
      participationLabel: "応募形式",
      supportLabel: "支援度",
      sortLabel: "並べ替え",
      status: { all: "すべての状況", active: "現在募集中", upcoming: "開始予定" },
      regions: { all: "すべての地域", canada: "カナダ", north_america: "カナダ以外の北米", latin_america: "中南米", europe: "ヨーロッパ", asia: "アジア", oceania: "オセアニア", africa: "アフリカ", middle_east: "中東", global: "世界・巡回型" },
      participation: { all: "すべての応募形式", international: "国際応募可", open_access: "オープンアクセス", selection: "選考型", conditions: "地域・言語条件あり" },
      support: { all: "すべての支援度", supported: "支援が厚い", conditional: "条件確認後に判断", self_funded: "自己資金が中心", verify: "主催者への確認が先", not_direct: "直接応募対象外" },
      sort: { deadline: "募集状況・締切順", support: "支援が厚い順", title: "名称順" },
      reset: "絞り込みを解除",
    },
    selectPrompt: { heading: "公募を選ぶと、現実性チェックを表示します", body: "応募可能性、自己負担、主催者支援、直接関連する助成候補をここで確認できます。" },
    candidateCard: { caution: "最大の注意点", pending: "費用・受入条件はまだ詳細確認できていません。" },
    deadlineTimeZone: { label: "タイムゾーン", unknown: "締切時刻は要確認", noDate: "締切日未公表" },
    glossary: {
      heading: "MESUREで使う用語",
      intro: "応募資格や公募の性質を左右しやすい3つの言葉です。",
      officialDefinition: "IRCCの公式定義",
      protected: { term: "Protected Person（保護対象者）", short: "難民申請の審査中とは異なる、正式に認定された在留資格です。", definition: "IRBまたはIRCCによる保護の肯定判断を経て認定される資格です。自分の資格は、認定を示す公式書類で確認してください。" },
      collective: { term: "法人格のないコレクティブ", short: "別法人を設立せず共同で活動するアーティスト集団です。", definition: "独立した法人を持たず、共同で制作・申請するアーティストの集まりです。制度ごとに定義が異なる場合があります。" },
      showcase: { term: "ショーケース", short: "劇場担当者やプログラマー向けの短い作品紹介です。", definition: "上演契約、ツアー、商談につなげるためのプロ向け発表です。通常の一般公演と同じとは限りません。" },
    },
    shortlist: {
      heading: "候補に保存",
      count: (count: number) => `${count} / ${savedCandidateLimit}`,
      empty: "ログインなしで最大3件を保存し、比較できます。",
      save: "保存する",
      saved: "保存済み",
      remove: "外す",
      limit: "保存できるのは3件までです。別の案件を保存するには1件外してください。",
      compare: "保存した候補を比較する",
      fields: { deadline: "締切", access: "応募可能性", applicantCost: "自己負担", organizerSupport: "主催者支援", funding: "助成候補", action: "詳細" },
      fundingPending: "直接対応する助成候補はまだありません",
      practicalReviewPending: "実務条件は要確認",
      open: "詳細を見る",
    },
    actionChecklist: {
      heading: "次にやること",
      intro: "進んだ項目をチェックできます。チェック状態はこのページ内だけで使います。",
      fit: "作品・チームが応募条件を満たすか確認する",
      organizer: "不足している受入条件を主催者へ書面で確認する",
      costs: "自己負担額と立替資金を見積もる",
      funding: "関連助成とその締切を確認する",
      apply: "自分用の締切を決めて応募準備を始める",
      official: "公式公募を開く",
    },
    showMoreCalls: (count: number, remaining: number) => `続きを${count}件見る（残り${remaining}件）`,
    showMoreFunding: (count: number, remaining: number) => `助成・支援制度をさらに${count}件見る（残り${remaining}件）`,
    radar: {
      kicker: "国際公募・ショーケース レーダー",
      heading: "終了した募集を「募集中」に見せず、フェスと市場の次の入口を追えるようにする。",
      intro: "サーカス、大道芸、フリンジ、映画、プロ向けショーケースを対象に、公式情報だけを記録した監視台帳です。各行は、募集中・開始予定・次回監視のどれかを示します。",
      count: "件の公式ルート",
      regions: "地域",
      all: "すべて",
      familyFilter: "分野・ネットワーク",
      formatFilter: "募集形式タグ",
      families: { circus: "サーカス", street: "大道芸・公共空間", fringe: "フリンジ", film: "映画", showcase: "ショーケース・市場" },
      searchTags: {
        regional_festival: "地域フェスティバル・出演者公募",
        event_performance: "イベント出演",
        choreographer_development: "振付家育成プログラム",
        residency: "AIR・滞在制作",
      },
      searchTagDescriptions: {
        regional_festival: "地域のフェスティバルや舞台への出演公募を探す",
        event_performance: "イベント出演の登録・選考ルートを探す",
        choreographer_development: "振付家や振付作品の育成プログラムを探す",
        residency: "アーティスト・イン・レジデンスや滞在制作を探す",
      },
      noTagResults: "現在の確認済みデータには、このタグに該当する公募がありません。今後の追加に備えて検索条件を用意しています。",
      participation: { international: "国際応募可", open_access: "オープンアクセス", selection: "選考型", regional_conditions: "地域条件を要確認", language_conditions: "言語条件を要確認", eligibility_check: "応募資格を要確認" },
      status: { open: "募集中", upcoming: "開始予定", watch: "次回を監視" },
      official: "公式情報を開く ↗",
      network: "補足の公式情報も開く ↗",
      nextCheck: "次回確認日",
      verified: "公式情報の確認日",
      note: "古い締切を「募集中」とは扱いません。応募準備の前に必ず公式情報を開いてください。",
      candidateSource: "監視台帳の現在の案件",
      candidateChosen: "監視台帳から選択した案件",
      fundingCheck: "助成金は個別確認",
      fundingCheckNote: "このルートは募集中または開始予定ですが、活動内容・費目の情報が助成金を自動照合できるほど構造化されていません。まず公式要項を確認し、その後に助成制度を個別に確認してください。",
      fundingReviewHeading: "助成金の照合結果",
      fundingReviewStatus: {
        suggested: "公式条件に基づく候補あり",
        reviewed_no_match: "確認済み：現時点で安全な直結なし",
        pending_terms: "要項不足のため保留",
      },
      fundingSuggested: "条件付きで検討できる助成制度",
      fundingSuggestedForProfile: "今回確認した候補には、選択中の申請者区分・居住地に合う制度がありません。",
      fundingReviewed: "助成金照合日",
      fundingLinked: "詳細公募で助成金を連動済み",
    },
    noResults: "このサンプル内に条件と一致する公募がありません。別の活動分野を選んでください。",
    fundingHeading: "資金計画",
    chosen: "選択中の公募",
    officialCall: "公募の公式情報を確認 ↗",
    decisionGuideHeading: "応募前の現実性チェック",
    decisionLabels: { access: "応募できる可能性", applicantCost: "本人が負担するもの", organizerSupport: "主催者の支援", quebec: "現在の拠点からの進めやすさ" },
    practicality: { supported: "条件を満たせば支援が厚い", conditional: "条件確認後に判断", self_funded: "自己資金の設計が先", verify: "まず主催者へ確認", not_direct: "現在の拠点からの直接応募対象外" },
    decisionGuideNote: "公開条件に基づくMESUREの整理です。採択可能性や芸術的評価を点数化するものではありません。",
    fundingFor: "この公募に直接関連する制度",
    noFunding: "この公募へ直接結びつけた制度はありません。誤った対応関係を作らず、居住地で使えるその他の制度を下に分けて表示します。",
    regionalHeading: "居住地から探せるその他の制度",
    regionalNote: "居住地・申請主体には合いますが、この公募との直接対応はまだ確認していません。資金計画へ入れる前に制度の目的を確認してください。",
    officialFunding: "制度の公式情報を確認 ↗",
    eligibilityHeading: "申請資格の確認",
    eligibilitySource: "申請資格の公式条件を確認 ↗",
    eligibilityReasons: {
      statusUnknown: "在留資格を確認してください。", statusNotAccepted: "選択した在留資格は、この制度で認められていません。", statusConditional: "有効な許可と受入枠を条件に検討対象となる可能性があります。", statusVerification: "公式ページだけではこの在留資格を判定できません。制度担当へ確認してください。", provinceHistoryUnknown: "州・準州・地域内の居住期間を確認してください。", provinceHistoryTooShort: "居住期間がこの制度の最低条件を満たしていません。", torontoHistoryUnknown: "トロント市内の居住期間を確認してください。", torontoHistoryTooShort: "この制度はトロント市内で1年以上の居住を必要とします。", groupUnknown: "コレクティブの構成を確認してください。", groupNotEnough: "対象条件を満たす主要メンバーの割合が基準に達していません。", groupSizeUnknown: "主要メンバー数を確認してください。", organizationUnknown: "カナダでの法人化・登録状況を確認してください。", organizationNotEligible: "カナダで法人化または登録された団体である必要があります。", usOrganizationUnknown: "米国で対象となる団体資格を確認してください。", usOrganizationNotEligible: "対象となる米国の団体資格が必要です。", fiscalSponsorUnknown: "Fiscal Sponsorの有無を確認してください。", fiscalSponsorMissing: "この制度には対象となるFiscal Sponsorが必要です。", organizationProgramCheck: "団体固有の条件を公式要項で追加確認してください。", sinUnknown: "SINの有無を確認してください。", sinMissing: "この制度には有効なSINが必要です。", usPaymentUnknown: "ヒューストンの非米国市民ルートに必要な受領条件を確認してください。", usPaymentMissing: "ヒューストンの非米国市民ルートには、有効なSSN、米国内の当座預金口座、助成金を直接受領できることが必要です。", arrivalUnknown: "カナダへの到着時期を確認してください。", arrivalTooEarly: "到着時期が、カナダに来て間もない人向けプログラムの対象期間外です。", ageUnknown: "年齢を確認してください。", ageOutOfRange: "選択した年齢区分は制度の対象外です。", professionalPracticeCheck: "プロとしての活動実績、同業者からの評価、収入証明を確認してください。"
    },
    states: { possible: "公表条件には適合", conditional: "条件を満たせば可能性あり", verify: "個別確認が必要", ineligible: "入力条件では対象外" },
    purposes: { mobility_export: "渡航・国外展開", home_base_creation: "居住地での創作", career_support: "キャリア・メンタリング" },
    kinds: { grant: "助成金", paid_program: "有給プログラム" },
    closed: "今回の募集は終了",
    coverage: { travel: "渡航費", stay: "滞在費", visa: "査証費", transport: "機材運搬費", promotion: "広報費", market: "市場開拓費", touring: "ツアー費", fees: "報酬", production: "制作費", research: "調査費", creation: "創作費", recording: "録音費", mentorship: "メンタリング", training: "研修" },
    sourceNote: "これは事前確認用です。申請を決める前に、公式ページ、情報の確認日、必要書類を必ず確認してください。",
    verified: "公式情報の確認日",
    languageLabel: "表示言語",
    matcherLabel: "公募と助成制度の照合",
    eligibleCostsLabel: "対象となる経費",
    aboutSummary: "MESUREについて・信頼性のルール",
    whyKicker: "MESUREの目的",
    whyTitle: "一覧は「何があるか」を示す。物差しは「何が足りないか」を示す。",
    whyBody: "最終的な根拠は各機関の公式サイトです。MESUREは居住地、在留資格、地域での居住歴、申請時期をもとに、実在する公募と制度を結びつけます。",
    rulesKicker: "信頼性のルール",
    rulesTitle: "根拠のない「最適な助成」は表示しません。",
    rules: ["居住地と在留資格を別々の質問として扱います。", "市の要項に記載がない条件は、勝手に利用可とせず「要確認」にします。", "判定に影響する情報には、公式情報へのリンクと確認日を付けます。"],
    seriesTitle: "ものさしシリーズ",
    seriesLede: "名前や印象ではなく、条件と根拠で比べる。",
    seriesNote: "日本国内向けの日本語サイトです。",
    footer: "MESURE — カナダ＋米国 · ベータ",
    footerNote: "限定的なサンプルデータです。表示結果は申請資格や採択を保証しません。",
    status: { open: "募集中", rolling: "随時受付", upcoming: "近日開始", closed: "募集終了" },
  },
} as const;

const placeNames: Record<Language, Record<string, string>> = {
  fr: {},
  en: {},
  ja: {
    France: "フランス", Paris: "パリ", Australia: "オーストラリア", Perth: "パース", China: "中国", Wuzhen: "烏鎮", "United States": "アメリカ合衆国", Seattle: "シアトル", "United Kingdom": "イギリス", Leeds: "リーズ", Canada: "カナダ", Montréal: "モントリオール", Ottawa: "オタワ", Québec: "ケベック・シティ", Rimouski: "リムースキ", Netherlands: "オランダ", Rotterdam: "ロッテルダム", Germany: "ドイツ", Berlin: "ベルリン", Portugal: "ポルトガル", "Santa Maria da Feira": "サンタ・マリア・ダ・フェイラ", "South Korea": "韓国", Seoul: "ソウル", Edinburgh: "エディンバラ", Adelaide: "アデレード", Toronto: "トロント", Amsterdam: "アムステルダム", Singapore: "シンガポール", Japan: "日本", Yokohama: "横浜", Boulder: "ボルダー", Switzerland: "スイス", Geneva: "ジュネーブ", Egypt: "エジプト", Cairo: "カイロ", Mexico: "メキシコ", Guadalajara: "グアダラハラ", Brooklyn: "ブルックリン", Aurillac: "オーリヤック", Spain: "スペイン", Seville: "セビリア", "Tàrrega": "タラガ", Auch: "オーシュ", Croatia: "クロアチア", "Poreč": "ポレッチ", "South Africa": "南アフリカ", "Cape Town": "ケープタウン", "Canada-wide": "カナダ各地", "Nordic region": "北欧", "Nordic circuit": "北欧巡回", Calgary: "カルガリー", Whitehorse: "ホワイトホース", Brighton: "ブライトン", Orlando: "オーランド", "Salaberry-de-Valleyfield": "サラベリー＝ド＝バレーフィールド",
  },
};

const profileOptions: Profile[] = ["artist", "collective", "organization"];
const countryOptions: Country[] = ["canada", "united_states"];
const canadaResidenceGroups: Record<ProvinceKey, Residence[]> = {
  quebec: ["montreal", "quebec_city", "quebec", "gatineau"],
  ontario: ["toronto", "gta", "ottawa"],
  british_columbia: ["british_columbia"],
  alberta: ["alberta"],
  saskatchewan: ["saskatchewan"],
  manitoba: ["manitoba"],
  new_brunswick: ["new_brunswick"],
  nova_scotia: ["nova_scotia"],
  prince_edward_island: ["prince_edward_island"],
  newfoundland_labrador: ["newfoundland_labrador"],
  yukon: ["yukon"],
  northwest_territories: ["northwest_territories"],
  nunavut: ["nunavut"],
};
const primaryCanadaResidenceRegions: ProvinceKey[] = ["quebec", "ontario"];
const otherCanadaResidenceRegions: ProvinceKey[] = (Object.keys(canadaResidenceGroups) as ProvinceKey[])
  .filter((region) => !primaryCanadaResidenceRegions.includes(region));
const usPriorityResidenceRegions: UsRegionKey[] = ["new_york", "vermont", "maine", "new_hampshire", "massachusetts", "california", "chicago_metro", "illinois_non_chicago", "austin_msa", "houston_city", "texas_other"];
const usOtherResidenceRegions: UsRegionKey[] = ["us_new_england_other", "us_mid_atlantic_other", "us_midwest", "us_mid_america", "us_south", "us_west"];
const regionByResidence: Record<Residence, RegionKey> = {
  montreal: "quebec",
  quebec_city: "quebec",
  quebec: "quebec",
  gatineau: "quebec",
  toronto: "ontario",
  gta: "ontario",
  ottawa: "ontario",
  british_columbia: "british_columbia",
  alberta: "alberta",
  saskatchewan: "saskatchewan",
  manitoba: "manitoba",
  new_brunswick: "new_brunswick",
  nova_scotia: "nova_scotia",
  prince_edward_island: "prince_edward_island",
  newfoundland_labrador: "newfoundland_labrador",
  yukon: "yukon",
  northwest_territories: "northwest_territories",
  nunavut: "nunavut",
  new_york: "new_york",
  vermont: "vermont",
  maine: "maine",
  new_hampshire: "new_hampshire",
  massachusetts: "massachusetts",
  california: "california",
  chicago_metro: "chicago_metro",
  illinois_non_chicago: "illinois_non_chicago",
  austin_msa: "austin_msa",
  houston_city: "houston_city",
  texas_other: "texas_other",
  us_new_england_other: "us_new_england_other",
  us_mid_atlantic_other: "us_mid_atlantic_other",
  us_midwest: "us_midwest",
  us_mid_america: "us_mid_america",
  us_south: "us_south",
  us_west: "us_west",
};
const disciplineOptions: Discipline[] = ["all", "circus", "theatre", "dance", "music", "media"];
const radarFamilyOptions: RadarFamily[] = ["all", "circus", "street", "fringe", "film", "showcase"];
const radarSearchTagOptions: RadarSearchTag[] = ["all", "regional_festival", "event_performance", "choreographer_development", "residency"];
const candidateStatusFilterOptions: CandidateStatusFilter[] = ["all", "active", "upcoming"];
const candidateRegionFilterOptions: CandidateRegionFilter[] = ["all", "canada", "north_america", "latin_america", "europe", "asia", "oceania", "africa", "middle_east", "global"];
const candidateParticipationFilterOptions: CandidateParticipationFilter[] = ["all", "international", "open_access", "selection", "conditions"];
const candidateSupportFilterOptions: CandidateSupportFilter[] = ["all", "supported", "conditional", "self_funded", "verify", "not_direct"];
const candidateSortOptions: CandidateSort[] = ["deadline", "support", "title"];
const radarFamilyDisciplines: Record<Exclude<RadarFamily, "all">, Exclude<Discipline, "all">[]> = {
  circus: ["circus"],
  street: ["circus", "theatre", "dance", "music"],
  fringe: ["circus", "theatre", "dance", "music"],
  film: ["media"],
  showcase: ["circus", "theatre", "dance", "music", "media"],
};
const legalStatusOptions: LegalStatus[] = ["unsure", "citizen", "permanent", "protected", "permanent_pending", "temporary_work", "temporary_no_work"];
const provinceHistoryOptions: ProvinceHistory[] = ["unsure", "twelve_plus", "six_to_eleven", "under_six"];
const torontoHistoryOptions: TorontoHistory[] = ["unsure", "meets", "does_not"];
const collectiveCompositionOptions: CollectiveComposition[] = ["unsure", "all", "three_quarters", "two_thirds", "majority_qualified", "half_qualified", "under_half"];
const collectiveSizeOptions: CollectiveSize[] = ["unsure", "two", "three_plus"];
const organizationRegistrationOptions: OrganizationRegistration[] = ["unsure", "yes", "no"];
const yesNoUnsureOptions: YesNoUnsure[] = ["unsure", "yes", "no"];
const canadaArrivalOptions: CanadaArrival[] = ["unsure", "after_2020", "in_2019", "before_2019"];
const ageBandOptions: AgeBand[] = ["unsure", "under_18", "eighteen_thirty", "over_thirty"];
const stateOrder: Record<MatchState, number> = { possible: 0, conditional: 1, verify: 2, ineligible: 3 };

function normalizedStatus(opportunity: Opportunity) {
  const now = new Date();
  const openDate = opportunity.openDate ? new Date(`${opportunity.openDate}T00:00:00`) : null;
  if (openDate && now < openDate) return "upcoming" as const;
  if (opportunity.deadlineDate) {
    const deadline = new Date(`${opportunity.deadlineDate}T23:59:59`);
    if (now > deadline) return "closed" as const;
  }
  return opportunity.status;
}

function isUrgentDeadline(deadlineDate: string | null) {
  if (!deadlineDate) return false;
  const remainingDays = (new Date(`${deadlineDate}T23:59:59`).getTime() - Date.now()) / 86_400_000;
  return remainingDays >= 0 && remainingDays <= 21;
}

function isUrgent(opportunity: Opportunity) {
  return isUrgentDeadline(opportunity.deadlineDate);
}

function normalizedRadarStatus(record: FestivalRadar) {
  if (record.status !== "watch" && record.deadlineDate) {
    const deadline = new Date(`${record.deadlineDate}T23:59:59`);
    if (Date.now() > deadline.getTime()) return "watch" as const;
  }
  if (record.status === "upcoming" && record.openDate) {
    const opening = new Date(`${record.openDate}T00:00:00`);
    if (Date.now() >= opening.getTime()) return "open" as const;
  }
  return record.status;
}

const radarStatusOrder: Record<RadarStatus, number> = { open: 0, upcoming: 1, watch: 2 };
const candidateStatusOrder: Record<CandidateStatus, number> = { open: 0, rolling: 0, upcoming: 1 };
const candidateSupportOrder: Record<OpportunityPracticality, number> = { supported: 0, conditional: 1, verify: 2, self_funded: 3, not_direct: 4 };
const regionByCountry = new Map(festivalRadar.map((record) => [record.country, record.region]));

function candidateTitle(candidate: CandidateRoute) {
  return candidate.source === "call" ? candidate.opportunity.title : candidate.radar.title;
}

function candidateDeadline(candidate: CandidateRoute) {
  return candidate.source === "call" ? candidate.opportunity.deadlineDate : candidate.radar.deadlineDate;
}

function candidateDecisionGuide(candidate: CandidateRoute) {
  return candidate.source === "call" ? candidate.opportunity.decisionGuide : candidate.radar.decisionGuide;
}

function candidateRegion(candidate: CandidateRoute): Exclude<CandidateRegionFilter, "all"> {
  const country = candidate.source === "call" ? candidate.opportunity.country : candidate.radar.country;
  if (country === "Canada") return "canada";
  const region = candidate.source === "radar" ? candidate.radar.region : regionByCountry.get(country);
  if (region === "North America") return "north_america";
  if (region === "Latin America") return "latin_america";
  if (region === "Europe") return "europe";
  if (region === "Asia") return "asia";
  if (region === "Oceania") return "oceania";
  if (region === "Africa") return "africa";
  if (region === "Middle East") return "middle_east";
  return "global";
}

function candidateParticipation(candidate: CandidateRoute): Exclude<CandidateParticipationFilter, "all"> {
  if (candidate.source === "call") return "selection";
  if (candidate.radar.participation === "international") return "international";
  if (candidate.radar.participation === "open_access") return "open_access";
  if (candidate.radar.participation === "selection") return "selection";
  return "conditions";
}

function compareCandidateDeadlines(left: CandidateRoute, right: CandidateRoute) {
  const statusDifference = candidateStatusOrder[left.status] - candidateStatusOrder[right.status];
  if (statusDifference) return statusDifference;
  const leftDeadline = candidateDeadline(left);
  const rightDeadline = candidateDeadline(right);
  if (!leftDeadline && !rightDeadline) return candidateTitle(left).localeCompare(candidateTitle(right));
  if (!leftDeadline) return 1;
  if (!rightDeadline) return -1;
  return leftDeadline.localeCompare(rightDeadline) || candidateTitle(left).localeCompare(candidateTitle(right));
}

function candidateFromId(candidateId: string): CandidateRoute | undefined {
  if (candidateId.startsWith("call:")) {
    const opportunity = opportunities.find((record) => `call:${record.id}` === candidateId);
    if (!opportunity) return undefined;
    return {
      candidateId,
      source: "call",
      status: normalizedStatus(opportunity) as CandidateStatus,
      opportunity,
    };
  }
  if (candidateId.startsWith("radar:")) {
    const radar = festivalRadar.find((record) => `radar:${record.id}` === candidateId);
    if (!radar || radar.linkedOpportunityId) return undefined;
    const status = normalizedRadarStatus(radar);
    if (status === "watch") return undefined;
    return { candidateId, source: "radar", status, radar };
  }
  return undefined;
}

function candidateDeadlineLabel(candidate: CandidateRoute, language: Language) {
  return candidate.source === "call" ? candidate.opportunity.deadlineLabel[language] : candidate.radar.deadlineLabel[language];
}

function candidateDeadlineSummary(candidate: CandidateRoute, language: Language) {
  const deadlineDate = candidateDeadline(candidate);
  if (!deadlineDate) return copy[language].deadlineTimeZone.noDate;
  const locale = language === "fr" ? "fr-CA" : language === "en" ? "en-CA" : "ja-JP";
  return new Intl.DateTimeFormat(locale, { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${deadlineDate}T00:00:00Z`));
}

function candidatePlace(candidate: CandidateRoute, language: Language) {
  const city = candidate.source === "call" ? candidate.opportunity.city : candidate.radar.city;
  const country = candidate.source === "call" ? candidate.opportunity.country : candidate.radar.country;
  return `${placeNames[language][city] ?? city} · ${placeNames[language][country] ?? country}`;
}

function candidateOfficialUrl(candidate: CandidateRoute) {
  return candidate.source === "call" ? candidate.opportunity.sourceUrl : candidate.radar.sourceUrl;
}

function candidateFundingIds(candidate: CandidateRoute) {
  if (candidate.source === "call") return candidate.opportunity.fundingMatches.map((match) => match.fundingId);
  if (candidate.radar.fundingReview?.status !== "suggested") return [];
  return candidate.radar.fundingReview.fundingMatches.map((match) => match.fundingId);
}

function candidateDeadlineTimeZone(candidate: CandidateRoute) {
  return candidate.source === "call" ? candidate.opportunity.deadlineTimeZone : candidate.radar.deadlineTimeZone;
}

function DeadlineTimeZoneNote({ timeZone, language }: { timeZone?: string; language: Language }) {
  const t = copy[language];
  return <span className={`deadline-timezone ${timeZone ? "known" : "unknown"}`}><b>{t.deadlineTimeZone.label}:</b>{timeZone ?? t.deadlineTimeZone.unknown}</span>;
}

function TerminologyGlossary({ language, country }: { language: Language; country: Country }) {
  const t = copy[language];
  return (
    <details className="term-glossary">
      <summary>{t.glossary.heading}</summary>
      <p>{t.glossary.intro}</p>
      <dl>
        {country === "canada" ? <div><dt>{t.glossary.protected.term}</dt><dd>{t.glossary.protected.definition} <a href={protectedPersonGlossaryUrl} target="_blank" rel="noreferrer">{t.glossary.officialDefinition} ↗</a></dd></div> : null}
        <div><dt>{t.glossary.collective.term}</dt><dd>{t.glossary.collective.definition}</dd></div>
        <div><dt>{t.glossary.showcase.term}</dt><dd>{t.glossary.showcase.definition}</dd></div>
      </dl>
    </details>
  );
}

function SeriesNav({ language }: { language: Language }) {
  const t = copy[language];
  return (
    <nav className="series" aria-label={t.seriesTitle}>
      <div className="series-in">
        <p className="series-head"><span className="series-title">{t.seriesTitle}</span><span className="series-lede">{t.seriesLede}</span></p>
        <ul className="series-list">
          <li><a className="series-card" href="https://koubo.art-monosashi.com/" target="_blank" rel="noreferrer"><span>身体芸術・公募ものさし</span><small>koubo.art-monosashi.com</small></a></li>
          <li><a className="series-card" href="https://joseikin.art-monosashi.com/" target="_blank" rel="noreferrer"><span>助成ものさし</span><small>joseikin.art-monosashi.com</small></a></li>
          <li><a className="series-card" href="https://venue.art-monosashi.com/" target="_blank" rel="noreferrer"><span>会場ものさし</span><small>venue.art-monosashi.com</small></a></li>
          <li><span className="series-card is-current" aria-current="page"><span>MESURE</span></span></li>
        </ul>
        <p className="series-abroad">{t.seriesNote}</p>
      </div>
    </nav>
  );
}

function radarMatchesDiscipline(record: FestivalRadar, discipline: Discipline) {
  return discipline === "all" || radarFamilyDisciplines[record.family].includes(discipline);
}

// Search tags are derived only from existing titles and families. They never infer eligibility.
const radarSearchTagMatchers: Record<RadarSearchTagKey, (record: FestivalRadar) => boolean> = {
  regional_festival: (record) =>
    ["circus", "street", "fringe"].includes(record.family)
    && /festival|fringe|fira|imaginarius|circada|aurillac/i.test(record.title),
  event_performance: (record) =>
    ["circus", "street", "fringe", "showcase"].includes(record.family)
    && !/residen|résiden/i.test(record.title)
    && /artist|performance|showcase|pitch|programme|program|compagn|vitrine|tour de piste|circulation|selection|registration|lottery|open call|appel|prix|market|biennale|rencontre/i.test(record.title),
  choreographer_development: (record) => /choreograph|chorégraphe|振付/i.test(record.title),
  residency: (record) => /residen|résiden|滞在制作/i.test(record.title),
};

function radarSearchTagsOf(record: FestivalRadar) {
  return (Object.keys(radarSearchTagMatchers) as RadarSearchTagKey[])
    .filter((tag) => radarSearchTagMatchers[tag](record));
}

export function OpportunityWorkbench() {
  const [language, setLanguage] = usePersistentLanguage();
  const [savedCandidateIds, setSavedCandidateIds] = useSavedCandidateIds();
  const [profile, setProfile] = useState<Profile>("artist");
  const [country, setCountry] = useState<Country>("canada");
  const [residence, setResidence] = useState<Residence>("montreal");
  const [discipline, setDiscipline] = useState<Discipline>("all");
  const [candidateStatusFilter, setCandidateStatusFilter] = useState<CandidateStatusFilter>("all");
  const [candidateRegionFilter, setCandidateRegionFilter] = useState<CandidateRegionFilter>("all");
  const [candidateParticipationFilter, setCandidateParticipationFilter] = useState<CandidateParticipationFilter>("all");
  const [candidateSupportFilter, setCandidateSupportFilter] = useState<CandidateSupportFilter>("all");
  const [candidateSort, setCandidateSort] = useState<CandidateSort>("deadline");
  const [legalStatus, setLegalStatus] = useState<LegalStatus>("unsure");
  const [provinceHistory, setProvinceHistory] = useState<ProvinceHistory>("unsure");
  const [torontoHistory, setTorontoHistory] = useState<TorontoHistory>("unsure");
  const [collectiveComposition, setCollectiveComposition] = useState<CollectiveComposition>("unsure");
  const [collectiveSize, setCollectiveSize] = useState<CollectiveSize>("unsure");
  const [organizationRegistration, setOrganizationRegistration] = useState<OrganizationRegistration>("unsure");
  const [fiscalSponsorStatus, setFiscalSponsorStatus] = useState<YesNoUnsure>("unsure");
  const [sinStatus, setSinStatus] = useState<YesNoUnsure>("unsure");
  const [usPaymentStatus, setUsPaymentStatus] = useState<YesNoUnsure>("unsure");
  const [canadaArrival, setCanadaArrival] = useState<CanadaArrival>("unsure");
  const [ageBand, setAgeBand] = useState<AgeBand>("unsure");
  const [selectedCandidateId, setSelectedCandidateId] = useState("");
  const [baseExpanded, setBaseExpanded] = useState(false);
  const [profileExpanded, setProfileExpanded] = useState(false);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [visibleCandidateCount, setVisibleCandidateCount] = useState(candidatePageSize);
  const fundingPanelRef = useRef<HTMLElement>(null);
  const mobileDetailCloseRef = useRef<HTMLButtonElement>(null);
  const aboutDisclosureRef = useRef<HTMLDetailsElement>(null);
  const [fundingPagination, setFundingPagination] = useState<{
    contextKey: string;
    counts: Partial<Record<FundingSection, number>>;
  } | null>(null);
  const t = copy[language];
  const regionKey = regionByResidence[residence];
  const showTorontoQuestions = profile === "artist" && (residence === "toronto" || residence === "gta");
  const showHoustonPaymentQuestion = profile !== "organization" && residence === "houston_city" && !["citizen", "permanent", "unsure"].includes(legalStatus);
  const showAgeQuestion = profile === "artist" && fundingPrograms.some((funding) =>
    funding.profiles.includes("artist") && supportsResidence(funding, residence) && funding.eligibility.ageRange
  );

  useEffect(() => {
    if (!mobileDetailOpen || typeof window === "undefined") return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = fundingPanelRef.current;
    document.body.classList.add("mobile-detail-open");
    panel?.scrollTo({ top: 0 });
    mobileDetailCloseRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileDetailOpen(false);
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((element) => !element.hasAttribute("hidden"));
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.classList.remove("mobile-detail-open");
      document.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus();
    };
  }, [mobileDetailOpen]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mobileQuery = window.matchMedia("(max-width: 760px)");
    const closeWhenDesktop = () => {
      if (!mobileQuery.matches) setMobileDetailOpen(false);
    };
    mobileQuery.addEventListener("change", closeWhenDesktop);
    return () => mobileQuery.removeEventListener("change", closeWhenDesktop);
  }, []);

  const filteredOpportunities = useMemo(
    () => opportunities
      .filter((opportunity) => opportunity.profiles.includes(profile))
      .filter((opportunity) => discipline === "all" || opportunity.disciplines.includes(discipline as Exclude<Discipline, "all">))
      .filter((opportunity) => normalizedStatus(opportunity) !== "closed")
      .sort((a, b) => {
        if (!a.deadlineDate) return 1;
        if (!b.deadlineDate) return -1;
        return a.deadlineDate.localeCompare(b.deadlineDate);
      }),
    [discipline, profile],
  );

  const activeRadarCandidates = useMemo(
    () => festivalRadar
      .map((radar) => ({ radar, status: normalizedRadarStatus(radar) }))
      .filter(({ status }) => status !== "watch")
      .filter(({ radar }) => !radar.linkedOpportunityId)
      .filter(({ radar }) => radarMatchesDiscipline(radar, discipline))
      .map(({ radar, status }) => ({
        candidateId: `radar:${radar.id}`,
        source: "radar" as const,
        status: status as Exclude<RadarStatus, "watch">,
        radar,
      })),
    [discipline],
  );

  const allCandidateRoutes = useMemo(
    () => ([
      ...filteredOpportunities.map((opportunity) => ({
        candidateId: `call:${opportunity.id}`,
        source: "call" as const,
        status: normalizedStatus(opportunity) as CandidateStatus,
        opportunity,
      })),
      ...activeRadarCandidates,
    ] as CandidateRoute[]),
    [activeRadarCandidates, filteredOpportunities],
  );

  const candidateRoutes = useMemo(() => {
    const filtered = allCandidateRoutes
      .filter((candidate) => candidateStatusFilter === "all" || (candidateStatusFilter === "active" ? candidate.status !== "upcoming" : candidate.status === "upcoming"))
      .filter((candidate) => candidateRegionFilter === "all" || candidateRegion(candidate) === candidateRegionFilter)
      .filter((candidate) => candidateParticipationFilter === "all" || candidateParticipation(candidate) === candidateParticipationFilter)
      .filter((candidate) => candidateSupportFilter === "all" || candidateDecisionGuide(candidate)?.quebecAssessment.state === candidateSupportFilter);

    return [...filtered].sort((left, right) => {
      if (candidateSort === "title") return candidateTitle(left).localeCompare(candidateTitle(right));
      if (candidateSort === "support") {
        const leftSupport = candidateDecisionGuide(left)?.quebecAssessment.state;
        const rightSupport = candidateDecisionGuide(right)?.quebecAssessment.state;
        const supportDifference = (leftSupport ? candidateSupportOrder[leftSupport] : 5) - (rightSupport ? candidateSupportOrder[rightSupport] : 5);
        if (supportDifference) return supportDifference;
      }
      return compareCandidateDeadlines(left, right);
    });
  }, [allCandidateRoutes, candidateParticipationFilter, candidateRegionFilter, candidateSort, candidateStatusFilter, candidateSupportFilter]);

  const selectedCandidate = candidateRoutes.find((candidate) => candidate.candidateId === selectedCandidateId) ?? candidateFromId(selectedCandidateId);
  const selectedOpportunity = selectedCandidate?.source === "call" ? selectedCandidate.opportunity : undefined;
  const savedCandidates = useMemo(
    () => savedCandidateIds.flatMap((candidateId) => {
      const candidate = candidateFromId(candidateId);
      return candidate ? [candidate] : [];
    }),
    [savedCandidateIds],
  );
  const visibleCandidateRoutes = candidateRoutes.slice(0, visibleCandidateCount);
  const remainingCandidateCount = Math.max(0, candidateRoutes.length - visibleCandidateRoutes.length);
  const nextCandidateBatchSize = Math.min(candidatePageSize, remainingCandidateCount);
  const candidateFiltersActive = candidateStatusFilter !== "all" || candidateRegionFilter !== "all" || candidateParticipationFilter !== "all" || candidateSupportFilter !== "all" || candidateSort !== "deadline";

  const resetCandidateFilters = () => {
    setCandidateStatusFilter("all");
    setCandidateRegionFilter("all");
    setCandidateParticipationFilter("all");
    setCandidateSupportFilter("all");
    setCandidateSort("deadline");
    setVisibleCandidateCount(candidatePageSize);
  };

  const toggleSavedCandidate = (candidateId: string) => {
    if (savedCandidateIds.includes(candidateId)) {
      setSavedCandidateIds(savedCandidateIds.filter((savedId) => savedId !== candidateId));
      return;
    }
    if (savedCandidateIds.length >= savedCandidateLimit) return;
    setSavedCandidateIds([...savedCandidateIds, candidateId]);
  };

  const selectCandidate = (candidateId: string) => {
    setSelectedCandidateId(candidateId);
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches) {
      setMobileDetailOpen(true);
    }
  };

  const answers = useMemo(() => ({
    profile, legalStatus, provinceHistory, torontoHistory, collectiveComposition, collectiveSize,
    organizationRegistration, fiscalSponsorStatus, sinStatus, usPaymentStatus, canadaArrival, ageBand,
  }), [ageBand, canadaArrival, collectiveComposition, collectiveSize, fiscalSponsorStatus, legalStatus, organizationRegistration, profile, provinceHistory, sinStatus, torontoHistory, usPaymentStatus]);

  const matches = useMemo(() => {
    if (!selectedOpportunity) return [];
    const now = new Date();
    return selectedOpportunity.fundingMatches.flatMap((match) => {
      const program = fundingPrograms.find((program) => program.id === match.fundingId);
      if (!program) return [];
      const funding = currentFunding(program, now) as Funding;
      const disciplineOk = funding.disciplines.includes("all") || selectedOpportunity.disciplines.some((item) => funding.disciplines.includes(item));
      if (!funding.profiles.includes(profile) || !supportsResidence(funding, residence) || !disciplineOk) return [];
      const assessment = evaluateFundingEligibility({ funding, baseState: match.state, ...answers }) as Assessment;
      return [{ funding, match, assessment }];
    });
  }, [answers, profile, residence, selectedOpportunity]);

  const radarMatches = useMemo(() => {
    if (selectedCandidate?.source !== "radar" || selectedCandidate.radar.fundingReview?.status !== "suggested") return [];
    const now = new Date();
    return selectedCandidate.radar.fundingReview.fundingMatches.flatMap((match) => {
      const program = fundingPrograms.find((program) => program.id === match.fundingId);
      if (!program) return [];
      const funding = currentFunding(program, now) as Funding;
      const disciplineOk = funding.disciplines.includes("all") || radarFamilyDisciplines[selectedCandidate.radar.family].some((item) => funding.disciplines.includes(item));
      if (!funding.profiles.includes(profile) || !supportsResidence(funding, residence) || !disciplineOk) return [];
      const assessment = evaluateFundingEligibility({ funding, baseState: match.state, ...answers }) as Assessment;
      return [{ funding, match, assessment }];
    });
  }, [answers, profile, residence, selectedCandidate]);

  const regionalPrograms = useMemo(() => {
    if (!selectedCandidate) return [];
    const now = new Date();
    const directIds = new Set(candidateFundingIds(selectedCandidate));
    return fundingPrograms
      .filter((funding) => !directIds.has(funding.id))
      .filter((funding) => funding.profiles.includes(profile))
      .filter((funding) => supportsResidence(funding, residence))
      .filter((funding) => discipline === "all" || funding.disciplines.includes("all") || funding.disciplines.includes(discipline))
      .map((program) => currentFunding(program, now) as Funding)
      .map((funding) => ({ funding, assessment: evaluateFundingEligibility({ funding, baseState: "possible", ...answers }) as Assessment }))
      .sort((a, b) => (
        Number(a.funding.availability === "closed") - Number(b.funding.availability === "closed")
        || stateOrder[a.assessment.state] - stateOrder[b.assessment.state]
        || a.funding.name.localeCompare(b.funding.name)
      ));
  }, [answers, discipline, profile, residence, selectedCandidate]);

  const fundingContextKey = [
    selectedCandidate?.candidateId ?? "none",
    profile,
    residence,
    discipline,
    legalStatus,
    provinceHistory,
    torontoHistory,
    collectiveComposition,
    collectiveSize,
    organizationRegistration,
    fiscalSponsorStatus,
    sinStatus,
    usPaymentStatus,
    canadaArrival,
    ageBand,
  ].join("|");
  const visibleFundingCount = (section: FundingSection) => (
    fundingPagination?.contextKey === fundingContextKey
      ? fundingPagination.counts[section] ?? fundingPageSize
      : fundingPageSize
  );
  const revealMoreFunding = (section: FundingSection, total: number) => {
    setFundingPagination((current) => {
      const counts = current?.contextKey === fundingContextKey ? current.counts : {};
      return {
        contextKey: fundingContextKey,
        counts: {
          ...counts,
          [section]: Math.min((counts[section] ?? fundingPageSize) + fundingPageSize, total),
        },
      };
    });
  };
  const visibleMatches = matches.slice(0, visibleFundingCount("direct"));
  const remainingMatchCount = Math.max(0, matches.length - visibleMatches.length);
  const nextMatchBatchSize = Math.min(fundingPageSize, remainingMatchCount);
  const visibleRadarMatches = radarMatches.slice(0, visibleFundingCount("radar"));
  const remainingRadarMatchCount = Math.max(0, radarMatches.length - visibleRadarMatches.length);
  const nextRadarMatchBatchSize = Math.min(fundingPageSize, remainingRadarMatchCount);
  const visibleRegionalPrograms = regionalPrograms.slice(0, visibleFundingCount("regional"));
  const remainingRegionalProgramCount = Math.max(0, regionalPrograms.length - visibleRegionalPrograms.length);
  const nextRegionalProgramBatchSize = Math.min(fundingPageSize, remainingRegionalProgramCount);

  const renderFundingCard = (funding: Funding, assessment: Assessment, note: string, compact = false) => (
    <article className={`funding-match ${assessment.state} ${compact ? "compact" : ""}`} key={funding.id}>
      <div className="funding-flags">
        <span className="match-state">{t.states[assessment.state]}</span>
        <span>{t.kinds[funding.kind]}</span>
        <span>{t.purposes[funding.purpose]}</span>
        {funding.availability === "closed" ? <span className="closed-flag">{t.closed}</span> : null}
      </div>
      <h5>{funding.name}</h5>
      <p className="funder-name">{funding.funder}</p>
      <p>{note}</p>
      <div className="eligibility-check">
        <span className="section-kicker">{t.eligibilityHeading}</span>
        <p>{funding.eligibility.note[language]}</p>
        {assessment.reasonKeys.length ? (
          <ul className="eligibility-reasons">
            {assessment.reasonKeys.map((reason) => <li key={reason}>{t.eligibilityReasons[reason]}</li>)}
          </ul>
        ) : null}
        <a className="eligibility-link" href={funding.eligibility.sourceUrl} target="_blank" rel="noreferrer">{t.eligibilitySource}</a>
        <span className="verified-date">{t.verified}: {funding.eligibility.verifiedAt}</span>
      </div>
      <div className="coverage" aria-label={t.eligibleCostsLabel}>
        {funding.coverage.map((item) => <span key={item}>{t.coverage[item]}</span>)}
      </div>
      <p className="amount-line">{funding.amount[language]}</p>
      <p>{funding.deadline[language]}</p>
      <p>{funding.cashflow[language]}</p>
      <a className="funding-link" href={funding.sourceUrl} target="_blank" rel="noreferrer">{t.officialFunding}</a>
      <span className="verified-date">{t.verified}: {funding.verifiedAt}</span>
    </article>
  );

  const regionalProgramsDisclosure = regionalPrograms.length ? (
    <details className="regional-programs">
      <summary>
        <span>{t.regionalHeading} — {t.residences[residence]}</span>
        <span className="matches-count">{regionalPrograms.length}</span>
      </summary>
      <div
        className="regional-list"
        id="regional-funding-list"
        data-visible-count={visibleRegionalPrograms.length}
        data-total-count={regionalPrograms.length}
      >
        {visibleRegionalPrograms.map(({ funding, assessment }) => renderFundingCard(funding, assessment, t.regionalNote, true))}
      </div>
      {remainingRegionalProgramCount ? (
        <button className="show-more-funding" type="button" aria-controls="regional-funding-list" onClick={() => revealMoreFunding("regional", regionalPrograms.length)}>
          {t.showMoreFunding(nextRegionalProgramBatchSize, remainingRegionalProgramCount)}
        </button>
      ) : null}
    </details>
  ) : null;

  const renderDecisionGuide = (guide: OpportunityDecisionGuide) => (
    <div className="decision-guide">
      <div className="decision-guide-heading"><strong>{t.decisionGuideHeading}</strong><span className={`practicality-tag ${guide.quebecAssessment.state}`}>{t.practicality[guide.quebecAssessment.state]}</span></div>
      <dl><div><dt>{t.decisionLabels.access}</dt><dd>{guide.access[language]}</dd></div><div><dt>{t.decisionLabels.applicantCost}</dt><dd>{guide.applicantCost[language]}</dd></div><div><dt>{t.decisionLabels.organizerSupport}</dt><dd>{guide.organizerSupport[language]}</dd></div><div className="quebec-reading"><dt>{t.decisionLabels.quebec}</dt><dd>{guide.quebecAssessment.note[language]}</dd></div></dl>
      <p className="decision-guide-note">{t.decisionGuideNote}</p>
    </div>
  );

  const renderCandidateEntry = (candidate: CandidateRoute) => {
    const saved = savedCandidateIds.includes(candidate.candidateId);
    const saveDisabled = !saved && savedCandidateIds.length >= savedCandidateLimit;
    const guide = candidateDecisionGuide(candidate);
    const statusLabel = candidate.source === "call" ? t.status[candidate.status] : t.radar.status[candidate.status];
    const urgent = candidate.source === "call" ? isUrgent(candidate.opportunity) : isUrgentDeadline(candidate.radar.deadlineDate);

    return (
      <article className="opportunity-entry" key={candidate.candidateId}>
        <button
          className={`opportunity-row ${candidate.source === "radar" ? "radar-candidate" : ""}`}
          type="button"
          data-candidate-id={candidate.candidateId}
          data-candidate-kind={candidate.source}
          data-radar-candidate-id={candidate.source === "radar" ? candidate.radar.id : undefined}
          aria-current={selectedCandidate?.candidateId === candidate.candidateId}
          onClick={() => selectCandidate(candidate.candidateId)}
        >
          <span className="row-topline"><span className={`status-tag ${candidate.status}`}>{statusLabel}</span><span className="deadline-stack"><span className={`deadline ${urgent ? "urgent" : ""}`}>{candidateDeadlineSummary(candidate, language)}</span>{candidateDeadline(candidate) ? <DeadlineTimeZoneNote timeZone={candidateDeadlineTimeZone(candidate)} language={language} /> : null}</span></span>
          <h4>{candidateTitle(candidate)}</h4>
          <p className="row-meta">{candidatePlace(candidate, language)}</p>
          <span className={`practicality-tag row-practicality ${guide?.quebecAssessment.state ?? "verify"}`}>{guide ? t.practicality[guide.quebecAssessment.state] : t.shortlist.practicalReviewPending}</span>
          <p className="candidate-caution"><span>{t.candidateCard.caution}</span>{guide?.quebecAssessment.note[language] ?? t.candidateCard.pending}</p>
        </button>
        <button
          className="candidate-save"
          type="button"
          aria-pressed={saved}
          aria-label={`${saved ? t.shortlist.remove : t.shortlist.save}: ${candidateTitle(candidate)}`}
          disabled={saveDisabled}
          title={saveDisabled ? t.shortlist.limit : undefined}
          onClick={() => toggleSavedCandidate(candidate.candidateId)}
        ><span aria-hidden="true">{saved ? "★" : "☆"}</span>{saved ? t.shortlist.saved : t.shortlist.save}</button>
      </article>
    );
  };

  const renderActionChecklist = (candidate: CandidateRoute) => {
    const actions = [
      t.actionChecklist.fit,
      t.actionChecklist.organizer,
      t.actionChecklist.costs,
      t.actionChecklist.funding,
      t.actionChecklist.apply,
    ];
    return (
      <aside className="action-checklist" key={candidate.candidateId} aria-labelledby={`action-heading-${candidate.candidateId}`}>
        <div><span className="section-kicker">ACTION</span><h5 id={`action-heading-${candidate.candidateId}`}>{t.actionChecklist.heading}</h5><p>{t.actionChecklist.intro}</p></div>
        <ol>{actions.map((action, index) => <li key={action}><label><input type="checkbox" /><span><b>{String(index + 1).padStart(2, "0")}</b>{action}</span></label></li>)}</ol>
        <a className="action-official-link" href={candidateOfficialUrl(candidate)} target="_blank" rel="noreferrer">{t.actionChecklist.official} ↗</a>
      </aside>
    );
  };

  return (
    <main className="site-shell">
      <header className="masthead">
        <div className="brandline"><h1 className="brand">MESURE</h1><span className="edition">{t.edition}</span><span className="site-version" aria-hidden="true">{SITE_VERSION}</span></div>
        <div className="header-actions">
          <a
            className="header-about-link"
            href="#about-mesure"
            aria-controls="about-mesure"
            onClick={() => {
              if (aboutDisclosureRef.current) aboutDisclosureRef.current.open = true;
            }}
          >
            {t.aboutNav}
          </a>
          <div className="language-switch" aria-label={t.languageLabel}>
            {(["fr", "en", "ja"] as Language[]).map((item) => <button key={item} type="button" aria-pressed={language === item} onClick={() => setLanguage(item)}>{item.toUpperCase()}</button>)}
          </div>
        </div>
      </header>

      <aside className="site-notice" aria-label={t.siteNotice.label}>
        <span className="site-notice__label">{t.siteNotice.label}</span>
        <span>
          {t.siteNotice.text} (
          <a
            href="#about-mesure"
            onClick={() => {
              if (aboutDisclosureRef.current) aboutDisclosureRef.current.open = true;
            }}
          >
            {t.aboutNav}
          </a>
          ). {t.betaNotice.before} <a href={feedbackFormUrl} target="_blank" rel="noreferrer">{t.betaNotice.link}</a>{t.betaNotice.after}
        </span>
      </aside>

      <section className="intro" aria-labelledby="intro-title">
        <div><p className="eyebrow">{t.eyebrow}</p><h2 id="intro-title">{t.headline}</h2></div>
        <div className="intro-copy"><p>{t.intro}</p><span className="data-stamp">{t.stamp}</span></div>
      </section>

      <section className="base-ruler" aria-labelledby="base-heading">
        <button className="base-mobile-summary" type="button" aria-expanded={baseExpanded} aria-controls="base-options" onClick={() => setBaseExpanded((expanded) => !expanded)}>
          <span><small>{t.mobileUi.currentBase}</small><strong>{t.countries[country]} · {t.residences[residence]}</strong></span>
          <b>{baseExpanded ? t.mobileUi.collapse : t.mobileUi.change}</b>
        </button>
        <div className="base-disclosure" id="base-options" hidden={!baseExpanded}>
          <div className="base-copy"><span className="section-kicker">{t.baseKicker}</span><h3 id="base-heading">{t.baseHeading}</h3><p>{t.baseNote}</p></div>
          <div className={`base-groups ${baseExpanded ? "is-open" : ""}`}>
          <fieldset className="base-group base-country"><legend>{t.countryLabel}</legend><div>{countryOptions.map((item) => <button type="button" key={item} aria-pressed={country === item} onClick={() => { setCountry(item); setResidence(item === "canada" ? "montreal" : "new_york"); setLegalStatus("unsure"); setOrganizationRegistration("unsure"); setFiscalSponsorStatus("unsure"); setUsPaymentStatus("unsure"); }}><span aria-hidden="true">{country === item ? "◆" : "◇"}</span>{t.countries[item]}</button>)}</div></fieldset>
          {country === "canada" ? <>
            {primaryCanadaResidenceRegions.map((region) => <fieldset className="base-group" key={region}><legend>{t.regions[region]}</legend><div>{canadaResidenceGroups[region].map((item) => <button type="button" key={item} aria-pressed={residence === item} onClick={() => { setResidence(item); setBaseExpanded(false); }}><span aria-hidden="true">{residence === item ? "◆" : "◇"}</span>{t.residences[item]}</button>)}</div></fieldset>)}
            <fieldset className="base-group base-group-other"><legend>{t.otherRegions}</legend><div>{otherCanadaResidenceRegions.flatMap((region) => canadaResidenceGroups[region]).map((item) => <button type="button" key={item} aria-pressed={residence === item} onClick={() => { setResidence(item); setBaseExpanded(false); }}><span aria-hidden="true">{residence === item ? "◆" : "◇"}</span>{t.residences[item]}</button>)}</div></fieldset>
          </> : <>
            <fieldset className="base-group base-group-other"><legend>{t.usPriorityRegions}</legend><div>{usPriorityResidenceRegions.map((item) => <button type="button" key={item} aria-pressed={residence === item} onClick={() => { setResidence(item); setBaseExpanded(false); }}><span aria-hidden="true">{residence === item ? "◆" : "◇"}</span>{t.residences[item]}</button>)}</div></fieldset>
            <fieldset className="base-group base-group-other"><legend>{t.usOtherRegions}</legend><div>{usOtherResidenceRegions.map((item) => <button type="button" key={item} aria-pressed={residence === item} onClick={() => { setResidence(item); setBaseExpanded(false); }}><span aria-hidden="true">{residence === item ? "◆" : "◇"}</span>{t.residences[item]}</button>)}</div></fieldset>
            <p className="us-beta-note">{t.usBetaNote}</p>
          </>}
          </div>
        </div>
      </section>

      <section className="workbench" aria-label={t.matcherLabel}>
        <aside className="panel panel-profile">
          <div className="panel-heading"><span className="section-kicker">01</span><h3>{t.profileHeading}</h3></div>
          <button className="profile-mobile-summary" type="button" aria-expanded={profileExpanded} aria-controls="profile-fields" onClick={() => setProfileExpanded((expanded) => !expanded)}>
            <span><small>{t.mobileUi.currentProfile}</small><strong>{t.profiles[profile]} · {t.disciplines[discipline]}</strong></span>
            <b>{profileExpanded ? t.mobileUi.collapse : t.mobileUi.change}</b>
          </button>
          <div className={`profile-fields ${profileExpanded ? "is-open" : ""}`} id="profile-fields">
          <details className="privacy-note">
            <summary>{t.privacyNotice.label}</summary>
            <p>{t.privacyNotice.text}</p>
          </details>

          <fieldset className="field-group"><legend>{t.profile}</legend><div className="choice-stack">
            {profileOptions.map((item) => <button className="choice-button" key={item} type="button" aria-pressed={profile === item} onClick={() => { setProfile(item); setVisibleCandidateCount(candidatePageSize); }}><span className="choice-mark" aria-hidden="true">{profile === item ? "×" : ""}</span><span className="choice-copy"><span>{t.profiles[item]}</span>{item === "collective" ? <small>{t.glossary.collective.short}</small> : null}</span></button>)}
          </div></fieldset>

          {profile !== "organization" ? <fieldset className="field-group"><legend>{profile === "collective" ? t.legalStatusCollective : t.legalStatusArtist}</legend><select className="field-select" value={legalStatus} onChange={(event) => setLegalStatus(event.target.value as LegalStatus)}>{legalStatusOptions.map((item) => <option key={item} value={item}>{(country === "canada" ? t.legalStatuses : t.legalStatusesUs)[item]}</option>)}</select>{country === "canada" && legalStatus === "protected" ? <p className="field-term-note"><strong>{t.glossary.protected.term}</strong>{t.glossary.protected.short} <a href={protectedPersonGlossaryUrl} target="_blank" rel="noreferrer">{t.glossary.officialDefinition} ↗</a></p> : null}</fieldset> : null}

          {profile !== "organization" ? <fieldset className="field-group"><legend>{t.provinceHistory[regionKey]}</legend><select className="field-select" value={provinceHistory} onChange={(event) => setProvinceHistory(event.target.value as ProvinceHistory)}>{provinceHistoryOptions.map((item) => <option key={item} value={item}>{t.provinceHistories[item]}</option>)}</select></fieldset> : null}

          {profile === "artist" && residence === "toronto" ? <fieldset className="field-group"><legend>{t.torontoHistory}</legend><select className="field-select" value={torontoHistory} onChange={(event) => setTorontoHistory(event.target.value as TorontoHistory)}>{torontoHistoryOptions.map((item) => <option key={item} value={item}>{t.torontoHistories[item]}</option>)}</select></fieldset> : null}

          {showTorontoQuestions ? <><fieldset className="field-group"><legend>{t.sinStatus}</legend><select className="field-select" value={sinStatus} onChange={(event) => setSinStatus(event.target.value as YesNoUnsure)}>{yesNoUnsureOptions.map((item) => <option key={item} value={item}>{t.yesNoUnsure[item]}</option>)}</select></fieldset><fieldset className="field-group"><legend>{t.canadaArrival}</legend><select className="field-select" value={canadaArrival} onChange={(event) => setCanadaArrival(event.target.value as CanadaArrival)}>{canadaArrivalOptions.map((item) => <option key={item} value={item}>{t.canadaArrivals[item]}</option>)}</select></fieldset></> : null}

          {showHoustonPaymentQuestion ? <fieldset className="field-group"><legend>{t.usPaymentStatus}</legend><select className="field-select" value={usPaymentStatus} onChange={(event) => setUsPaymentStatus(event.target.value as YesNoUnsure)}>{yesNoUnsureOptions.map((item) => <option key={item} value={item}>{t.yesNoUnsure[item]}</option>)}</select></fieldset> : null}

          {showAgeQuestion ? <fieldset className="field-group"><legend>{t.ageBand}</legend><select className="field-select" value={ageBand} onChange={(event) => setAgeBand(event.target.value as AgeBand)}>{ageBandOptions.map((item) => <option key={item} value={item}>{t.ageBands[item]}</option>)}</select></fieldset> : null}

          {profile === "collective" ? <><fieldset className="field-group"><legend>{t.collectiveSize}</legend><select className="field-select" value={collectiveSize} onChange={(event) => setCollectiveSize(event.target.value as CollectiveSize)}>{collectiveSizeOptions.map((item) => <option key={item} value={item}>{t.collectiveSizes[item]}</option>)}</select></fieldset><fieldset className="field-group"><legend>{t.collectiveComposition}</legend><select className="field-select" value={collectiveComposition} onChange={(event) => setCollectiveComposition(event.target.value as CollectiveComposition)}>{collectiveCompositionOptions.map((item) => <option key={item} value={item}>{t.collectiveCompositions[item]}</option>)}</select><p className="field-note">{t.collectiveCompositionNote}</p></fieldset></> : null}

          {country === "united_states" && profile !== "organization" ? <fieldset className="field-group"><legend>{t.fiscalSponsor}</legend><select className="field-select" value={fiscalSponsorStatus} onChange={(event) => setFiscalSponsorStatus(event.target.value as YesNoUnsure)}>{yesNoUnsureOptions.map((item) => <option key={item} value={item}>{t.yesNoUnsure[item]}</option>)}</select><p className="field-note">{t.fiscalSponsorNote}</p></fieldset> : null}

          {profile === "organization" ? <fieldset className="field-group"><legend>{t.organizationRegistration}</legend><select className="field-select" value={organizationRegistration} onChange={(event) => setOrganizationRegistration(event.target.value as OrganizationRegistration)}>{organizationRegistrationOptions.map((item) => <option key={item} value={item}>{(country === "canada" ? t.organizationRegistrations : t.organizationRegistrationsUs)[item]}</option>)}</select></fieldset> : null}

          <fieldset className="field-group"><legend>{t.discipline}</legend><div className="choice-stack">{disciplineOptions.map((item) => <button className="choice-button" key={item} type="button" aria-pressed={discipline === item} onClick={() => { setDiscipline(item); setVisibleCandidateCount(candidatePageSize); }}><span className="choice-mark" aria-hidden="true">{discipline === item ? "×" : ""}</span><span>{t.disciplines[item]}</span></button>)}</div></fieldset>
          <p className="profile-note">{t.profileNote}</p>
          <TerminologyGlossary language={language} country={country} />
          </div>
        </aside>

        <section className="panel panel-opportunities">
          <div className="panel-heading"><span className="section-kicker">02</span><h3>{t.callsHeading}</h3><span className="data-stamp">{candidateRoutes.length} {t.callsCount}{candidateFiltersActive ? ` / ${allCandidateRoutes.length}` : ""}</span></div>
          <div className="candidate-toolbar" aria-label={t.candidateFilters.heading}>
            <label><span>{t.candidateFilters.statusLabel}</span><select value={candidateStatusFilter} onChange={(event) => { setCandidateStatusFilter(event.target.value as CandidateStatusFilter); setVisibleCandidateCount(candidatePageSize); }}>{candidateStatusFilterOptions.map((item) => <option key={item} value={item}>{t.candidateFilters.status[item]}</option>)}</select></label>
            <label><span>{t.candidateFilters.regionLabel}</span><select value={candidateRegionFilter} onChange={(event) => { setCandidateRegionFilter(event.target.value as CandidateRegionFilter); setVisibleCandidateCount(candidatePageSize); }}>{candidateRegionFilterOptions.map((item) => <option key={item} value={item}>{t.candidateFilters.regions[item]}</option>)}</select></label>
            <label><span>{t.candidateFilters.participationLabel}</span><select value={candidateParticipationFilter} onChange={(event) => { setCandidateParticipationFilter(event.target.value as CandidateParticipationFilter); setVisibleCandidateCount(candidatePageSize); }}>{candidateParticipationFilterOptions.map((item) => <option key={item} value={item}>{t.candidateFilters.participation[item]}</option>)}</select></label>
            <label><span>{t.candidateFilters.supportLabel}</span><select value={candidateSupportFilter} onChange={(event) => { setCandidateSupportFilter(event.target.value as CandidateSupportFilter); setVisibleCandidateCount(candidatePageSize); }}>{candidateSupportFilterOptions.map((item) => <option key={item} value={item}>{t.candidateFilters.support[item]}</option>)}</select></label>
            <label><span>{t.candidateFilters.sortLabel}</span><select value={candidateSort} onChange={(event) => { setCandidateSort(event.target.value as CandidateSort); setVisibleCandidateCount(candidatePageSize); }}>{candidateSortOptions.map((item) => <option key={item} value={item}>{t.candidateFilters.sort[item]}</option>)}</select></label>
            {candidateFiltersActive ? <button type="button" onClick={resetCandidateFilters}>{t.candidateFilters.reset}</button> : null}
          </div>
          <section className="candidate-shortlist" aria-labelledby="candidate-shortlist-heading">
            <div className="shortlist-heading"><div><span className="section-kicker">SHORTLIST</span><h4 id="candidate-shortlist-heading">{t.shortlist.heading}</h4></div><strong>{t.shortlist.count(savedCandidates.length)}</strong></div>
            {savedCandidates.length ? <>
              <div className="saved-candidate-strip">
                {savedCandidates.map((candidate) => <article key={candidate.candidateId}><button type="button" onClick={() => selectCandidate(candidate.candidateId)}><span>{candidateTitle(candidate)}</span><small>{candidateDeadlineSummary(candidate, language)}</small></button><button type="button" aria-label={`${t.shortlist.remove}: ${candidateTitle(candidate)}`} onClick={() => toggleSavedCandidate(candidate.candidateId)}>×</button></article>)}
              </div>
              <details className="candidate-comparison">
                <summary>{t.shortlist.compare}</summary>
                <div className="comparison-scroll">
                  <table>
                    <thead><tr><th scope="col" aria-label={t.shortlist.compare}></th>{savedCandidates.map((candidate) => <th scope="col" key={candidate.candidateId}>{candidateTitle(candidate)}</th>)}</tr></thead>
                    <tbody>
                      <tr><th scope="row">{t.shortlist.fields.deadline}</th>{savedCandidates.map((candidate) => <td key={candidate.candidateId}>{candidateDeadlineLabel(candidate, language)}{candidateDeadline(candidate) ? <DeadlineTimeZoneNote timeZone={candidateDeadlineTimeZone(candidate)} language={language} /> : null}</td>)}</tr>
                      <tr><th scope="row">{t.shortlist.fields.access}</th>{savedCandidates.map((candidate) => <td key={candidate.candidateId}>{candidateDecisionGuide(candidate)?.access[language] ?? t.shortlist.practicalReviewPending}</td>)}</tr>
                      <tr><th scope="row">{t.shortlist.fields.applicantCost}</th>{savedCandidates.map((candidate) => <td key={candidate.candidateId}>{candidateDecisionGuide(candidate)?.applicantCost[language] ?? t.shortlist.practicalReviewPending}</td>)}</tr>
                      <tr><th scope="row">{t.shortlist.fields.organizerSupport}</th>{savedCandidates.map((candidate) => <td key={candidate.candidateId}>{candidateDecisionGuide(candidate)?.organizerSupport[language] ?? t.shortlist.practicalReviewPending}</td>)}</tr>
                      <tr><th scope="row">{t.shortlist.fields.funding}</th>{savedCandidates.map((candidate) => { const names = candidateFundingIds(candidate).flatMap((fundingId) => { const funding = fundingPrograms.find((program) => program.id === fundingId); return funding ? [funding.name] : []; }); return <td key={candidate.candidateId}>{names.length ? <ul>{names.map((name) => <li key={name}>{name}</li>)}</ul> : t.shortlist.fundingPending}</td>; })}</tr>
                      <tr><th scope="row">{t.shortlist.fields.action}</th>{savedCandidates.map((candidate) => <td key={candidate.candidateId}><button type="button" onClick={() => selectCandidate(candidate.candidateId)}>{t.shortlist.open}</button><a href={candidateOfficialUrl(candidate)} target="_blank" rel="noreferrer">{t.actionChecklist.official} ↗</a></td>)}</tr>
                    </tbody>
                  </table>
                </div>
              </details>
            </> : <p className="shortlist-empty">{t.shortlist.empty}</p>}
            {savedCandidateIds.length >= savedCandidateLimit ? <p className="shortlist-limit">{t.shortlist.limit}</p> : null}
          </section>
          <div className="opportunity-list" id="candidate-opportunity-list">
            {candidateRoutes.length ? visibleCandidateRoutes.map(renderCandidateEntry) : <p className="no-results">{t.noResults}</p>}
            {remainingCandidateCount ? <button className="show-more-opportunities" type="button" aria-controls="candidate-opportunity-list" onClick={() => setVisibleCandidateCount((count) => count + candidatePageSize)}>{t.showMoreCalls(nextCandidateBatchSize, remainingCandidateCount)}</button> : null}
          </div>
        </section>

        <section className={`panel panel-funding ${mobileDetailOpen ? "is-mobile-open" : ""}`} id="funding-panel" ref={fundingPanelRef} tabIndex={-1} role={mobileDetailOpen ? "dialog" : undefined} aria-modal={mobileDetailOpen || undefined} aria-labelledby={mobileDetailOpen ? "mobile-detail-title" : "funding-panel-heading"}>
          <div className="mobile-detail-bar">
            <span><small>{t.mobileUi.detail}</small><strong id="mobile-detail-title">{selectedCandidate ? candidateTitle(selectedCandidate) : t.fundingHeading}</strong></span>
            <button ref={mobileDetailCloseRef} type="button" onClick={() => setMobileDetailOpen(false)} aria-label={t.mobileUi.closeDetail}><span aria-hidden="true">×</span>{t.mobileUi.closeDetail}</button>
          </div>
          <div className="panel-heading"><span className="section-kicker">03</span><h3 id="funding-panel-heading">{t.fundingHeading}</h3></div>
          {selectedCandidate ? selectedCandidate.source === "radar" ? <>
            <article className="selected-opportunity radar-selected-opportunity"><span className="section-kicker">{t.radar.candidateChosen}</span><h4>{selectedCandidate.radar.title}</h4><p>{placeNames[language][selectedCandidate.radar.city] ?? selectedCandidate.radar.city} · {placeNames[language][selectedCandidate.radar.country] ?? selectedCandidate.radar.country} · {t.radar.families[selectedCandidate.radar.family]}</p><div className="selected-radar-flags"><span className={`status-tag ${selectedCandidate.status}`}>{t.radar.status[selectedCandidate.status]}</span><span>{t.radar.participation[selectedCandidate.radar.participation]}</span></div><div className="selected-deadline"><p>{selectedCandidate.radar.deadlineLabel[language]}</p>{selectedCandidate.radar.deadlineDate ? <DeadlineTimeZoneNote timeZone={selectedCandidate.radar.deadlineTimeZone} language={language} /> : null}</div>{selectedCandidate.radar.decisionGuide ? renderDecisionGuide(selectedCandidate.radar.decisionGuide) : null}<div className="radar-source-links"><a className="source-link" href={selectedCandidate.radar.sourceUrl} target="_blank" rel="noreferrer">{t.radar.official}</a>{selectedCandidate.radar.networkSourceUrl ? <a className="source-link secondary-source-link" href={selectedCandidate.radar.networkSourceUrl} target="_blank" rel="noreferrer">{t.radar.network}</a> : null}</div><span className="verified-date">{t.radar.verified}: {selectedCandidate.radar.verifiedAt}</span></article>
            {renderActionChecklist(selectedCandidate)}
            {selectedCandidate.radar.fundingReview ? <>
              <aside className={`radar-funding-notice ${selectedCandidate.radar.fundingReview.status}`}><span className="section-kicker">{t.radar.fundingReviewHeading}</span><strong>{t.radar.fundingReviewStatus[selectedCandidate.radar.fundingReview.status]}</strong><p>{selectedCandidate.radar.fundingReview.note[language]}</p><span className="verified-date">{t.radar.fundingReviewed}: {selectedCandidate.radar.fundingReview.verifiedAt}</span></aside>
              {selectedCandidate.radar.fundingReview.status === "suggested" ? <><div className="matches-title radar-matches-title"><strong>{t.radar.fundingSuggested}</strong><span className="matches-count">{radarMatches.length}</span></div>{radarMatches.length ? <><div className="funding-list" id="radar-funding-list" data-visible-count={visibleRadarMatches.length} data-total-count={radarMatches.length}>{visibleRadarMatches.map(({ funding, match, assessment }) => renderFundingCard(funding, assessment, match.note[language]))}</div>{remainingRadarMatchCount ? <button className="show-more-funding" type="button" aria-controls="radar-funding-list" onClick={() => revealMoreFunding("radar", radarMatches.length)}>{t.showMoreFunding(nextRadarMatchBatchSize, remainingRadarMatchCount)}</button> : null}</> : <p className="no-results">{t.radar.fundingSuggestedForProfile}</p>}</> : null}
            </> : <aside className="radar-funding-notice"><strong>{t.radar.fundingCheck}</strong><p>{t.radar.fundingCheckNote}</p></aside>}
            {regionalProgramsDisclosure}
          </> : selectedOpportunity ? <>
            <article className="selected-opportunity"><span className="section-kicker">{t.chosen}</span><h4>{selectedOpportunity.title}</h4><div className="selected-deadline"><p>{selectedOpportunity.deadlineLabel[language]}</p>{selectedOpportunity.deadlineDate ? <DeadlineTimeZoneNote timeZone={selectedOpportunity.deadlineTimeZone} language={language} /> : null}</div><p>{selectedOpportunity.summary[language]}</p>{renderDecisionGuide(selectedOpportunity.decisionGuide)}<ul className="requirement-list">{selectedOpportunity.requirements[language].map((requirement) => <li key={requirement}>{requirement}</li>)}</ul><a className="source-link" href={selectedOpportunity.sourceUrl} target="_blank" rel="noreferrer">{t.officialCall}</a><span className="verified-date">{t.verified}: {selectedOpportunity.verifiedAt}</span></article>
            {renderActionChecklist(selectedCandidate)}
            <div className="matches-title"><strong>{t.fundingFor}</strong><span className="matches-count">{matches.length}</span></div>
            {matches.length ? <><div className="funding-list" id="direct-funding-list" data-visible-count={visibleMatches.length} data-total-count={matches.length}>{visibleMatches.map(({ funding, match, assessment }) => renderFundingCard(funding, assessment, match.note[language]))}</div>{remainingMatchCount ? <button className="show-more-funding" type="button" aria-controls="direct-funding-list" onClick={() => revealMoreFunding("direct", matches.length)}>{t.showMoreFunding(nextMatchBatchSize, remainingMatchCount)}</button> : null}</> : <p className="no-results">{t.noFunding}</p>}

            {regionalProgramsDisclosure}
            <p className="honesty-note">{t.sourceNote}</p>
          </> : <p className="no-results">{t.noResults}</p> : candidateRoutes.length ? <article className="selection-prompt"><strong>{t.selectPrompt.heading}</strong><p>{t.selectPrompt.body}</p></article> : <p className="no-results">{t.noResults}</p>}
        </section>
      </section>

      <details className="about-disclosure" id="about-mesure" ref={aboutDisclosureRef}>
        <summary><span className="section-kicker">ABOUT</span><strong>{t.aboutSummary}</strong></summary>
        <div className="below-fold"><section><span className="section-kicker">{t.whyKicker}</span><h3>{t.whyTitle}</h3><p>{t.whyBody}</p></section><section><span className="section-kicker">{t.rulesKicker}</span><h3>{t.rulesTitle}</h3><ol className="principles">{t.rules.map((rule: string) => <li key={rule}>{rule}</li>)}</ol></section></div>
      </details>
      <SeriesNav language={language} />
      <footer className="footer"><div><strong>{t.footer}</strong><span>{t.footerNote}</span></div><Link className="footer-ledger-link" href="/radar">{t.radarLink} →</Link></footer>
    </main>
  );
}

export function FestivalRadarLedger() {
  const [language, setLanguage] = usePersistentLanguage();
  const [radarFamily, setRadarFamily] = useState<RadarFamily>("all");
  const [radarSearchTag, setRadarSearchTag] = useState<RadarSearchTag>("all");
  const t = copy[language];

  const filteredRadar = useMemo(
    () => festivalRadar
      .filter((record) => radarFamily === "all" || record.family === radarFamily)
      .filter((record) => radarSearchTag === "all" || radarSearchTagsOf(record).includes(radarSearchTag))
      .sort((a, b) => {
        const statusDifference = radarStatusOrder[normalizedRadarStatus(a)] - radarStatusOrder[normalizedRadarStatus(b)];
        if (statusDifference) return statusDifference;
        if (!a.deadlineDate) return 1;
        if (!b.deadlineDate) return -1;
        return a.deadlineDate.localeCompare(b.deadlineDate);
      }),
    [radarFamily, radarSearchTag],
  );

  return (
    <main className="site-shell radar-page-shell">
      <header className="masthead">
        <div className="brandline"><h1 className="brand">MESURE</h1><span className="edition">{t.ledgerEdition}</span><span className="site-version" aria-hidden="true">{SITE_VERSION}</span></div>
        <div className="header-actions">
          <Link className="page-return-link" href="/">← {t.backToSearch}</Link>
          <div className="language-switch" aria-label={t.languageLabel}>
            {(["fr", "en", "ja"] as Language[]).map((item) => <button key={item} type="button" aria-pressed={language === item} onClick={() => setLanguage(item)}>{item.toUpperCase()}</button>)}
          </div>
        </div>
      </header>

      <aside className="site-notice" aria-label={t.siteNotice.label}>
        <span className="site-notice__label">{t.siteNotice.label}</span>
        <span>
          {t.siteNotice.text} {t.betaNotice.before} <a href={feedbackFormUrl} target="_blank" rel="noreferrer">{t.betaNotice.link}</a>{t.betaNotice.after}
        </span>
      </aside>

      <section className="festival-radar" aria-labelledby="festival-radar-heading">
        <div className="radar-intro">
          <div><span className="section-kicker">{t.radar.kicker}</span><h2 id="festival-radar-heading">{t.radar.heading}</h2></div>
          <div><p>{t.radar.intro}</p><span className="data-stamp">{festivalRadar.length} {t.radar.count} · {new Set(festivalRadar.map((record) => record.region)).size} {t.radar.regions}</span></div>
        </div>
        <TerminologyGlossary language={language} country="canada" />
        <div className="radar-filter-group">
          <span className="radar-filter-label">{t.radar.familyFilter}</span>
          <div className="radar-filters" aria-label={t.radar.familyFilter}>
            {radarFamilyOptions.map((family) => <button type="button" key={family} aria-pressed={radarFamily === family} title={family === "showcase" ? t.glossary.showcase.definition : undefined} onClick={() => setRadarFamily(family)}>{family === "all" ? t.radar.all : t.radar.families[family]}</button>)}
          </div>
        </div>
        <div className="radar-filter-group radar-format-group">
          <span className="radar-filter-label">{t.radar.formatFilter}</span>
          <div className="radar-filters radar-format-filters" aria-label={t.radar.formatFilter}>
            {radarSearchTagOptions.map((tag) => {
              const count = tag === "all" ? festivalRadar.length : festivalRadar.filter((record) => radarSearchTagMatchers[tag](record)).length;
              const label = tag === "all" ? t.radar.all : t.radar.searchTags[tag];
              return <button type="button" key={tag} aria-pressed={radarSearchTag === tag} title={tag === "all" ? undefined : t.radar.searchTagDescriptions[tag]} onClick={() => setRadarSearchTag(tag)}><span>{label}</span><small>{count}</small></button>;
            })}
          </div>
        </div>
        <div className="radar-ledger" id="radar-ledger-page">
          {filteredRadar.length ? filteredRadar.map((record) => {
            const status = normalizedRadarStatus(record);
            const searchTags = radarSearchTagsOf(record);
            return <article className="radar-row" key={record.id}>
              <div className="radar-row-topline"><span className={`status-tag radar-${status}`}>{t.radar.status[status]}</span><span className="radar-family">{t.radar.families[record.family]}</span></div>
              <h3>{record.title}</h3>
              <p className="row-meta">{placeNames[language][record.city] ?? record.city} · {placeNames[language][record.country] ?? record.country}</p>
              {searchTags.length ? <div className="radar-search-tags">{searchTags.map((tag) => <span key={tag}>{t.radar.searchTags[tag]}</span>)}</div> : null}
              <p className="radar-deadline">{record.deadlineLabel[language]}</p>
              {record.deadlineDate ? <DeadlineTimeZoneNote timeZone={record.deadlineTimeZone} language={language} /> : null}
              <div className="radar-bottom"><span>{t.radar.participation[record.participation]}</span><span>{t.radar.nextCheck}: {record.nextCheckDate}</span></div>
              {record.linkedOpportunityId ? <span className="radar-funding-state linked">{t.radar.fundingLinked}</span> : record.fundingReview ? <span className={`radar-funding-state ${record.fundingReview.status}`}>{t.radar.fundingReviewStatus[record.fundingReview.status]}</span> : null}
              <div className="radar-source-links">
                <a className="source-link" href={record.sourceUrl} target="_blank" rel="noreferrer">{t.radar.official}</a>
                {record.networkSourceUrl ? <a className="source-link secondary-source-link" href={record.networkSourceUrl} target="_blank" rel="noreferrer">{t.radar.network}</a> : null}
              </div>
              <span className="verified-date">{t.radar.verified}: {record.verifiedAt}</span>
            </article>;
          }) : <p className="radar-empty">{t.radar.noTagResults}</p>}
        </div>
        <p className="radar-note">{t.radar.note}</p>
      </section>

      <SeriesNav language={language} />
      <footer className="footer"><div><strong>{t.footer}</strong><span>{t.footerNote}</span></div><Link className="footer-ledger-link" href="/">← {t.backToSearch}</Link></footer>
    </main>
  );
}
