import { candidateCodes, conflicting737Generations, sameFamily } from "./aircraft";
import { lookupAirframeType } from "./airframes";

export interface ResolvedType {
  typeCode: string;
  /** Present only when the variant couldn't be verified: all types the airframe might be. */
  candidates?: string[];
}

/**
 * Decides which catalog type a flight really is. The feed's model text is often generic (a neo can be reported as
 * plain "Airbus A320"), so the airframe lookup, by registration or Mode-S hex, normally takes precedence.
 * An NG/MAX conflict stays unverified because either source could be wrong.
 * Returns null when the type is unknown or the feed and airframe disagree about the aircraft family.
 */
export function resolveType(model: string | undefined, reg?: string, hex?: string): ResolvedType | null {
  const fromFeed = candidateCodes(model);
  const fromAirframe = lookupAirframeType(reg, hex);

  if (fromAirframe) {
    if (fromFeed.length && fromFeed.every((code) => conflicting737Generations(fromAirframe, code))) {
      return { typeCode: fromAirframe, candidates: [fromAirframe, ...fromFeed] };
    }
    if (!fromFeed.length || fromFeed.includes(fromAirframe) || sameFamily(fromAirframe, fromFeed[0])) {
      return { typeCode: fromAirframe };
    }
    return null;
  }
  if (!fromFeed.length) return null;
  if (fromFeed.length === 1) return { typeCode: fromFeed[0] };
  return { typeCode: fromFeed[0], candidates: fromFeed };
}
