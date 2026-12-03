import { labelFromCode } from "@/lib/weather";
import { getForecast, WEATHER_ATTRIBUTION } from "@/lib/forecast";
import { geocodeCity, NOMINATIM_UA } from "@/lib/geocode";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const city      = searchParams.get("city");
  const latParam  = searchParams.get("lat");
  const lngParam  = searchParams.get("lng");
  const dateParam = searchParams.get("date");

  const today = new Date().toISOString().split("T")[0];
  const date  = dateParam ?? today;
  const isToday = date === today;

  let latitude, longitude, displayCity;

  // ── Resolve coordinates ────────────────────────────────────────────────────
  if (latParam && lngParam) {
    latitude  = parseFloat(latParam);
    longitude = parseFloat(lngParam);

    // Reverse geocode to a human-readable city name
    try {
      const r = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`,
        { headers: { "User-Agent": NOMINATIM_UA }, next: { revalidate: 60 * 60 * 24 * 30 } }
      );
      const d    = await r.json();
      const addr = d.address ?? {};
      const name = addr.city ?? addr.town ?? addr.village ?? addr.county ?? "Your location";
      const cc   = addr.country_code?.toUpperCase();
      // For the US, show "City, ST" abbreviation when available
      const region = cc === "US"
        ? (addr.state_abbreviation ?? addr.ISO3166_2_lvl4?.split("-")[1] ?? addr.state ?? "")
        : cc ?? "";
      displayCity = region ? `${name}, ${region}` : name;
    } catch {
      displayCity = "Your location";
    }
  } else if (city) {
    const place = await geocodeCity(city);
    if (!place) return Response.json({ error: "City not found" }, { status: 404 });

    latitude    = place.latitude;
    longitude   = place.longitude;
    displayCity = `${place.name}${place.country_code ? `, ${place.country_code.toUpperCase()}` : ""}`;
  } else {
    return Response.json({ error: "Provide lat+lng or city" }, { status: 400 });
  }

  // ── Fetch forecast ─────────────────────────────────────────────────────────
  const fc = await getForecast(latitude, longitude);
  if (!fc) return Response.json({ error: "Weather fetch failed" }, { status: 502 });

  const day = fc.days.find((x) => x.date === date) ?? (isToday ? fc.days[0] : null);
  if (!day) return Response.json({ error: "No forecast data for this date" }, { status: 404 });

  const code = day.code;

  return Response.json({
    city:                 displayCity,
    latitude,
    longitude,
    date,
    temperature_current:  isToday ? fc.current?.temp ?? null : null,
    temperature_high:     day.high,
    temperature_low:      day.low,
    precipitation_chance: day.rain,
    weather_code:         code,
    condition:            labelFromCode(code),
    source:               fc.source,
    attribution:          fc.source === "apple" ? WEATHER_ATTRIBUTION : null,
  });
}
