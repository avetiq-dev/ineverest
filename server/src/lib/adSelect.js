// Picks the ad row for a placement by the visitor's COUNTRY (an
// ISO alpha-2 code). An ad targets any number of countries (Ad.countries, a
// comma-separated list). Order:
//   1. an ad that includes the visitor's country (random if several)
//   2. otherwise the FIRST (oldest) active ad of the placement - the fallback
//      for whitelisted countries that have no ad of their own
// Returns the raw row or null.
export async function selectAdRow(db, { placement, aspectRatio, country }) {
  let sql = "SELECT * FROM Ad WHERE placement = ? AND active = 1";
  const params = [placement];
  if (aspectRatio) {
    sql += " AND aspectRatio = ?";
    params.push(aspectRatio);
  }

  if (country && /^[A-Z]{2}$/.test(country)) {
    const [own] = await db.query(`${sql} AND FIND_IN_SET(?, countries) > 0 ORDER BY RAND() LIMIT 1`, [...params, country]);
    if (own[0]) return withCountryUrl(own[0], country);
  }

  const [first] = await db.query(`${sql} ORDER BY createdAt ASC, id ASC LIMIT 1`, params);
  return first[0] ?? null;
}

// Returns the ad row with partnerUrl swapped for the per-country destination
// (Ad.countryUrls) when the ad targets `country` and has a URL set for it;
// otherwise the row is returned unchanged (default partnerUrl).
export function withCountryUrl(row, country) {
  if (!row || !row.countryUrls || !country) return row;
  const targeted = (row.countries ? row.countries.split(",") : []).includes(country);
  if (!targeted) return row;
  try {
    const url = JSON.parse(row.countryUrls)[country];
    return url ? { ...row, partnerUrl: url } : row;
  } catch {
    return row;
  }
}
