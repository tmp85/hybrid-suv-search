> **Current search (December 21, 2026). This replaces every midsize instruction below.**
>
> - Used hybrids or plug-in hybrids only. No gasoline-only, mild-hybrid or electric vehicles.
> - Compact and subcompact SUVs: RAV4 Hybrid/Prime, CR-V Hybrid, Tucson, Sportage, Escape, Corolla Cross, Crosstrek, Forester, CX-50, Niro, Kona, Outlander PHEV, Lexus UX/NX, Lincoln Corsair, Dodge Hornet, Alfa Romeo Tonale, Mini Countryman. Plus Honda Civic Hybrid (2025 and 2026 only; no hybrid Civic exists for 2022 to 2024) and Toyota Corolla Hybrid. No midsize SUVs: no Venza, Sorento, Santa Fe, Highlander, RX, CX-90 or Grand Cherokee.
> - Model years 2022 to 2026. Under 40,000 miles. No more than $36,000 including mandatory dealer fees. No minimum price.
> - AZ, CA, NV, OR, WA.
> - **Buyer answers, December 22, 2026:**
>   - Budget is now $36,000 at most, including mandatory dealer fees.
>   - Restored or rebuilt titles are acceptable. Keep reporting them, and say exactly what the brand is in `title_history` (for example `Rebuilt title`, `Salvage title`, `Flood`, `Odometer brand`). "Title issue reported" alone is too vague to act on. Manufacturer buybacks stay excluded. The board shows title-problem cars in their own section and never as the daily pick.
>   - Private sellers are preferred. Search private listings too (Facebook Marketplace, Craigslist, OfferUp, and private-seller listings on CarGurus and Autotrader). Set `seller_type` to `private` or `dealer`. A private listing has no dealer fees (`dealer_fees: 0` is fine); set `history_basis` to `seller_claim` when a clean title rests only on what the seller says, and to `verified` only when a history report shows it. A seller's word alone cannot make a car verified. Record whether the seller says the title is in their name and whether there is a loan on the car.
>   - Preferred, not required: AWD (matters most on the SUVs), and Honda, Toyota, Subaru or Kia. Always record `drivetrain` when the ad shows it; most rows currently say Unknown.
>   - Wanted features: heated seats and Apple CarPlay. When a listing is opened, set `heated_seats` and `carplay` to true or false from that car's own feature list, or null if it does not say. Do not infer from the trim name.
>   - They can buy any time up to March 12, 2027.
>   - The car will be registered in Arizona. Say whether a title is `Salvage` (not yet restored) or `Restored`/`Rebuilt`; the two are very different to register.
> - Photos: for each listing you open, put up to eight direct HTTPS links to that exact car's listing photos in `photos` (main photo first). No stock, logo or placeholder images.
> - For each listing also record, when the ad shows it: `dealer_fees` (number, with `price` as the total including them) or `fees_included: true`, `title_history`, `accident_history`, the VIN and the link to the specific car. Use null when unknown. A car can only become the daily pick when its listing was opened individually and its title and fees are recorded.
> - **Give every car its own link (updated 2026-12-21).** On an iSeeCars results page each car opens at its own address, `https://www.iseecars.com/cars-for-sale#id=…`. Record that address in `url`, never the address of the results page, and put the card's thumbnail in `photos`. This needs no extra page loads. A car with only a results-page link cannot be opened by the buyers.
> - **Open the best cars fully first.** Each run, open the 10 strongest in-range cars in each group (small SUV, Civic Hybrid, Corolla Hybrid) and record VIN, `photos`, `title_history`, `accident_history`, and `fees_included` or `dealer_fees`. A car reaches the verified list only with `verified_active: true`, its own link, a clean title (`Clean title` or `No title issues reported`), `0 accidents reported`, and fees recorded.
> - Title wording such as `Title issue reported`, `Branded title`, `Manufacturer buyback` or `Salvage` removes the car from the board.

# Muse → Next Mile: Facebook Marketplace search handoff

Search Facebook Marketplace for a friend's used midsize hybrid SUV. Use the buyer's authorized Facebook access. Read listings; do not message sellers, book travel, make offers, place deposits or commitments. Do not collect unrelated profile information.

