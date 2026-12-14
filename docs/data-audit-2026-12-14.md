# VolleyMaps data audit, 2026-12-14

Read-only check of every venue and session on https://volleymaps.vercel.app against each organizer's own published source, done on Monday 2026-12-14. Nothing was written to the database and no script in `scripts/` was run.

## How the data was gathered

- **Site data:** the RSC payload embedded in the homepage HTML, which is ISR-cached for up to 1 hour. It holds 69 approved venues and 84 in-season sessions. The 69 slugs match the 69 `/venues/` URLs in `sitemap.xml` exactly. Spot checks of `/venues/<slug>` and `/api/embed/<slug>` agreed with the payload.
  - Note for anyone repeating this: in the RSC payload a literal `$` is escaped as `$$`. Strings like `$$10.50–12.29` are really `$10.50–12.29`, which is what the page renders. That is not a data bug.
- **City data:** CKAN datastore at `https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/datastore_search`.
  - Drop-in resource is `c99ec04f-4540-482c-9ee4-efb38774eab4`, queried with `filters={"Course Title":"Volleyball"}` and `{"Course Title":"Volleyball (Women)"}`. That returned 604 + 9 rows.
  - Locations resource is `f23ac1ad-6f46-4b59-811f-eb34be9b1f7a`.
  - I applied the same rules as `sync-toronto-dropin.mjs`: `isAdult`, skip location IDs 2773 and 3643, and group by location, day and time slot.
- **Non-city data:** each organizer's own site, fetched today. Where a site lists only a rolling window, that is noted. Web search was used where a link was missing or dead.

## Summary

| | Checked | Verified OK | Stale | Wrong | Unverifiable |
|---|---|---|---|---|---|
| Venues | 69 (42 city, 27 other) | 58 (42 city, 16 other) | 3 | 5 | 3 |
| Sessions | 84 (63 city, 21 other) | 57 (54 city, 3 other), plus 2 city sessions whose times are right but have no season | 14 (7 city, 7 other) | 8 | 3 |

### Top findings

1. **City data was last synced on 2026-11-24, 20 days ago.**
   - Evidence: every season-bearing city session has `created_at` 2026-11-24.
   - The CKAN resource was last modified on 2026-12-10. It now covers **2026-12-10 to 2027-01-21**.
   - For the December dates still ahead, the 55 season-bearing city sessions match the feed: 54 exactly, and the 55th is Thistletown Sat (see the problem table).
   - Every city `season_end` falls between 2026-12-14 and 2026-12-30. **After 30 Dec the site will show zero city sessions**, even though the city has already published the January schedule. Re-run `sync-toronto-dropin.mjs` soon; it rebuilds all 42 city venues because every one of them is in the current feed.
   - **The re-run will abort as things stand.** The feed has three adult locations with no entry in `scripts/data/toronto-rec-geocodes.json`: 24 (Beaches Recreation Centre, 6 Williamson Rd), 509 (Joseph J. Piccininni CRC, 1369 St. Clair Ave W) and 780 (Oakdale CC, 350 Grandravine Dr). The script will exit with "No geocode for location IDs". Add those three first.
2. **6 city one-off sessions with past dates are still displayed.**
   - They are Malvern ×2 (Nov 5), John G. Althouse (Nov 25), North Kipling (Nov 24) and Northwood ×2 (Nov 24).
   - `isInSeason()` in `lib/data.ts` only checks `season_start`/`season_end`. One-offs are written with null seasons and a `specific_date`, so they never expire. The venue page shows them as "One-time · Nov 5", and the embed shows them with no date at all.
   - The sync rebuild deletes these. But the next sync will create new one-offs (any slot that occurs only once in the window), and those will leak the same way. This is a code fix for the other agent, not data.
3. **The non-city indoor listings are the weak spot.** 18 of 21 non-city sessions are stale, wrong or unverifiable:
   - Momentum no longer runs drop-ins at De La Salle or TVC.
   - Javelin no longer lists Eastdale.
   - Javelin's Pakmen and Canoe Landing times and prices have changed.
   - All 4 TPASC times are wrong. The city feed itself carries TPASC, as location 2773.
   - TMU drop-in recreation is paused until 2027-01-11, and the TMU listing is unsourced.
