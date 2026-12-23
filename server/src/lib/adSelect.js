// Picks the ad row for a placement by the visitor's COUNTRY (Ad.country, an
// ISO alpha-2 code). Order:
//   1. an ad dedicated to the visitor's country (random if several)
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
    const [own] = await db.query(`${sql} AND country = ? ORDER BY RAND() LIMIT 1`, [...params, country]);
    if (own[0]) return own[0];
  }

  const [first] = await db.query(`${sql} ORDER BY createdAt ASC, id ASC LIMIT 1`, params);
  return first[0] ?? null;
}
