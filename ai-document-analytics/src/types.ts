/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum UserPlan {
  FREE = "FREE",
  PRO = "PRO"
}

export interface UserProfile {
  id: string;
  email: string;
  plan: UserPlan;
  usageCount: number;
}

export interface DocumentFile {
  id: string;
  userId: string;
  name: string;
  type: string;
  size: number;
  content?: string; // extracted text content
  createdAt: string;
}

export interface ChartDataPoint {
  label: string;
  value: number;
  category?: string;
}

export interface AnalyticsChart {
  type: "bar" | "line" | "pie";
  title: string;
  xAxisLabel: string;
  yAxisLabel: string;
  data: ChartDataPoint[];
}

export interface AnalysisResult {
  id: string;
  fileIds: string[];
  summary: string;
  insights: string[];
  recommendations: string[];
  charts: AnalyticsChart[];
  createdAt: string;
}

export interface ChatMessage {
  role: "user" | "model";
  text: string;
  timestamp: string;
}

export interface AnalysisChat {
  id: string;
  analysisId: string;
  messages: ChatMessage[];
  createdAt: string;
}
