import type {
  BhopalLocality,
  Grievance,
  RepeatCluster,
  RootCauseType,
  SystemSettings,
} from "../types/grievance";

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "near",
  "into",
  "over",
  "that",
  "this",
  "have",
  "been",
  "days",
  "day",
  "every",
  "after",
  "during",
  "past",
  "since",
  "also",
  "very",
  "some",
  "across",
  "along",
  "behind",
  "outside",
  "causing",
  "repeated",
  "bhopal",
  "colony",
  "road",
  "sector",
  "ward",
  "area",
]);

const SYNONYMS: Record<string, string> = {
  leakage: "leak",
  leaking: "leak",
  leaks: "leak",
  seepage: "leak",
  burst: "leak",
  pipeline: "pipe",
  pipes: "pipe",
  main: "pipe",
  potholes: "pothole",
  crater: "pothole",
  craters: "pothole",
  washout: "damage",
  washed: "damage",
  damaged: "damage",
  peeling: "damage",
  drainage: "drain",
  drains: "drain",
  culvert: "drain",
  nallah: "drain",
  clogged: "blocked",
  choked: "blocked",
  overflowing: "overflow",
  tripping: "trip",
  trips: "trip",
  outage: "powercut",
  outages: "powercut",
  fluctuation: "voltage",
  garbage: "waste",
  trash: "waste",
  dumping: "waste",
  streetlights: "streetlight",
  lights: "streetlight",
  dark: "streetlight",
  muddy: "contaminated",
  turbid: "contaminated",
  yellowish: "contaminated",
  trickle: "pressure",
};

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .map((t) => SYNONYMS[t] ?? t)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
}

/**
 * Computes semantic + spatial + categorical similarity between two grievances [0..1]
 */
export function computeGrievanceSimilarity(a: Grievance, b: Grievance): number {
  if (a.id === b.id) return 1;

  const tokensA = new Set(
    tokenize(`${a.description} ${a.subcategory} ${a.suspectedRootCause ?? ""}`)
  );
  const tokensB = new Set(
    tokenize(`${b.description} ${b.subcategory} ${b.suspectedRootCause ?? ""}`)
  );

  let intersection = 0;
  tokensA.forEach((t) => {
    if (tokensB.has(t)) intersection += 1;
  });
  const union = tokensA.size + tokensB.size - intersection;
  const textJaccard = union > 0 ? intersection / union : 0;

  // Categorical and spatial signals
  const sameLocality = a.location === b.location ? 0.28 : 0;
  const sameCategory = a.category === b.category ? 0.22 : 0;
  const sameSubcategory = a.subcategory === b.subcategory ? 0.14 : 0;
  const explicitLink =
    a.previousComplaintRef === b.id || b.previousComplaintRef === a.id ? 0.25 : 0;

  const score = textJaccard * 0.55 + sameLocality + sameCategory + sameSubcategory + explicitLink;
  return Math.min(1, Number(score.toFixed(3)));
}

