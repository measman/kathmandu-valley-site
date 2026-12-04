import rawPlaces from "../places-data.json";
import { fetchRawPlaces } from "./supabase";

export type DistrictName = "Kathmandu" | "Lalitpur" | "Bhaktapur";

export type PlaceSection = {
  title: string;
  content: string;
  badge?: string;
  image?: string;
  imageCaption?: string;
};

export type Place = {
  id: string;
  name: string;
  district: DistrictName;
  description: string;
  shortName: string;
  slug: string;
  image?: string;
  images?: string[];
  locationText: string;
  existenceText: string;
  descriptionText: string;
  sections: PlaceSection[];
  summary: string;
  stats: string[];
};

type SectionImageEntry = {
  image: string;
  caption?: string;
};

type RawPlace = {
  name: string;
  district: string;
  description: string;
  image?: string;
  images?: string[];
  sectionImages?: Record<string, SectionImageEntry>;
};

const districtOrder: DistrictName[] = ["Kathmandu", "Lalitpur", "Bhaktapur"];

const districtSlugs: Record<DistrictName, string> = {
  Kathmandu: "kathmandu",
  Lalitpur: "lalitpur",
  Bhaktapur: "bhaktapur",
};

const districtLabels: Record<DistrictName, string> = {
  Kathmandu: "Kathmandu",
  Lalitpur: "Lalitpur",
  Bhaktapur: "Bhaktapur",
};

const districtDescriptions: Record<DistrictName, string> = {
  Kathmandu:
    "The historic heart of the valley, where temples, courtyards, funeral ghats, and hilltop stupas still mark the city’s ceremonial rhythm.",
  Lalitpur:
    "Patan carries the valley’s most concentrated memory of carved wood, courtyards, and Buddhist monastery life, wrapped around its old royal square.",
  Bhaktapur:
    "Bhaktapur preserves the feel of a medieval Newar capital, with its tiered temples, palace compounds, and square-by-square civic texture.",
};

const rawPlacesByName = new Map<string, RawPlace>(
  (rawPlaces as RawPlace[]).map((entry) => [entry.name, entry])
);

export const PLACE_IMAGES: Record<string, string> = Object.fromEntries(
  (rawPlaces as RawPlace[])
    .filter((entry) => Boolean(entry.image || entry.images?.[0]))
    .map((entry) => [slugifyName(entry.name), entry.image ?? entry.images![0]])
);

function matchSectionImage(
  title: string,
  sectionImages?: Record<string, SectionImageEntry>
): SectionImageEntry | undefined {
  if (!sectionImages) return undefined;
  if (sectionImages[title]) return sectionImages[title];
  const lower = title.toLowerCase();
  for (const [key, val] of Object.entries(sectionImages)) {
    if (lower.includes(key.toLowerCase())) {
      return val;
    }
  }
  return undefined;
}

function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/[,]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function buildShortName(name: string): string {
  const withoutParenthesis = name.replace(/\s*\([^)]*\)/g, "").trim();
  const withComma = withoutParenthesis.replace(/,\s*.*$/, "").trim();
  return withComma || withoutParenthesis;
}

