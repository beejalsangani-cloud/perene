import { NextResponse } from "next/server";
import { labelFromCode } from "@/lib/weather";
import { getForecast, WEATHER_ATTRIBUTION } from "@/lib/forecast";
import { geocodeCity, NOMINATIM_UA } from "@/lib/geocode";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const lat  = searchParams.get("lat");
  const lng  = searchParams.get("lng");
  const city = searchParams.get("city");

  try {
    let latitude, longitude, resolvedCity;

    if (lat && lng) {
      latitude  = parseFloat(lat);
      longitude = parseFloat(lng);
      // Reverse geocode to get city name
      const rev = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`,
        { headers: { "User-Agent": NOMINATIM_UA }, next: { revalidate: 60 * 60 * 24 * 30 } }
      );
      const revData = await rev.json();
      resolvedCity =
        revData.address?.city ||
        revData.address?.town ||
        revData.address?.village ||
        revData.address?.county ||
        "Your location";
    } else if (city) {
      const r = await geocodeCity(city);
      if (!r) return NextResponse.json({ error: "City not found" }, { status: 404 });
      latitude     = r.latitude;
      longitude    = r.longitude;
      resolvedCity = r.name;
    } else {
      return NextResponse.json({ error: "lat/lng or city required" }, { status: 400 });
    }

    const fc = await getForecast(latitude, longitude);
    if (!fc) return NextResponse.json({ error: "Failed to fetch forecast" }, { status: 502 });

    const days = fc.days.slice(0, 7).map((d) => ({
      date:                 d.date,
      temperature_high:     d.high,
      temperature_low:      d.low,
      precipitation_chance: d.rain,
      weather_code:         d.code,
      condition:            labelFromCode(d.code),
    }));

    return NextResponse.json({
      city: resolvedCity,
      days,
      source: fc.source,
      attribution: fc.source === "apple" ? WEATHER_ATTRIBUTION : null,
    });
  } catch (err) {
    console.error("[weather/week]", err);
    return NextResponse.json({ error: "Failed to fetch forecast" }, { status: 500 });
  }
}
