// Picks the ad row for a placement by the visitor's COUNTRY (Ad.country, an
// ISO alpha-2 code). Order:
//   1. an ad dedicated to the visitor's country
//   2. the general English ad (no country, locale "en")
//   3. a general ad with neither country nor language
// Within a step, rows are picked at random. Returns the raw row or null.
export async function selectAdRow(db, { placement, aspectRatio, country }) {
  let sql = "SELECT * FROM Ad WHERE placement = ? AND active = 1";
  const params = [placement];
  if (aspectRatio) {
    sql += " AND aspectRatio = ?";
    params.push(aspectRatio);
  }

  if (country && /^[A-Z]{2}$/.test(country)) {
    const [own] = await db.query(`${sql} AND country = ? ORDER BY RAND() LIMIT 1`, [...params, country]);
    if (own[0]) return own[0];
  }

  const [english] = await db.query(`${sql} AND country IS NULL AND locale = 'en' ORDER BY RAND() LIMIT 1`, params);
  if (english[0]) return english[0];

  const [general] = await db.query(`${sql} AND country IS NULL AND locale IS NULL ORDER BY RAND() LIMIT 1`, params);
  return general[0] ?? null;
}
