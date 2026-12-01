import { brands, endorsements, events, people, sources } from "./catalog";
import {
  eventStatus,
  isExpiringSoon,
  searchBrands,
  searchEvents,
  searchPeople,
  type Brand,
  type Endorsement,
  type Event,
  type Person,
} from "./data";

export type EventFilters = {
  q?: string;
  category?: string;
  region?: string;
  status?: string;
  onlyFree?: boolean;
  expiringSoon?: boolean;
  now?: Date;
};

function byId<T extends { id: string }>(rows: T[], id: string) {
  return rows.find((row) => row.id === id);
}

function present<T>(value: T | undefined): value is T {
  return Boolean(value);
}

export const repository = {
  listEvents(filters?: EventFilters) {
    const now = filters?.now ?? new Date();
    let rows = filters?.q ? searchEvents(events, people, brands, filters.q) : [...events];
    if (filters?.category) rows = rows.filter((event) => event.category === filters.category);
    if (filters?.region) rows = rows.filter((event) => event.regions.includes(filters.region!));
    if (filters?.status) rows = rows.filter((event) => event.verificationStatus === filters.status);
    if (filters?.onlyFree) {
      rows = rows.filter((event) => event.participationRules.some((rule) => rule.includes("不强制") || rule.includes("免费")));
    }
    if (filters?.expiringSoon) rows = rows.filter((event) => isExpiringSoon(event, now));
    return rows.sort((a, b) => {
      const aEnded = eventStatus(a, now) === "ended" ? 1 : 0;
      const bEnded = eventStatus(b, now) === "ended" ? 1 : 0;
      const aTime = a.endAt ? new Date(a.endAt).getTime() : 0;
      const bTime = b.endAt ? new Date(b.endAt).getTime() : 0;
      return aEnded - bEnded || bTime - aTime;
    });
  },
  searchPeople(query: string) {
    return searchPeople(people, query);
  },
  searchBrands(query: string) {
    return searchBrands(brands, query);
  },
  getEvent(id: string) {
    return byId(events, id);
  },
  getPerson(id: string) {
    return byId(people, id);
  },
  getBrand(id: string) {
    return byId(brands, id);
  },
  getSource(id: string) {
    return byId(sources, id);
  },
  relatedPeople(event: Event): Person[] {
    return event.personIds.map((id) => byId(people, id)).filter(present);
  },
  relatedBrands(event: Event): Brand[] {
    return event.brandIds.map((id) => byId(brands, id)).filter(present);
  },
  eventsForPerson(id: string) {
    return events.filter((event) => event.personIds.includes(id));
  },
  eventsForBrand(id: string) {
    return events.filter((event) => event.brandIds.includes(id));
  },
  endorsementsForPerson(id: string): Endorsement[] {
    return endorsements.filter((item) => item.personId === id);
  },
  endorsementsForBrand(id: string): Endorsement[] {
    return endorsements.filter((item) => item.brandId === id);
  },
};
