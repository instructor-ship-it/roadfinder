// Picks banner alerts for the SWMS builder's work activities.
//
// Every alert in the library has a hazard type (alert.tc_relevance.subcategory) set by a person
// when it was filed (see .ai-context/banner-alert-workflow.md). Activities list the hazard types
// that apply to them (alertHazardTypes in public/data/swms-data.json), which is far more precise
// than searching alert titles for words like "road" or "truck".

export interface SwmsAlertDoc {
  filename: string;
  folder: string;
  linked_grey_banner?: string | null;
  linked_red_banner?: string | null;
  alert: {
    eqsafe_number?: number | null;
    incident_number?: string | null;
    banner_colour: string;
    short_description: string;
    work_activity?: string | null;
    key_details?: string[];
    contributing_factors?: string[];
    corrective_actions?: string[];
    potential_consequence?: string | null;
    actual_consequence?: string | null;
    date_of_incident: string;
    is_lti?: boolean;
    tc_relevance?: { classification: string; subcategory: string; reasoning?: string };
  };
}

export interface AlertMatchRules {
  /** Hazard types (tc_relevance.subcategory) whose alerts apply to the activity. */
  alertHazardTypes?: string[];
  /** For a hazard type listed here, only alerts whose text mentions one of these words apply. */
  alertMentions?: Record<string, string[]>;
  /** Old word matching, used only when an activity has no alertHazardTypes list at all. */
  alertActivityMatches?: string[];
  keywords?: string[];
}

/** One incident, with the Grey final's findings when there is one. */
export interface SwmsIncident {
  /** EQ#12345 or INC-0123 */
  ref: string;
  /** Red/Amber/Grey of the alert shown (the Grey final when issued) */
  colour: string;
  date: string;
  title: string;
  hazardType: string | null;
  potentialConsequence: string | null;
  isLti: boolean;
  contributingFactors: string[];
  correctiveActions: string[];
  /** Grey final issued */
  final: boolean;
  /** Text searched by alertMentions */
  text: string;
}

const refOf = (a: SwmsAlertDoc['alert']): string =>
  a.eqsafe_number ? `EQ#${a.eqsafe_number}` : a.incident_number || 'Notice';

/**
 * One entry per incident. A Red/Amber preliminary whose Grey final is in the library is folded
 * into the Grey, so the same incident is never listed twice. Advice notices (no hazard type and
 * not Red/Amber/Grey) are left out.
 */
export function toIncidents(docs: SwmsAlertDoc[]): SwmsIncident[] {
  const byFile = new Map(docs.map((d) => [d.filename, d]));
  const out: SwmsIncident[] = [];
  for (const d of docs) {
    if (!['red', 'amber', 'grey'].includes(d.folder)) continue;
    if (d.folder !== 'grey' && d.linked_grey_banner && byFile.has(d.linked_grey_banner)) continue;
    const a = d.alert;
    const red = d.linked_red_banner ? byFile.get(d.linked_red_banner) : undefined;
    const details = [...(a.key_details ?? []), ...(red?.alert.key_details ?? [])];
    out.push({
      ref: refOf(a),
      colour: a.banner_colour,
      date: a.date_of_incident || red?.alert.date_of_incident || '',
      title: a.short_description,
      hazardType: a.tc_relevance?.subcategory ?? red?.alert.tc_relevance?.subcategory ?? null,
      potentialConsequence: a.potential_consequence || red?.alert.potential_consequence || null,
      isLti: Boolean(a.is_lti || red?.alert.is_lti),
      contributingFactors: a.contributing_factors ?? [],
      correctiveActions: a.corrective_actions ?? [],
      final: d.folder === 'grey',
      text: [
        a.short_description,
        a.work_activity ?? '',
        ...details,
        ...(a.contributing_factors ?? []),
      ]
        .join(' ')
        .toLowerCase(),
    });
  }
  return out.sort((x, y) => (y.date || '').localeCompare(x.date || ''));
}

/** Incidents that apply to one activity, newest first. */
export function incidentsForActivity(
  rules: AlertMatchRules,
  incidents: SwmsIncident[]
): SwmsIncident[] {
  // An empty list means "no alert in the library fits"; only a missing list falls back to words
  const types = rules.alertHazardTypes;
  if (types) {
    return incidents.filter((inc) => {
      if (!inc.hazardType || !types.includes(inc.hazardType)) return false;
      const words = rules.alertMentions?.[inc.hazardType];
      return !words || words.some((w) => inc.text.includes(w.toLowerCase()));
    });
  }
  // Fallback for an activity without hazard types: the old title/keyword search.
  const words = [...(rules.alertActivityMatches ?? []), ...(rules.keywords ?? [])].map((w) =>
    w.toLowerCase()
  );
  if (words.length === 0) return [];
  return incidents.filter((inc) => words.some((w) => inc.title.toLowerCase().includes(w)));
}

/** Incidents for several activities, each once, newest first. */
export function incidentsForActivities(
  rulesList: AlertMatchRules[],
  incidents: SwmsIncident[]
): SwmsIncident[] {
  const seen = new Set<string>();
  const out: SwmsIncident[] = [];
  for (const rules of rulesList) {
    for (const inc of incidentsForActivity(rules, incidents)) {
      const key = `${inc.ref}|${inc.date}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(inc);
    }
  }
  return out.sort((x, y) => (y.date || '').localeCompare(x.date || ''));
}

/** Plain-language names for the hazard types, as used in the hazard profiles. */
export const HAZARD_TYPE_LABELS: Record<string, string> = {
  tm_breach: 'Within 1.2 m of traffic, or wrong/no TGS',
  mop_breach: 'Drivers running or hitting the setup',
  tm_setup: 'Setting up or packing up',
  tc_injured: 'TC injured on duty',
  tc_equipment: 'TC vehicles',
  construction: 'Mobile plant and lifting',
  mechanical: 'Vehicle and plant maintenance',
  manual_handling: 'Manual handling',
  road_furniture: 'Signs and road furniture',
  equipment_tool: 'Tools and equipment',
  slip_trip: 'Slips and trips',
  utility_strike: 'Underground and overhead services',
  environmental: 'Heat and animals',
  journey: 'Driving to and from site',
  vehicle_incident: 'Vehicle incidents',
  fitness_for_duty: 'Fatigue and fitness',
  security: 'Security',
};
