// City name → coordinates, via OpenStreetMap Nominatim.
// Replaces Open-Meteo's geocoder, whose free tier is non-commercial only.
// Nominatim's policy asks for a real User-Agent, light use and caching, so
// results are cached for 30 days (city coordinates don't move).
// Data © OpenStreetMap contributors (ODbL), credited on the privacy page.

const UA = "Perene/1.0 (https://myperene.com; info@myperene.com)";
const THIRTY_DAYS = 60 * 60 * 24 * 30;

export async function geocodeCity(city) {
  const q = String(city ?? "").trim();
  if (!q) return null;
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}` +
        `&format=jsonv2&limit=1&addressdetails=1&accept-language=en`,
      { headers: { "User-Agent": UA }, next: { revalidate: THIRTY_DAYS } }
    );
    if (!res.ok) return null;
    const hit = (await res.json())?.[0];
    if (!hit) return null;
    const a = hit.address ?? {};
    return {
      latitude: Number(hit.lat),
      longitude: Number(hit.lon),
      name: a.city ?? a.town ?? a.village ?? a.municipality ?? a.county ?? hit.name ?? q,
      country_code: a.country_code ? a.country_code.toUpperCase() : null,
    };
  } catch (err) {
    console.error("[geocode] error:", err);
    return null;
  }
}

export const NOMINATIM_UA = UA;
