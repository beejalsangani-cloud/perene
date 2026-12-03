// Weather forecasts for Perene, in one place.
//
// Apple WeatherKit (REST) is used when its keys are set in the environment:
//   WEATHERKIT_TEAM_ID, WEATHERKIT_SERVICE_ID, WEATHERKIT_KEY_ID,
//   WEATHERKIT_PRIVATE_KEY  (the .p8 file's contents)
// Until then it falls back to Open-Meteo, so nothing breaks before the keys
// are added. Apple's terms require an "Apple Weather" credit wherever this
// data is shown (see WEATHER_ATTRIBUTION).
//
// Returns { source, timezone, current: { temp } | null,
//           days: [{ date, high, low, rain, code }] }  (°F, rain = % chance,
//           code = WMO weather code so existing labels and icons keep working)
// or null on any failure. Never throws.

import crypto from "node:crypto";
import tzlookup from "@photostructure/tz-lookup";

export const WEATHER_ATTRIBUTION = {
  name: "Apple Weather",
  url: "https://weatherkit.apple.com/legal-attribution.html",
};

export function weatherKitConfigured() {
  return Boolean(
    process.env.WEATHERKIT_TEAM_ID &&
      process.env.WEATHERKIT_SERVICE_ID &&
      process.env.WEATHERKIT_KEY_ID &&
      process.env.WEATHERKIT_PRIVATE_KEY
  );
}

export function currentWeatherSource() {
  return weatherKitConfigured() ? "apple" : "open-meteo";
}

// ── WeatherKit developer token (ES256 JWT, cached ~50 min) ─────────────────────
let cachedToken = null;
let cachedUntil = 0;

function b64url(input) {
  return Buffer.from(input).toString("base64url");
}

// Pasting a .p8 into a dashboard often loses its line breaks (they become
// spaces or a literal "\n"). Rebuild a clean PEM from the base64 body.
function normalizePem(raw) {
  const body = String(raw)
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN [A-Z ]+-----/g, "")
    .replace(/-----END [A-Z ]+-----/g, "")
    .replace(/[^A-Za-z0-9+/=]/g, "");
  const lines = body.match(/.{1,64}/g) ?? [];
  return `-----BEGIN PRIVATE KEY-----\n${lines.join("\n")}\n-----END PRIVATE KEY-----\n`;
}

function weatherKitToken() {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && now < cachedUntil) return cachedToken;

  const team = process.env.WEATHERKIT_TEAM_ID.trim();
  const service = process.env.WEATHERKIT_SERVICE_ID.trim();
  const keyId = process.env.WEATHERKIT_KEY_ID.trim();
  const pem = normalizePem(process.env.WEATHERKIT_PRIVATE_KEY);

  const header = { alg: "ES256", kid: keyId, id: `${team}.${service}` };
  const payload = { iss: team, iat: now, exp: now + 3600, sub: service };
  const data = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  let key;
  try {
    key = crypto.createPrivateKey(pem);
  } catch (err) {
    // Safe diagnostics only: length and the standard PKCS#8 prefix, never the key.
    const body = pem.replace(/-----[A-Z ]+-----|\s/g, "");
    console.error("[forecast] WEATHERKIT_PRIVATE_KEY unreadable", {
      rawLength: String(process.env.WEATHERKIT_PRIVATE_KEY).length,
      base64Length: body.length,
      startsLikeP8: body.startsWith("MIGT"),
      hasBeginLine: /BEGIN PRIVATE KEY/.test(process.env.WEATHERKIT_PRIVATE_KEY),
    });
    throw err;
  }
  const sig = crypto.sign("sha256", Buffer.from(data), {
    key,
    dsaEncoding: "ieee-p1363",
  });

  cachedToken = `${data}.${b64url(sig)}`;
  cachedUntil = now + 3000;
  return cachedToken;
}

// WeatherKit condition codes → nearest WMO code.
const APPLE_TO_WMO = {
  Clear: 0, MostlyClear: 1, Hot: 0, Frigid: 1,
  PartlyCloudy: 2, MostlyCloudy: 3, Cloudy: 3, Breezy: 2, Windy: 3,
  Foggy: 45, Haze: 45, Smoky: 45, BlowingDust: 45,
  Drizzle: 53, FreezingDrizzle: 55,
  Rain: 63, HeavyRain: 65, SunShowers: 80, FreezingRain: 65,
  MixedRainAndSleet: 65, MixedRainAndSnow: 73, Sleet: 77, Hail: 77,
  Flurries: 71, SunFlurries: 85, Snow: 73, HeavySnow: 75,
  MixedSnowAndSleet: 75, WintryMix: 73, BlowingSnow: 75, Blizzard: 86,
  ScatteredThunderstorms: 95, IsolatedThunderstorms: 95, Thunderstorms: 95,
  StrongStorms: 99, TropicalStorm: 99, Hurricane: 99,
};

const cToF = (c) => Math.round((c * 9) / 5 + 32);

function localDate(iso, timeZone) {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date(iso));
}

async function fromWeatherKit(lat, lng, timezone) {
  const url =
    `https://weatherkit.apple.com/api/v1/weather/en/${lat.toFixed(4)}/${lng.toFixed(4)}` +
    `?dataSets=currentWeather,forecastDaily&timezone=${encodeURIComponent(timezone)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${weatherKitToken()}` },
    next: { revalidate: 1800 },
  });
  if (!res.ok) {
    console.error("[forecast] WeatherKit", res.status, await res.text().catch(() => ""));
    return null;
  }
  const wx = await res.json();
  const days = (wx.forecastDaily?.days ?? []).map((d) => ({
    date: localDate(d.forecastStart, timezone),
    high: cToF(d.temperatureMax),
    low: cToF(d.temperatureMin),
    rain: Math.round((d.precipitationChance ?? 0) * 100),
    code: APPLE_TO_WMO[d.conditionCode] ?? 2,
  }));
  if (!days.length) return null;
  const t = wx.currentWeather?.temperature;
  return {
    source: "apple",
    timezone,
    current: t != null ? { temp: cToF(t) } : null,
    days,
  };
}

async function fromOpenMeteo(lat, lng) {
  const res = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
      `&current=temperature_2m` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weathercode` +
      `&temperature_unit=fahrenheit&timezone=auto&forecast_days=10`
  );
  if (!res.ok) return null;
  const wx = await res.json();
  const d = wx.daily;
  if (!d?.time?.length) return null;
  return {
    source: "open-meteo",
    timezone: wx.timezone,
    current: wx.current?.temperature_2m != null
      ? { temp: Math.round(wx.current.temperature_2m) } : null,
    days: d.time.map((date, i) => ({
      date,
      high: Math.round(d.temperature_2m_max[i]),
      low: Math.round(d.temperature_2m_min[i]),
      rain: d.precipitation_probability_max?.[i] ?? 0,
      code: d.weathercode?.[i] ?? 0,
    })),
  };
}

export async function getForecast(lat, lng) {
  lat = Number(lat);
  lng = Number(lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  try {
    if (weatherKitConfigured()) {
      const tz = tzlookup(lat, lng);
      return await fromWeatherKit(lat, lng, tz);
    }
    return await fromOpenMeteo(lat, lng);
  } catch (err) {
    console.error("[forecast] error:", err);
    return null;
  }
}