4. **Seasonality is fine.** No beach or grass session is in season. All 12 outdoor venues show no sessions, so nothing outdoor is presented as happening this week.
5. **The CLAUDE.md "Open" list is out of date.**
   - The three 75 Carl Hall Rd rows are now one public venue (`toronto-volleyball-centre`). `momentum-tvc-downsview` and `tvc-the-hangar` return 404.
   - The four suspect city-facility venues return 404 and are not in the payload: `north-york-community-centre`, `scarborough-village-rec`, `etobicoke-olympium`, `george-bell-arena`. I can't see from outside whether that is deletion or `approved=false`.
   - `momentum-kings-court` still has zero sessions. Javelin, not Momentum, runs volleyball there (see the table).

## Problems

Confidence levels:
- **confirmed** means the organizer's own current source contradicts the site.
- **likely** means the evidence is strong but indirect, or comes from a one-week snapshot.
- **unverifiable** means no public source could be found.

### City venues (CKAN feed)

| Venue slug | Site says | Source says | Evidence | Confidence | Recommended fix |
|---|---|---|---|---|---|
| (all `city-*`) | Last synced 2026-11-24. Seasons end Dec 14–30. | Feed now runs 2026-12-10 to 2027-01-21, with the January schedule published. | CKAN resource `c99ec04f…`, `metadata_modified` 2026-12-10 | confirmed | Add geocodes for 24, 509 and 780, then re-run `sync-toronto-dropin.mjs` before Dec 30. Schedule it every ~3 weeks. |
| city-malvern-recreation-centre | One-off Nov 5 18:30–19:30 and Nov 5 20:00–21:30, both still shown | Nothing in Dec. Tue 20:00–21:30 (19–64) from Jan 5. 18:30–19:30 is a 13–18 youth slot. | CKAN, location 702 | confirmed | Delete both one-offs. The re-run adds Tue 20:00–21:30 from Jan 5. |
| city-john-g-althouse-community-school | One-off Nov 25 19:30–21:00, still shown | Wed 19:30–21:00 from Jan 6 | CKAN, location 1237 | confirmed | Delete the one-off (re-run). |
| city-north-kipling-community-centre | One-off Nov 24 20:15–21:45, still shown | Mon 19:45–21:30 and Tue 20:15–21:30 from Jan 4/5. Nothing in Dec. | CKAN, location 749 | confirmed | Delete the one-off (re-run). |
| city-northwood-community-centre | One-offs Nov 24 18:00–20:00 and 20:00–22:00, still shown | Tue 18:00–20:00 (ages 17–24) and Tue 20:00–22:00 (19+) from Jan 5. Nothing in Dec. | CKAN, location 703 | confirmed | Delete both one-offs (re-run). |
| city-thistletown-multi-service-centre | Sat 09:00–11:00, season to 2026-12-19 | No Saturday slot anywhere in the feed. The other 3 Thistletown slots match. | CKAN, location 354 | confirmed | Delete Sat 09:00–11:00 (re-run). |
| city-jimmie-simpson-recreation-centre | Thu 19:30–21:30 and Sat 15:00–16:45, no season (left over from the 2026-09-25 sync) | The same slots run in Dec as **13+** (Dec 10, 12, 17, 19). From Jan 7 they are 19+. | CKAN, location 58 | confirmed (times right; season missing) | Re-run, which gives these rows seasons. No time change needed. |
| city-north-toronto-memorial-community-centre | Mon 19:15–21:15 to 12-28, Wed 20:00–21:30 to 12-30 | No session on Mon Dec 28 or Wed Dec 30 (holiday). Mon moves to 19:30–21:30 from Jan 4. | CKAN, location 189 | confirmed | Set `season_end` to 2026-12-21 (Mon) and 2026-12-23 (Wed), or just re-run. |
| city-ethennonnhawahstihnen-community-recreation-centre-and-library | Sun 18:00–19:30 and Tue 20:00–21:30 only | Also has Tue 19:30–21:30 (Dec 15, 22, 29) and Sat 18:45–19:45 (Dec 12, 19, Jan 2), both 19+. | CKAN, location 3775 | confirmed (missing sessions) | Re-run. |
| city-antibes, -amesbury, -frankland, -humberwood, -l-amoreaux, -mary-mccormick, -york-recreation-centre | Venue pins with **zero** sessions | All have sessions from early Jan, and York Rec also had Thu Dec 10. L'Amoreaux is "Reserve a Spot". Amesbury is ages 16–24. | CKAN | confirmed | Re-run fills them. Also consider hiding venues with no in-season sessions from the map. |
| (missing) Canoe Landing CRC, 45 Fort York Blvd | Only the paid Javelin session is listed. The sync skips location 3643 to avoid a second pin. | Free city drop-in 19+ on Sun 15:30–17:30 and Tue 20:00–22:00 through Dec, then Sun from Jan. Drop-in and Reserve a Spot. | CKAN, location 3643 | confirmed | Attach these city sessions to `javelin-canoe-landing`, or to a renamed "Canoe Landing CRC" venue, instead of dropping them. |
| (missing) Beaches RC, Joseph J. Piccininni CRC, Oakdale CC | Not on site | Beaches: Thu 19:00–21:30 from Jan 7. Piccininni: Thu 19:00–21:30 from Jan 7. Oakdale: Mon 19:00–22:00, **ages 17–24**. | CKAN, locations 24, 509, 780 | confirmed | Add geocodes and re-run. Oakdale, Amesbury and Northwood's Tue 18:00 slot are youth-capped (24) programs that `isAdult()` lets through. Consider excluding `Age Max <= 24`. |