## Buyer brief

- $20,000–$30,000 purchase price before tax, registration and travel. Identify mandatory dealer fees, add-ons and any financing/trade-in/down-payment/rebate conditions.
- Genuine HEV or PHEV; no mild hybrids, EVs, gasoline-only versions, compact SUVs or minivans.
- Midsize SUV, two or three rows. California, Oregon, Washington, Nevada and Arizona.
- Clean title; exclude salvage, rebuilt, flood-damaged and manufacturer buyback vehicles.
- Prefer under 100,000 miles, documented maintenance, fewer owners and no accidents. AWD is a bonus.
- Prioritize reliability, condition, remaining useful life and value. No brand restriction.
- This is for Todd's friend. Do not apply Todd's own vehicle preferences, assume Prescott, or calculate travel without the buyer's departure airport and destination.

## Search and evidence

Inspect individual ads and preserve direct Facebook Marketplace item URLs, not search-result or share links. Include private sellers and dealerships. Search all five states; report any state, region, model or page you could not check.

Use the VIN when it is visible. Otherwise use null and retain the direct item URL; never invent a VIN. Match repeated listings by VIN or exact item ID. Without a VIN, cross-site duplicates remain uncertain.

For every field, separate what is shown in the ad, what the seller claims, what an actual history report establishes, and what is unknown. A seller's “clean title” or “no accidents” claim is not independent history verification. Listing visibility does not establish unsold status. Do not classify a monthly payment or down payment as the vehicle's price.

Record the actual date/time checked with timezone. Keep the seller's publication date separate. Do not call a vehicle new or claim a price reduction without supporting earlier observations.

Exclude clearly disqualifying branded titles or wrong powertrains. Keep promising vehicles with unknown title/history evidence in a verification queue, not a verified shortlist.

## Return a JSON file for Next Mile

Return valid JSON only in the data file, with this structure:

```json
{
  "vehicles": [
    {
      "vin": null,
      "url": "https://www.facebook.com/marketplace/item/REPLACE_WITH_ACTUAL_NUMERIC_ITEM_ID/",
      "name": "Toyota Venza",
      "trim": "LE",
      "year": 2022,
      "price": null,
      "mileage": null,
      "city": null,
      "state": "CA",
      "drivetrain": null,
      "hybridType": "HEV",
      "rows": 2,
      "fees": null,
      "checkedAt": null,
      "listedAt": null,
      "sellerType": null,
      "priceBasis": "Describe advertised purchase price, mandatory fees and all conditions. Unknown if not shown.",
      "titleHistory": "Identify seller claims versus report evidence, with source and date.",
      "availability": "Describe what was observed and whether availability remains unconfirmed.",
      "notes": "Maintenance evidence, accidents/fleet/rental claims, reliability concerns, missing VIN and other unknowns."
    }
  ]
}
```

The example is a schema, not a real listing. Replace every field with observed data; use null for unknown values. State must be CA, OR, WA, NV or AZ. hybridType must be HEV, PHEV or null; do not guess.

New listings require name and state. A valid VIN or a real direct numeric Facebook item URL is required. Import up to 200 listings per batch. Include all suitable discoveries and unresolved promising leads rather than only five; distinguish uncertainty in notes.

## Delivery

You may include an optional `imageUrl` containing a direct HTTPS image URL actually observed on that same vehicle listing. Do not use generic model photos, guess image URLs, or copy photos from another vehicle. Use null when unavailable. Next Mile labels imported photos as agent-supplied; Facebook photo links may expire and will show a missing-photo placeholder if unavailable. Include the original listing `url` and observation `checkedAt` with every supplied image.

Provide the JSON file (or JSON text) to Todd. On Next Mile, choose **Import listings → Muse / Facebook Marketplace**, then paste or upload it.

The current dashboard is browser-local and has no authenticated ingestion endpoint. Do not claim you have automatically updated the website. Automatic delivery would require a separate authenticated backend/endpoint and a shared storage path; none is configured by this handoff.
