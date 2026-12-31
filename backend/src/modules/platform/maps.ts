export function readGoogleMapsKey(source: NodeJS.ProcessEnv = process.env): string | null {
  const key = source.GOOGLE_MAPS_API_KEY?.trim();
  return key || null;
}

export async function geocodeAddress(
  apiKey: string,
  address: string,
): Promise<{ lng: number; lat: number; formattedAddress: string } | null> {
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Google Geocoding failed with HTTP ${res.status}`);
  const data = (await res.json()) as {
    status: string;
    results?: Array<{ formatted_address: string; geometry: { location: { lat: number; lng: number } } }>;
  };
  const first = data.results?.[0];
  if (!first) return null;
  return {
    lat: first.geometry.location.lat,
    lng: first.geometry.location.lng,
    formattedAddress: first.formatted_address,
  };
}

export async function getRoadDistance(
  apiKey: string,
  origin: [number, number], // [lng, lat]
  destination: [number, number],
): Promise<{ distanceMeters: number; durationSeconds: number } | null> {
  const o = `${origin[1]},${origin[0]}`;
  const d = `${destination[1]},${destination[0]}`;
  const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${encodeURIComponent(o)}&destinations=${encodeURIComponent(d)}&key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Google Distance Matrix failed with HTTP ${res.status}`);
  const data = (await res.json()) as {
    rows?: Array<{ elements?: Array<{ status: string; distance?: { value: number }; duration?: { value: number } }> }>;
  };
  const el = data.rows?.[0]?.elements?.[0];
  if (!el || el.status !== 'OK' || !el.distance || !el.duration) return null;
  return { distanceMeters: el.distance.value, durationSeconds: el.duration.value };
}