### Non-city venues

| Venue slug | Site says | Source says | Evidence | Confidence | Recommended fix |
|---|---|---|---|---|---|
| tpasc-adult-drop-in | Fri 19:15–21:15 "Adult Drop-In", $4.96 | Adult 19+ runs Fri **18:30–21:00** (Dec 11, 18), and also Sun **13:30–15:30** (Dec 13, 20). From Jan 15 Friday is 20:00–22:00. Price $4.96 incl. tax is correct. | CKAN location 2773; https://www.tpasc.ca/item/drop-volleyball-adult-19 ; https://www.tpasc.ca/portal/city-toronto/drop-rates | confirmed | Change Fri to 18:30–21:00 with season_end 2026-12-18. Add Sun 13:30–15:30. Or stop skipping 2773 in the sync and let the feed own TPASC's city drop-ins. |
| tpasc-adult-drop-in | Sun 17:15–19:15 "Older Adult", $2.49 | 60+ drop-in runs Sun **09:00–11:00** in Dec. From Jan 10 it is Sun 17:45–19:45. Price $2.49 is correct. | CKAN 2773; https://www.tpasc.ca/item/di-volleyball-60 | confirmed | Change to Sun 09:00–11:00 now, or to 17:45–19:45 with season_start 2027-01-10. Note it is 60+ only, which arguably falls outside the site's adult-pickup scope (the sync drops 55+). |
| tpasc-adult-drop-in | Tue 15:15–17:15 "All Access", $4.96 | All Access 17+ runs Tue **15:30–17:30**. December also has Fri 13:30–15:30, Fri 21:30–23:30 and Sat 19:15–21:15 / 21:30–23:30. Fee is "included with membership, else drop-in rate". | https://www.tpasc.ca/item/drop-volleyball-all-access-17 | confirmed | Change Tue to 15:30–17:30. |
| tpasc-adult-drop-in | Wed 20:00–22:00 "UTSC Student Drop-In" | UTSC students/members only and "not open to the public". This week it runs Mon 20:00–23:30, Tue 20:00–23:30, Wed 22:00–23:30 and Thu 16:00–20:00. | https://www.tpasc.ca/item/drop-volleyball-utsc | confirmed | Delete. It is not a public session and the times are wrong. |
| javelin-pakmen | Mon 20:00–22:00 Intermediate, "$10.50–12.29" | Javelin lists no Monday game at Pakmen in the Dec 3–8 week, but it does list Monday games elsewhere that week. Separately, Pakmen's own $20 night drop-in runs Mon Dec 21 and 28 (holiday extras). | https://www.javelinsportsinc.com/venues/pakmen-courts | likely | Delete the Javelin Monday session. |
| javelin-pakmen | Thu 22:00–23:59 "competitive", $10.50–12.29 | Thu 22:00–00:00 **High Recreational, $12.59**. Also Thu 20:00–22:00 High Rec $12.59 (Court 1) and Intermediate $12.59 (South Building). | same | likely | Set skill to intermediate (Javelin "High Rec" sits below its Intermediate), price $12.59. Add Thu 20:00–22:00. |
| javelin-pakmen | Fri 18:00–21:00 Intermediate, $10.50–12.29 | Fri **20:00–22:00** High Rec, double court (South Building), $12.59, and Fri **22:00–00:00** High Rec, $12.59. Nothing at 18:00. | same | likely | Replace with Fri 20:00–22:00 and 22:00–00:00 at $12.59. |
| javelin-pakmen | Sat 18:00–21:00 Intermediate, $12.29 | Sat 18:00–20:00 High Rec $12.59; 20:00–22:00 Intermediate $12.59 and Recreational (South) **$10.50**; 22:00–01:00 High Rec $12.59. Also **Sun 14:00–17:00** Recreational (South), **$14.69**. | same | likely | Split into 18:00–20:00 and 20:00–22:00 (plus late). Add the Sunday session. |
| javelin-pakmen (the price claim) | "$10.50–12.29" on 4 sessions | No Pakmen game costs $12.29. Observed prices are $10.50 (Recreational), **$12.59** (most High Rec and Intermediate) and $14.69 (3-hour Recreational). | same | likely | Use per-session prices. If you want one range, it is "$10.50–14.69". |
| javelin-pakmen | City is Mississauga, but the page `<meta description>` says "1775 Sismet Rd, Toronto" | Pakmen Courts is in Mississauga | the venue page itself | confirmed | Code: build the description from `venue.city`. |
| javelin-canoe-landing | Fri 18:30–21:30 Intermediate, $14.69 | Fri 18:00–20:00 Recreational **$9** and Intermediate **$10.89**. Fri 20:00–22:00 High Rec and Intermediate, $10.89. Sun 10:00–12:00 High Rec and Intermediate, $10.89. | https://www.javelinsportsinc.com/venues/canoe-landing-community-recreation-centre | likely | Replace with Fri 18:00–20:00 and 20:00–22:00 at $10.89 (the Recreational slot is $9). Add Sun 10:00–12:00. |
| javelin-eastdale | Thu 18:00–20:00 Intermediate, $10.00 | Eastdale CI is not among the 28 venues Javelin links from its Toronto page, and no Javelin listing mentions it. | https://www.javelinsportsinc.com/volleyball-dropin/toronto (venue list) | likely | Delete the session and unpublish the venue. |
| momentum-de-la-salle | Sun 20:00–22:00 competitive; Sat 16:30–18:30 women's intermediate; Sat 18:30–20:30 intermediate; "Drop-in fee" | Momentum's drop-in page lists **only The York School**, and its FAQ says adult programs run at TYS or TVC. "Salle" appears nowhere on Momentum's site today. An older search-index copy did show the two Saturday slots, so they existed once. Javelin lists De La Salle for a different organizer ("Midtown Runs"), Fri 21:00–23:00, $18. | https://momentumvolleyball.ca/adult-drop-in ; https://www.javelinsportsinc.com/venues/de-la-salle-college | likely | Delete all 3 Momentum sessions. Optionally add Fri 21:00–23:00 Midtown Runs (High Rec/Intermediate, $18, via Javelin), retitle the venue and change its website. |
| toronto-volleyball-centre | Tue 19:00–21:00 and Thu 19:00–21:00 "Momentum Drop-In" | Momentum runs only **leagues** at TVC ("Fall Leagues at Toronto Volleyball Centre"). It lists no TVC drop-in. TVC is The Hangar Sports & Events Centre, 75 Carl Hall Rd. The only public drop-in there is Javelin Tue 21:00–23:00 High Rec, $14.39. | https://momentumvolleyball.ca/schedule ; https://momentumvolleyball.ca/adult-leagues ; https://www.javelinsportsinc.com/venues/the-hangar | likely | Delete both Momentum sessions. Add Javelin Tue 21:00–23:00 at $14.39. Change the website link off the Momentum drop-in page. |
| momentum-kings-court | "Momentum Volleyball — Kings Court", 0 sessions | Momentum doesn't use Kings Court. Javelin runs there several times a week: Thu 21:00–23:00 Rec $10.69 and Int $12.59; Fri 21:00–23:00 Rec $10.69; Sun 10:00–12:00 Rec $12.59; Sun 20:00–22:00 High Rec $12.59; Mon 21:00–23:00 Int $12.59. Address is 1589 The Queensway, **Unit 4**. | https://www.javelinsportsinc.com/venues/kings-court-etobicoke | likely | Rename to "Kings Court – Etobicoke". Set website to the Javelin venue page and add those sessions, or unpublish. |
| momentum-york-school | Sat 15:00–17:00 Intermediate, Sat 17:00–19:00 competitive, "Drop-in fee" | Times and levels match. Price is **$11.49 + HST ($12.98)**. **Closed Dec 19, Dec 26 and Jan 2**. "As of January 16th, both programs are running from 5pm-7pm". | https://momentumvolleyball.ca/adult-drop-in | confirmed (minor) | Set cost to $12.98. Add the closures to notes (the model can't skip weeks). From Jan 16, change the 15:00 slot to 17:00–19:00. Venue website should be `/adult-drop-in`, not the homepage. |
| tmu | Mon 20:00–22:00 "Drop-In Scrimmages", competitive, **featured**, cost unknown. Website is the men's varsity team page. Notes say to email a named staff member. | The varsity page mentions no public drop-in or scrimmage. TMU Recreation runs drop-in volleyball through its app, at no extra cost to TMU students and members. **Drop-in programming resumes 2027-01-11** after the mid-year break, so nothing runs tonight. No public source for a Monday 20:00–22:00 competitive scrimmage was found. | https://tmubold.ca/sports/mens-volleyball ; https://www.torontomu.ca/recreation/schedules/drop-in-sports-schedule/ ; https://www.torontomu.ca/recreation/activities/volleyball/ | confirmed (paused now); unverifiable (the scrimmage itself) | Un-feature the session. Remove it, or at least set season_start 2027-01-11 and keep it unlisted until the organizer confirms. Change the website to https://www.torontomu.ca/recreation/schedules/drop-in-sports-schedule/ and say it is for TMU students/members. **Remove the individual's email from `notes`** (personal data shown publicly). |
| heydon-park-secondary-school | Tue and Fri 19:00–20:00 "Drop-In", free, no website, no notes | No public listing of any drop-in at 70 D'Arcy St was found. TDSB says the school is relocating to 529 Vaughan Rd, with sources giving Sept 2026 to Jan 2027, so the site is being handed over. | TDSB school page https://www.tdsb.on.ca/Find-your/Schools/schno/5710 and search results | unverifiable | Unpublish until there is a source. Added 2026-07-13 with no link. |
| marie-curtis-park | Address "20 Colonel Samuel Smith Park Dr" | That is a different park, Colonel Samuel Smith Park, about 1.5 km east. Marie Curtis Park is at **2 Forty Second St**, Etobicoke. The pin (43.5974, −79.543) is near the right park, so only the address text is wrong. | Wikipedia / City of Toronto park listings (via search) | likely | Change the address to "2 Forty Second St". |
| jam-polson-pier | Website https://toronto.jamsports.com/beachvolleyball | That URL now **301-redirects to the jamsports.com homepage**. The address, 176 Cherry St (JAM Sportsplex at Polson Pier), is corroborated by a 2026 event listing. | redirect observed; https://somo.social/e/pride-by-the-waterside-2026-620 | confirmed (link) | Update the link to JAM's current Toronto beach page. No sessions are listed, so seasonality is fine. |
| lithuania-park-grass-vb | Website https://www.meetup.com/high-park-sunday-grass-volleyball | Meetup says the group doesn't exist, and its name pointed at High Park, not Lithuania Park. | that URL | confirmed (dead link) | Remove the link. Unpublish unless another organizer source exists. |
| junction-pickup-volleyball | Grass, 221 Ryding Ave | Group exists and the address matches (Runnymede Park). Last event was 2025-10-13 and none are upcoming, so it has been idle for 14 months. | https://www.meetup.com/junction-pickup-volleyball/ | likely (inactive) | Keep the venue with no sessions or unpublish. Re-check in May. |
| off-limit-sports-woodbine | Beach, 1675 Lake Shore Blvd E | The site loads but no 2026 Woodbine beach league could be confirmed. The last visible listing is Spring 2025: leagues, not drop-in. | https://www.offlimitsports.com ; search | unverifiable | Leave with no sessions. Re-check in spring. |
| wind-rain-or-shine | Beach, 1695 Lake Shore Blvd E | The site is live (leagues, clinics, drop-ins in spring to fall) but publishes no address. | https://windrainorshine.com | unverifiable (address) | Leave as is. |
| Duplicate pins | `ashbridges-bay-ova` and `eds-beach-vb-meetup` share coordinates (43.6596, −79.312). `off-limit-sports-woodbine`, `toronto-sandsharks` and `wind-rain-or-shine` share 43.662, −79.303, and the first two share an address. | These are different organizers at the same public beach, so this is not a data error. | — | confirmed | Not a merge. Offset the pins slightly or cluster them so all three are clickable. |