export function findSimilarGrievances(
  target: Grievance,
  allGrievances: Grievance[],
  minScore = 0.26,
  limit = 12
): { grievance: Grievance; score: number }[] {
  return allGrievances
    .filter((g) => g.id !== target.id)
    .map((g) => ({
      grievance: g,
      score: computeGrievanceSimilarity(target, g),
    }))
    .filter((item) => item.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

function inferClusterNarrative(
  location: BhopalLocality,
  category: Grievance["category"],
  complaints: Grievance[]
): {
  title: string;
  rootCause: string;
  rootCauseType: RootCauseType;
  intervention: string;
} {
  const textBlob = complaints
    .map((c) => `${c.subcategory} ${c.description} ${c.suspectedRootCause ?? ""}`)
    .join(" ")
    .toLowerCase();

  if (category === "Water Supply" || textBlob.includes("pipe") || textBlob.includes("leak")) {
    return {
      title: `Water Supply & Pipeline Failure — ${location}`,
      rootCause:
        "Suspected aging underground cast-iron distribution pipeline unable to sustain morning surge pressure; temporary clamp patches repeatedly failing.",
      rootCauseType: "Infrastructure",
      intervention:
        "Conduct acoustic leak detection & pressure-zone audit, replace corroded pipeline stretch, and enforce 30-day recurrence monitoring.",
    };
  }
  if (category === "Road Damage" || textBlob.includes("pothole") || textBlob.includes("drain")) {
    return {
      title: `Recurring Road Damage & Drainage Failure — ${location}`,
      rootCause:
        "Blocked roadside stormwater culverts causing subgrade water saturation and rapid stripping of temporary cold-mix asphalt repairs.",
      rootCauseType: "Infrastructure",
      intervention:
        "Desilt stormwater culverts first, excavate saturated sub-base, and execute hot-mix resurfacing with quality compaction verification.",
    };
  }
  if (textBlob.includes("streetlight") || textBlob.includes("lamp")) {
    return {
      title: `Streetlight Feeder & Maintenance Failure — ${location}`,
      rootCause:
        "Faulty astronomical timer switches, moisture ingress in feeder cables, and lack of scheduled night-patrol preventive inspection.",
      rootCauseType: "Operational",
      intervention:
        "Audit streetlight feeder pillars, replace defective timer contactors, and establish weekly preventive night-patrol checks.",
    };
  }
  if (category === "Electricity" || textBlob.includes("transformer") || textBlob.includes("voltage")) {
    return {
      title: `Transformer Overload & Voltage Instability — ${location}`,
      rootCause:
        "Peak commercial power demand exceeding rated 315kVA distribution transformer capacity with unbalanced phase loading.",
      rootCauseType: "Infrastructure",
      intervention:
        "Perform thermal & phase-load audit, rebalance phases immediately, and commission auxiliary transformer capacity.",
    };
  }
  if (category === "Sanitation" || textBlob.includes("waste") || textBlob.includes("garbage")) {
    return {
      title: `Waste Collection Scheduling & Bin Overflow — ${location}`,
      rootCause:
        "Overloaded collection beat schedules and 72-hour secondary bin clearance intervals causing chronic missed pickups.",
      rootCauseType: "Operational",
      intervention:
        "Split overloaded collection routes, assign dedicated morning backup tipper, and enforce GPS route verification.",
    };
  }
  return {
    title: `Recurring ${category} Cluster — ${location}`,
    rootCause:
      "Repeated service interruptions and unresolved field handoffs across consecutive citizen tickets.",
    rootCauseType: "Administrative",
    intervention:
      "Conduct joint departmental field verification and implement root-cause corrective SOP.",
  };
}

/**
 * Groups grievances into dynamic Repeat Complaint Clusters with computed Risk Score (0-100).
 */
export function detectRepeatClusters(
  grievances: Grievance[],
  settings?: SystemSettings
): RepeatCluster[] {
  const windowDays = settings?.clusterWindowDays ?? 30;
  const referenceNow = new Date("2026-11-30T23:59:59Z").getTime();

  // Group by locality + dominant failure theme (Water/Leak, Road/Drain, Transformer, Streetlight, Sanitation)
  const buckets = new Map<string, Grievance[]>();

  for (const g of grievances) {
    const submittedMs = new Date(g.submittedAt).getTime();
    const ageDays = Math.max(0, (referenceNow - submittedMs) / (1000 * 60 * 60 * 24));
    if (ageDays > windowDays + 5) continue;

    const lower = `${g.category} ${g.subcategory} ${g.description}`.toLowerCase();
    let theme: string = g.category;
    if (lower.includes("streetlight")) {
      theme = "Streetlight Outage";
    } else if (g.category === "Public Services" && g.location === "Arera Colony") {
      theme = "Water Supply";
    } else if (g.category === "Public Services" && g.location === "Kolar Road") {
      theme = "Road Damage";
    } else if (g.category === "Public Services" && g.location === "Shahpura") {
      theme = "Sanitation";
    }

    const key = `${g.location}::${theme}`;
    const existing = buckets.get(key) ?? [];
    existing.push(g);
    buckets.set(key, existing);
  }

  const clusters: RepeatCluster[] = [];

  buckets.forEach((items, key) => {
    if (items.length < 3) return; // Require at least 3 related complaints to form a systemic cluster

    const sorted = [...items].sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
    const [location, theme] = key.split("::") as [BhopalLocality, string];

    // Calculate average inter-complaint gap
    let totalGap = 0;
    for (let i = 1; i < sorted.length; i++) {
      const diff =
        (new Date(sorted[i].submittedAt).getTime() -
          new Date(sorted[i - 1].submittedAt).getTime()) /
        (1000 * 60 * 60 * 24);
      totalGap += Math.max(0.5, diff);
    }
    const meanGapDays = sorted.length > 1 ? Number((totalGap / (sorted.length - 1)).toFixed(1)) : 0;

    const reopenedCount = sorted.filter((c) => c.status === "Reopened").length;
    const unresolvedCount = sorted.filter((c) => c.status !== "Resolved").length;
    const criticalCount = sorted.filter(
      (c) => c.priority === "Critical" || c.priority === "High"
    ).length;

    const reopenedRatio = Number((reopenedCount / sorted.length).toFixed(2));
    const unresolvedRatio = unresolvedCount / sorted.length;

    // Risk score formula (0-100) weighted by volume, frequency, reopened history, unresolved load, severity
    const volumePts = Math.min(35, sorted.length * 3.5);
    const frequencyPts = meanGapDays > 0 ? Math.min(20, Math.max(4, 24 - meanGapDays * 2.5)) : 10;
    const reopenedPts = Math.min(20, reopenedRatio * 55);
    const unresolvedPts = Math.min(15, unresolvedRatio * 18);
    const severityPts = Math.min(10, (criticalCount / sorted.length) * 10);

    const riskScore = Math.min(
      98,
      Math.round(volumePts + frequencyPts + reopenedPts + unresolvedPts + severityPts)
    );

    const riskLevel: RepeatCluster["riskLevel"] =
      riskScore >= 80
        ? "Critical"
        : riskScore >= 65
        ? "High"
        : riskScore >= 45
        ? "Moderate"
        : "Low";

    const dominantCategory = sorted[0].category;
    const dominantDept = sorted[0].department;
    const narrative = inferClusterNarrative(location, dominantCategory, sorted);
    const finalTitle =
      theme === "Streetlight Outage"
        ? `Streetlight Feeder & Maintenance Failure — ${location}`
        : narrative.title;

    // Build 4-week timeline counts
    const timelineBuckets = [
      { label: "Wk 1 (Nov 1–7)", count: 0 },
      { label: "Wk 2 (Nov 8–14)", count: 0 },
      { label: "Wk 3 (Nov 15–21)", count: 0 },
      { label: "Wk 4 (Nov 22–30)", count: 0 },
    ];
    for (const c of sorted) {
      const day = Number(c.submittedAt.split("-")[2] ?? 15);
      if (day <= 7) timelineBuckets[0].count += 1;
      else if (day <= 14) timelineBuckets[1].count += 1;
      else if (day <= 21) timelineBuckets[2].count += 1;
      else timelineBuckets[3].count += 1;
    }

    clusters.push({
      id: `CLU-${location.toUpperCase().replace(/\s+/g, "-")}-${theme
        .toUpperCase()
        .replace(/[^A-Z]/g, "")
        .slice(0, 5)}`,
      title: finalTitle,
      category: dominantCategory,
      location,
      department: dominantDept,
      complaintIds: sorted.map((c) => c.id),
      complaints: sorted,
      periodLabel: `Last ${windowDays} days`,
      meanGapDays,
      reopenedRatio,
      riskScore,
      riskLevel,
      commonRootCause: narrative.rootCause,
      rootCauseType: narrative.rootCauseType,
      recommendedIntervention: narrative.intervention,
      timelineCounts: timelineBuckets,
    });
  });

  return clusters.sort((a, b) => b.riskScore - a.riskScore);
}
