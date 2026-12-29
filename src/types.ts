export type EmailLabel = 'spam' | 'ham';
export type QuarantineStatus = 'quarantined' | 'released';
export type AppView = 'scanner' | 'quarantine' | 'insights';

export interface FeatureContribution {
  term: string;
  count: number;
  impact: number;
  direction: EmailLabel;
}

export interface PredictResponse {
  label: EmailLabel;
  confidence: number;
  probabilities: Record<EmailLabel, number>;
  cleaned_text: string;
  token_count: number;
  matched_features: FeatureContribution[];
  quarantined: boolean;
  quarantine_id: string | null;
}

export interface BatchPredictItem extends PredictResponse {
  email_text: string;
}

export interface BatchPredictResponse {
  count: number;
  spam_count: number;
  ham_count: number;
  results: BatchPredictItem[];
}

export interface QuarantineItem {
  id: string;
  timestamp: string;
  label: EmailLabel;
  status: QuarantineStatus;
  email_text: string;
  confidence: number | null;
}

export interface QuarantineCounts {
  total: number;
  quarantined: number;
  released: number;
}

export interface QuarantineListResponse {
  items: QuarantineItem[];
  counts: QuarantineCounts;
}

export interface ClassMetrics {
  precision: number;
  recall: number;
  f1: number;
  support: number;
}

export interface TopFeature {
  term: string;
  weight: number;
}

export interface StatsResponse {
  model: {
    algorithm: string;
    alpha: number;
    vectorizer: string;
    ngram_range: [number, number];
    vocab_size: number;
    classes: EmailLabel[];
  };
  dataset: {
    total_emails: number;
    unique_emails: number;
    spam_count: number;
    ham_count: number;
    test_size: number;
  };
  metrics: {
    accuracy: number;
    spam: ClassMetrics;
    ham: ClassMetrics;
  };
  confusion_matrix: {
    labels: EmailLabel[];
    matrix: number[][];
  };
  top_features: {
    spam: TopFeature[];
    ham: TopFeature[];
  };
  quarantine: QuarantineCounts;
}

export interface HealthResponse {
  status: string;
  model: string;
  vocab_size: number;
}
