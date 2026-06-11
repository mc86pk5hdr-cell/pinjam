import { Router } from "express";

const router = Router();

let lastCall = 0;

router.post("/geocode/reverse", async (req, res) => {
  const { lat, lng } = req.body ?? {};

  if (typeof lat !== "number" || typeof lng !== "number") {
    return res.status(400).json({ error: "lat and lng must be numbers" });
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return res.status(400).json({ error: "Invalid coordinates" });
  }

  const now = Date.now();
  const wait = 1000 - (now - lastCall);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();

  try {
    const url =
      `https://nominatim.openstreetmap.org/reverse` +
      `?format=json&lat=${lat}&lon=${lng}&zoom=10`;

    const response = await fetch(url, {
      headers: {
        "User-Agent": "PinjamApp/1.0 (contact: zainol.ariffin@gmail.com)",
        "Accept-Language": "en",
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      return res.status(502).json({ error: "Geocoding service unavailable" });
    }

    const data = await response.json();
    const addr = (data.address ?? {}) as Record<string, string>;

    const area =
      addr.suburb ||
      addr.town ||
      addr.city ||
      addr.county ||
      addr.state;

    if (!area) {
      return res
        .status(404)
        .json({ error: "Could not determine area from those coordinates" });
    }

    return res.json({
      area,
      lat: parseFloat(data.lat),
      lng: parseFloat(data.lon),
    });
  } catch {
    return res.status(502).json({ error: "Geocoding service unavailable" });
  }
});

export default router;