function parseStructuredPlace(
  description: string,
  sectionImages?: Record<string, SectionImageEntry>
): {
  locationText: string;
  existenceText: string;
  descriptionText: string;
  sections: PlaceSection[];
} {
  const blocks = description
    .split(/\n\s*\n+/)
    .map((item) => item.replace(/\r/g, " ").trim())
    .filter(Boolean);

  let locationText = "";
  let existenceText = "";
  let descriptionText = "";
  const sections: PlaceSection[] = [];

  let currentSubTitle = "";
  let currentSubContent: string[] = [];

  for (const block of blocks) {
    if (/^Location:\s*/i.test(block)) {
      locationText = block.replace(/^Location:\s*/i, "").trim();
      continue;
    }

    if (/^Existence:\s*/i.test(block)) {
      existenceText = block.replace(/^Existence:\s*/i, "").trim();
      continue;
    }

    if (/^Description:\s*/i.test(block)) {
      descriptionText = block.replace(/^Description:\s*/i, "").trim();
      continue;
    }

    // Check if this block looks like a subsection title (short, no terminal punctuation, or title-like)
    const isTitle =
      block.length <= 80 &&
      !block.endsWith(".") &&
      !block.includes(":\n") &&
      !block.includes(". ");

    if (isTitle) {
      if (currentSubTitle && currentSubContent.length > 0) {
        const secImg = matchSectionImage(currentSubTitle, sectionImages);
        sections.push({
          title: currentSubTitle,
          content: currentSubContent.join("\n\n"),
          badge: "Monument",
          image: secImg?.image,
          imageCaption: secImg?.caption,
        });
      }
      currentSubTitle = block;
      currentSubContent = [];
      continue;
    }

    if (currentSubTitle) {
      currentSubContent.push(block);
    } else if (!descriptionText) {
      descriptionText = block;
    } else {
      descriptionText += "\n\n" + block;
    }
  }

  if (currentSubTitle && currentSubContent.length > 0) {
    const secImg = matchSectionImage(currentSubTitle, sectionImages);
    sections.push({
      title: currentSubTitle,
      content: currentSubContent.join("\n\n"),
      badge: "Monument",
      image: secImg?.image,
      imageCaption: secImg?.caption,
    });
  }

  return {
    locationText,
    existenceText,
    descriptionText,
    sections,
  };
}

function summarizeDescription(description: string): string {
  const normal = description.replace(/\s+/g, " ").trim();
  const firstSentenceMatch = normal.match(/[^.!?]+[.!?]/);
  if (firstSentenceMatch) {
    return firstSentenceMatch[0].trim();
  }
  return normal.slice(0, 200);
}

function extractStats(description: string): string[] {
  const findings = [
    ...description.matchAll(/(\d+\.?\d*\s*(?:m|km|ft|kg|sq\.?\s*m|ft\.?|ropanis|hectares|years|stories|storeys|A\.D|CE|B\.S|N\.S))/gi),
    ...description.matchAll(/(\d{4}\s*(?:A\.D|B\.S|N\.S|CE))/gi),
    ...description.matchAll(/(\d{2,3}\s*(?:m\.|km\.|ft\.?))/gi),
  ];

  const values = findings
    .map((match) => match[1].replace(/\s+/g, " ").trim())
    .filter((value, index, arr) => value && arr.indexOf(value) === index)
    .slice(0, 3);

  return values;
}

function buildPlaceList(): Place[] {
  const slugUsage = new Map<string, number>();

  return (rawPlaces as RawPlace[]).map((entry) => {
    const district = (entry.district as DistrictName) || "Kathmandu";
    const baseSlug = slugifyName(entry.name);
    const nextIndex = slugUsage.get(baseSlug) ?? 0;
    const slug = nextIndex === 0 ? baseSlug : `${baseSlug}-${nextIndex}`;
    slugUsage.set(baseSlug, nextIndex + 1);

    const { locationText, existenceText, descriptionText, sections } =
      parseStructuredPlace(entry.description, entry.sectionImages);

    // Also populate core sections so backwards-compatible iterators work smoothly
    const allSections: PlaceSection[] = [];
    if (locationText) {
      allSections.push({ title: "Location", content: locationText, badge: "Setting" });
    }
    if (existenceText) {
      allSections.push({ title: "Existence", content: existenceText, badge: "History" });
    }
    if (descriptionText) {
      allSections.push({ title: "Description", content: descriptionText, badge: "Architecture" });
    }
    allSections.push(...sections);

    const image = entry.image ?? entry.images?.[0] ?? PLACE_IMAGES[slug];
    const images = entry.images ?? (image ? [image] : undefined);

    return {
      id: `${districtSlugs[district]}-${slug}`,
      name: entry.name,
      district,
      description: entry.description,
      shortName: buildShortName(entry.name),
      slug,
      image,
      images,
      locationText,
      existenceText,
      descriptionText,
      sections: allSections,
      summary: summarizeDescription(descriptionText || entry.description),
      stats: extractStats(entry.description),
    };
  });
}

