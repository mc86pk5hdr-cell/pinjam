import { Router } from "express";

const router = Router();

router.post("/geocode/reverse", async (req, res) => {
  const { lat, lng } = req.body ?? {};

  if (typeof lat !== "number" || typeof lng !== "number" ||
      isNaN(lat) || isNaN(lng) ||
      lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    res.status(400).json({ error: "lat and lng must be valid numbers" });
    return;
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: "Geocoding service not configured" });
    return;
  }

  let data: any;
  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${apiKey}`;
    const response = await fetch(url);
    if (!response.ok) {
      res.status(502).json({ error: "Geocoding service unavailable" });
      return;
    }
    data = await response.json();
  } catch {
    res.status(502).json({ error: "Geocoding service unavailable" });
    return;
  }

  if (data.status !== "OK" || !Array.isArray(data.results) || data.results.length === 0) {
    res.status(404).json({ error: "No location found for these coordinates" });
    return;
  }

  const PRIORITY = ["locality", "administrative_area_level_2", "administrative_area_level_1"];

  let area: string | null = null;
  for (const type of PRIORITY) {
    for (const result of data.results) {
      const comp = result.address_components?.find(
        (c: any) => Array.isArray(c.types) && c.types.includes(type)
      );
      if (comp?.long_name) {
        area = comp.long_name;
        break;
      }
    }
    if (area) break;
  }

  if (!area) {
    res.status(404).json({ error: "Could not determine a general area name" });
    return;
  }

  res.json({ area });
});

export default router;
