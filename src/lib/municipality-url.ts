/** Municipality ids look like "MI:detroit"; URLs look like /mi/detroit. */

export function slugFromMunicipalityId(id: string): string {
  return id.split(":")[1] ?? id;
}

export function municipalityIdFrom(stateCode: string, slug: string): string {
  return `${stateCode.toUpperCase()}:${slug}`;
}

/** Turn a slug into a readable name for fallback copy: "ann-arbor" -> "Ann Arbor". */
export function titleFromSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
