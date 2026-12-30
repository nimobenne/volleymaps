// What a City of Toronto drop-in costs. Two rules, both from the City:
//
// 1. Its Free Centres charge nobody. Ids are the ones in the links on that page,
//    the same ids as in the open data. Read 2026-12-30.
//    https://www.toronto.ca/explore-enjoy/parks-recreation/how-to-use-our-services/how-to-register-for-recreation-programs/free-lower-cost-recreation-options/
// 2. Everywhere else adults (19+) pay, and youth sports drop-ins have no fee. Read 2026-12-30.
//    https://www.toronto.ca/explore-enjoy/parks-recreation/program-activities/sports/sports-activities/
const FREE_CENTRE_IDS = new Set([
  '486', // Chalkfarm Community Recreation Centre
  '575', // Driftwood Community Recreation Centre
  '750', // Elmbank Community Centre
  '1186', // Emery Collegiate Institute
  '1063', // Falstaff Community Recreation Centre
  '1236', // John English Community School
  '1232', // Islington Community School
  '1244', // Kingsview Village Community School
  '749', // North Kipling Community Centre
  '780', // Oakdale Community Centre
  '795', // The Elms Community School and Pool
  '3501', // York Recreation Centre
  '42', // Antibes Community Centre
  '1056', // Dennis R. Timbrell Resource Centre
  '647', // Grandravine Community Recreation Centre
  '1076', // Jenner Jean-Marie Community Recreation Centre
  '675', // Lawrence Heights Community Centre
  '714', // Oriole Community Recreation Centre
  '600', // Cedarbrook Community Centre
  '537', // Centennial Recreation Centre - Scarborough
  '712', // Don Montgomery Community Recreation Centre
  '633', // Heron Park Community Recreation Centre
  '788', // L'Amoreaux Community Recreation Centre
  '702', // Malvern Recreation Centre
  '731', // Oakridge Community Recreation Centre
  '743', // Scarborough Village Recreation Centre
  '1105', // Stephen Leacock Community Recreation Centre
  '1873', // Stephen Leacock Seniors Community Centre
  '45', // Harrison Pool
  '58', // Jimmie Simpson Recreation Centre
  '63', // John Innes Community Recreation Centre
  '89', // Masaryk-Cowan Community Recreation Centre
  '1093', // O'Connor Community Centre
  '2012', // Pam McConnell Aquatic Centre
  '3502', // Regent Park Community Centre
  '1098', // Scadding Court Community Centre
  '325', // Secord Community Centre
  '451', // Wellesley Community Centre
])
// The City counts youth up to 24, so a program capped there is a youth program.
const YOUTH_MAX_AGE = 24

/** @param {{ locationId: string, ageMax: number | null, needsBooking: boolean }} game */
export function cityCost({ locationId, ageMax, needsBooking }) {
  const youth = ageMax !== null && ageMax <= YOUTH_MAX_AGE
  if (!youth && !FREE_CENTRE_IDS.has(locationId)) return { cost_type: 'paid', cost_label: 'City fee' }
  return { cost_type: 'free', cost_label: needsBooking ? 'Free · book' : null }
}
