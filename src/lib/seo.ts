export const SITE_URL = "https://arefireworkslegal.today";

/** `path` must start with "/". */
export function canonicalHead(path: string) {
  return {
    links: [{ rel: "canonical", href: `${SITE_URL}${path}` }],
    meta: [{ property: "og:url", content: `${SITE_URL}${path}` }],
  };
}
