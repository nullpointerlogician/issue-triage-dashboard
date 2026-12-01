export interface Issue {
  number: number;
  title: string;
  state: string;
  created_at: string;
  updated_at: string;
  author: string | null;
  assignee: string | null;
  labels: string[];
  url: string;
  html_url: string;
  body: string;
  body_fetched: number;
  merge_proximity: MergeProximity;
}

export interface IssuePRLink {
  issue_number: number;
  pr_number: number;
  pr_title: string;
  pr_html_url: string;
  pr_url: string;
  state: string;
  html_url: string;
  link_type: string;
  compliance: ComplianceScore;
  reviews_count: number;
  comments: number;
  additions: number;
  deletions: number;
  changed_files: number;
  author: string;
}

export interface PRDetail {
  number: number;
  title: string;
  state: string;
  created_at: string;
  updated_at: string;
  merged_at: string | null;
  author: string | null;
  reviews: Review[];
  comments: number;
  additions: number;
  deletions: number;
  changed_files: number;
  body: string;
  url: string;
  html_url: string;
}

export interface Review {
  author: { login: string } | null;
  state: string;
  body: string;
}

export interface TriageDecision {
  verdict: string;
  reason: string;
  confidence: string;
  estimated_hours: number | null;
  complexity: string | null;
  prerequisites: string[];
  decided_at: string;
}

export interface MergeProximity {
  score: number;
  factors: string[];
}

export interface ComplianceScore {
  score: number;
  factors: string[];
}

export interface DashboardData {
  issues: Issue[];
  links: IssuePRLink[];
  triage: Record<number, TriageDecision>;
  removed_issues: Array<{
    issue_number: number;
    reason: string;
    removed_at: string;
  }>;
  exported_at: string;
}