## Verified as correct

**City venues.** All 42 `city-*` venue names and street addresses match the CKAN Locations resource, and every one is still in the current drop-in feed. These 54 city sessions match the feed's slot and dates for the rest of their season (source: CKAN `c99ec04f-4540-482c-9ee4-efb38774eab4`):

- Adam Beck (2)
- Birchmount (2)
- Carmine Stefano (1)
- Don Montgomery (2)
- Driftwood (2)
- Earl Bales (1)
- East Bayfront (2)
- Edithvale (1)
- Ellesmere (2)
- Ethennonnhawahstihnen' (2)
- Falstaff (1)
- Jenner Jean-Marie (1)
- Lawrence Heights (2)
- Matty Eckler (1)
- Mitchell Field (2)
- North Toronto Memorial (4; two have the season_end note above)
- One Yonge (4)
- Oriole (1)
- Parkdale (1)
- Parkway Forest (2)
- Regent Park (1)
- Rouge Valley (2)
- Seneca Village (2)
- St. Lawrence (2)
- Swansea (1)
- Thistletown (3: Sun, Wed, Thu)
- Trinity (2)
- Wallace Emerson (1)
- Warden Hilltop (2)
- Wellesley (2)

**Non-city sessions:**
- `javelin-pakmen` Fri 20:00–23:59 "Pakmen Night Drop-In", $20, intermediate to advanced. Matches https://www.shoppakmen.com/events/category/drop-ins/ (Fri 8:00 PM–11:59 PM, $20). Pakmen's general text says Fridays run "until 1:00 AM", so the end time is slightly inconsistent at source.
- `momentum-york-school` Sat 15:00–17:00 and 17:00–19:00. https://momentumvolleyball.ca/adult-drop-in (price and closures noted above).

