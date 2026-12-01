import seed from "../../data/official-seed.json";
import { brands as demoBrands, endorsements as demoEndorsements, events as demoEvents, people as demoPeople, sources as demoSources } from "./data";
import { importOfficialBatch } from "./import";

const imported = importOfficialBatch(seed);

export const officialImportError = imported.ok ? null : imported.error;
export const officialPeople = imported.ok ? imported.data.people : [];
export const officialBrands = imported.ok ? imported.data.brands : [];
export const officialSources = imported.ok ? imported.data.sources : [];
export const officialEndorsements = imported.ok ? imported.data.endorsements : [];
export const officialEvents = imported.ok ? imported.data.events : [];

export const people = [...demoPeople, ...officialPeople];
export const brands = [...demoBrands, ...officialBrands];
export const sources = [...demoSources, ...officialSources];
export const endorsements = [...demoEndorsements, ...officialEndorsements];
export const events = [...demoEvents, ...officialEvents];