// Synchronous list built from local JSON — used by generateStaticParams at build time
export const places: Place[] = buildPlaceList();

/**
 * Fetches places from Supabase and applies the same processing as buildPlaceList().
 * Use this in page components to get live data from the database.
 * Falls back to the local JSON data if Supabase is unavailable.
 */
export async function getPlaces(): Promise<Place[]> {
  const raw = await fetchRawPlaces();
  if (raw.length === 0) {
    // Fallback to local JSON if Supabase returned nothing
    return places;
  }

  const slugUsage = new Map<string, number>();

  return raw.map((entry) => {
    const district = (entry.district as DistrictName) || "Kathmandu";
    const baseSlug = slugifyName(entry.name);
    const nextIndex = slugUsage.get(baseSlug) ?? 0;
    const slug = nextIndex === 0 ? baseSlug : `${baseSlug}-${nextIndex}`;
    slugUsage.set(baseSlug, nextIndex + 1);

    const localEntry = rawPlacesByName.get(entry.name);
    const { locationText, existenceText, descriptionText, sections } =
      parseStructuredPlace(entry.description, localEntry?.sectionImages);

    const allSections: PlaceSection[] = [];
    if (locationText)
      allSections.push({ title: "Location", content: locationText, badge: "Setting" });
    if (existenceText)
      allSections.push({ title: "Existence", content: existenceText, badge: "History" });
    if (descriptionText)
      allSections.push({ title: "Description", content: descriptionText, badge: "Architecture" });
    allSections.push(...sections);

    const image = localEntry?.image ?? localEntry?.images?.[0] ?? PLACE_IMAGES[slug];
    const images = localEntry?.images ?? (image ? [image] : undefined);

    return {
      id: `${districtSlugs[district]}-${slug}`,
      name: entry.name,
      district,
      description: entry.description,
      shortName: buildShortName(entry.name),
      slug,
      image,
      images,
      locationText,
      existenceText,
      descriptionText,
      sections: allSections,
      summary: summarizeDescription(descriptionText || entry.description),
      stats: extractStats(entry.description),
    };
  });
}
export const districtNames = districtOrder;
export const districtData = districtOrder.map((district) => ({
  district,
  slug: districtSlugs[district],
  label: districtLabels[district],
  description: districtDescriptions[district],
  places: places.filter((place) => place.district === district),
}));

export function getDistrictBySlug(slug: string): DistrictName | undefined {
  const district = districtOrder.find((value) => districtSlugs[value] === slug);
  return district;
}

export function getPlaceByDistrictAndSlug(district: string, slug: string): Place | undefined {
  const resolvedDistrict = getDistrictBySlug(district) ?? district;
  return places.find((place) => place.district === resolvedDistrict && place.slug === slug);
}

export function getPlaceBySlug(slug: string): Place | undefined {
  return places.find((place) => place.slug === slug);
}

export function getFeaturedPlaces(): Record<DistrictName, Place[]> {
  return districtOrder.reduce((accumulator, district) => {
    const districtPlaces = places.filter((place) => place.district === district);
    const featured = districtPlaces.slice(0, 3);
    accumulator[district] = featured;
    return accumulator;
  }, {} as Record<DistrictName, Place[]>);
}

export function getDistrictIntro(district: DistrictName): string {
  return districtDescriptions[district];
}

export function getDistrictPath(district: DistrictName): string {
  return `/${districtSlugs[district]}`;
}

export const siteMeta = {
  title: "Khaḍga & Chāitya | Kathmandu Valley Heritage Guide",
  description:
    "Explore 51 heritage places across Kathmandu, Lalitpur, and Bhaktapur with a faithful guide to the valley’s temples, courtyards, and sacred sites.",
};