**Non-city venues** (address and organizer confirmed; no in-season sessions, which is correct for December):
- `ashbridges-bay-ova`: OVA leagues, May to Sept. https://www.ashbridgesvolleyball.com/
- `eds-beach-vb-meetup`: active group at Ashbridges Bay, last event Oct 24. https://www.meetup.com/beach-vball/
- `toronto-sandsharks`: drop-in 2s at Ashbridges Bay / Woodbine, May to Sept. https://www.sandsharks.ca/
- `rendezviews-sand-court`: 229 Richmond St W, free for patio customers, summer only. https://rendezviews.ca/beach-volleyball
- `uoft-athletic-centre`: 55 Harbord St, members/students only. The winter Field House schedule starts **2027-01-10**: Tue/Wed 19:10–22:50, Thu 18:40–22:50, Fri 20:40–22:50, Sat/Sun 12:10–16:50, and some daytime slots. It is worth adding with season_start 2027-01-10 and season_end 2027-04-04, marked members/students only. https://kpe.utoronto.ca/sport-recreationrecreational-fitness-drop-sportsdrop-sports-activities/drop-volleyball
- `tpasc-adult-drop-in` (venue, 875 Morningside Ave). Its sessions are in the problem table. https://www.tpasc.ca/activities/volleyball
- `javelin-canoe-landing` (venue, 45 Fort York Blvd). https://www.javelinsportsinc.com/venues/canoe-landing-community-recreation-centre
- `javelin-pakmen` (venue, 1775 Sismet Rd, Mississauga). https://www.javelinsportsinc.com/venues/pakmen-courts
- `toronto-volleyball-centre` (venue, 75 Carl Hall Rd = The Hangar). https://momentumvolleyball.ca/adult-leagues
- Public parks with correct addresses and no sessions: `christie-pits-park` (750 Bloor St W), `greenwood-park` (150 Greenwood Ave), `high-park-south-fields` (1873 Bloor St W), `trinity-bellwoods-grass-vb` (790 Queen St W), `kew-balmy-beach`, `sunnyside-beach` (1755 Lake Shore Blvd W). There is no organizer source for these, so only the location was checked.

## What could not be verified, and why

- **Javelin schedules** come from the server-rendered listings on javelinsportsinc.com. Those cover only Dec 3–8, 2026; the page appears not to have been re-rendered since. Week-to-week changes after that are not visible without the Javelin app, so Javelin rows are rated "likely", not "confirmed".
- **TPASC** item pages show only the next few dates ("Show more" isn't in the HTML). Fees are not on the item pages, so the City rate card was used.
- **TMU's** actual drop-in timetable is published only in the TMU Recreation app and as an image, so the Monday scrimmage could not be confirmed or ruled out. It is clear that TMU drop-in is paused until Jan 11.
- **Heydon Park, Off Limit Sports (2026 season) and Wind Rain or Shine (address)**: no public source found.
- Whether the four CLAUDE.md suspect city venues were deleted or only set `approved=false` can't be told from the public site, since both give a 404.
