import { hashString } from "./geo";

// SimBrief's XML-to-JSON conversion returns empty elements as {} and most numbers as strings.
function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";
}

function numeric(value: unknown) {
  const raw = text(value);
  const n = Number(raw);
  return raw && Number.isFinite(n) && n >= 0 ? n : null;
}

function utc(value: unknown) {
  const seconds = numeric(value);
  return seconds && seconds < 1e10 ? new Date(seconds * 1000).toISOString() : null;
}

function pdfLink(files: Record<string, unknown>) {
  const link = text(record(files.pdf).link);
  if (!link) return null;
  try {
    const url = new URL(link, text(files.directory) || "https://www.simbrief.com/ofp/flightplans/");
    const trusted = ["https://www.simbrief.com", "https://simbrief.com", "https://dispatch.simbrief.com"];
    return trusted.includes(url.origin) && !url.username && !url.password && /\.pdf$/i.test(url.pathname)
      ? url.href : null;
  } catch {
    return null;
  }
}

function airport(data: Record<string, unknown>) {
  return { icao: text(data.icao_code), name: text(data.name), runway: text(data.plan_rwy) };
}

export function parseBriefing(body: unknown) {
  const data = record(body);
  const fetchInfo = record(data.fetch);
  const status = text(fetchInfo.status);
  if (/unknown user|invalid user/i.test(status)) return { error: "account" } as const;
  if (/no (?:valid |saved |current )?(?:flight|ofp|plan)|(?:flight|ofp|plan).*not found/i.test(status)) {
    return { error: "missing" } as const;
  }
  const origin = airport(record(data.origin));
  const destination = airport(record(data.destination));
  if (!/^success/i.test(status) || !origin.icao || !destination.icao) return { error: "unavailable" } as const;

  const params = record(data.params);
  const general = record(data.general);
  const aircraft = record(data.aircraft);
  const times = record(data.times);
  const fuel = record(data.fuel);
  const weights = record(data.weights);
  const weather = record(data.weather);
  const blockSeconds = numeric(times.sched_block);
  const units = text(params.units).toLowerCase();
  const callsign = text(record(data.atc).callsign) || text(general.icao_airline) + text(general.flight_number);
  const departure = utc(times.sched_out);
  const route = text(general.route);
  const generated = utc(params.time_generated);
  // Only an opaque key is needed to store this plan's checklist locally.
  const key = hashString(JSON.stringify([
    text(fetchInfo.userid), text(params.request_id), generated, origin.icao, destination.icao, departure, callsign, route,
  ]));
  return {
    plan: {
      key,
      generated,
      origin,
      destination,
      alternate: text(record(data.alternate).icao_code),
      callsign,
      type: text(aircraft.icaocode),
      registration: text(aircraft.reg),
      departure,
      arrival: utc(times.sched_in),
      blockMinutes: blockSeconds === null ? null : Math.round(blockSeconds / 60),
      route,
      distance: numeric(general.route_distance),
      altitude: numeric(general.initial_altitude),
      costIndex: numeric(general.costindex),
      unit: /^kgs?$/.test(units) ? "kg" : /^lbs?$/.test(units) ? "lb" : "",
      blockFuel: numeric(fuel.plan_ramp),
      tripFuel: numeric(fuel.enroute_burn),
      reserve: numeric(fuel.reserve),
      zfw: numeric(weights.est_zfw),
      tow: numeric(weights.est_tow),
      passengers: numeric(weights.pax_count),
      metars: [text(weather.orig_metar), text(weather.dest_metar), text(weather.altn_metar)].filter(Boolean),
      pdf: pdfLink(record(data.files)),
    },
  };
}

export type Briefing = NonNullable<ReturnType<typeof parseBriefing>["plan"]>;
