export type GrievanceCategory =
  | "Water Supply"
  | "Road Damage"
  | "Electricity"
  | "Sanitation"
  | "Public Services"
  | "Other";

export type DepartmentName =
  | "Municipal Corporation"
  | "Water Supply"
  | "Electricity"
  | "Public Health"
  | "Roads & Infrastructure"
  | "Sanitation";

export type GrievancePriority = "Low" | "Medium" | "High" | "Critical";

export type GrievanceStatus = "Pending" | "In Progress" | "Resolved" | "Reopened";

export type RootCauseType =
  | "Infrastructure"
  | "Operational"
  | "Administrative"
  | "Policy"
  | "Resource";

export type BhopalLocality =
  | "Arera Colony"
  | "MP Nagar"
  | "Kolar Road"
  | "BHEL"
  | "Shahpura"
  | "TT Nagar"
  | "New Market"
  | "Hoshangabad Road";

export interface GrievanceNote {
  id: string;
  author: string;
  timestamp: string;
  text: string;
  type: "status_change" | "field_note" | "resolution";
}

export interface Grievance {
  id: string;
  citizenName: string;
  citizenContact: string;
  description: string;
  category: GrievanceCategory;
  subcategory: string;
  location: BhopalLocality;
  ward: string;
  addressDetail: string;
  lat: number;
  lng: number;
  department: DepartmentName;
  submittedAt: string; // ISO date string YYYY-MM-DD
  resolvedAt?: string;
  priority: GrievancePriority;
  status: GrievanceStatus;
  previousComplaintRef?: string;
  resolutionDetails?: string;
  suspectedRootCause?: string;
  slaHours: number;
  resolutionHours?: number;
  notes: GrievanceNote[];
  isSimulatedDemo: true;
}

export interface GeminiAnalysisResult {
  complaint_summary: string;
  category: string;
  department: string;
  severity: GrievancePriority;
  root_cause: string;
  root_cause_type: RootCauseType;
  similar_complaints: string[];
  repeat_risk: "Low" | "Medium" | "High";
  evidence: string[];
  corrective_actions: string[];
  preventive_actions: string[];
  verification_required: boolean;
  confidence: number;
}

export interface StoredAIAnalysis {
  targetId: string; // grievance id or cluster id
  targetType: "grievance" | "cluster";
  analyzedAt: string;
  source: "gemini" | "deterministic_fallback";
  modelLabel: string;
  result: GeminiAnalysisResult;
}

export interface QuickInsightResult {
  grievanceId: string;
  oneSentenceSummary: string;
  assessedSeverity: GrievancePriority;
  primaryRiskFactor: string;
  source: "gemini" | "deterministic_fallback";
  modelLabel: string;
  generatedAt: string;
}

export interface RepeatCluster {
  id: string;
  title: string;
  category: GrievanceCategory;
  location: BhopalLocality;
  department: DepartmentName;
  complaintIds: string[];
  complaints: Grievance[];
  periodLabel: string;
  meanGapDays: number;
  reopenedRatio: number;
  riskScore: number; // 0-100
  riskLevel: "Critical" | "High" | "Moderate" | "Low";
  commonRootCause: string;
  rootCauseType: RootCauseType;
  recommendedIntervention: string;
  timelineCounts: { label: string; count: number }[];
}

export type ActionPlanStatus =
  | "Proposed"
  | "Field Inspection"
  | "In Execution"
  | "Monitoring (30-Day)"
  | "Verified & Closed";

export interface ActionStep {
  id: string;
  label: string;
  completed: boolean;
}

export interface PreventiveActionPlan {
  id: string;
  problemTitle: string;
  location: BhopalLocality | "Citywide";
  category: GrievanceCategory;
  supportingComplaintIds: string[];
  supportingEvidence: string;
  rootCauseHypothesis: string;
  rootCauseType: RootCauseType;
  recommendedIntervention: string;
  steps: ActionStep[];
  responsibleDepartment: DepartmentName;
  priority: GrievancePriority;
  suggestedDeadline: string;
  expectedOutcome: string;
  verificationMethod: string;
  status: ActionPlanStatus;
  createdAt: string;
  updatedAt: string;
  baselineWeeklyComplaints: number;
  postInterventionWeeklyComplaints: number;
}

export interface SystemSettings {
  slaCriticalHours: number;
  slaHighHours: number;
  slaMediumHours: number;
  slaLowHours: number;
  clusterSimilarityThreshold: number; // 0.15 - 0.65
  clusterWindowDays: number;
  preferOfflineFallback: boolean;
}

export type ActiveNavSection =
  | "overview"
  | "grievances"
  | "ai-analysis"
  | "repeat-intelligence"
  | "geographic"
  | "departments"
  | "preventive-actions"
  | "reports"
  | "settings";

export type DateRangeFilter = "7d" | "30d" | "90d" | "all";
