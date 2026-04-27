/*
 * SPDX-FileCopyrightText: 2026 SAP Spartacus team <spartacus-team@sap.com>
 *
 * SPDX-License-Identifier: Apache-2.0
 */

/** A single part of an agent message — currently only 'text' is used. */
export interface AgentMessagePart {
  kind: 'text' | string;
  text: string;
}

/** One artifact produced by the agent task. */
export interface AgentArtifact {
  artifactId: string;
  name: string;
  parts: AgentMessagePart[];
}

/** A message entry in the task history. */
export interface AgentHistoryMessage {
  contextId: string;
  kind: 'message' | string;
  messageId: string;
  metadata?: Record<string, unknown>;
  parts: AgentMessagePart[];
  role: 'user' | 'agent';
  taskId: string;
}

/** Status of the agent task. */
export interface AgentTaskStatus {
  state: 'completed' | 'failed' | 'running' | string;
  timestamp: string;
}

/** The `result` object inside the JSON-RPC envelope. */
export interface AgentTaskResult {
  artifacts: AgentArtifact[];
  contextId: string;
  history: AgentHistoryMessage[];
  id: string;
  kind: 'task' | string;
  status: AgentTaskStatus;
}

/** The full A2A JSON-RPC 2.0 response envelope from the Kyma agent. */
export interface A2AResponse {
  id: string;
  jsonrpc: '2.0';
  result: AgentTaskResult;
}

/** Normalised reply used internally by AgentService consumers. */
export interface AgentReply {
  reply: string;
  contextId: string;
}

/** Contextual snapshot attached to every agent message. */
export interface AgentContext {
  baseSite?: string;    // active baseSite uid, e.g. "electronics-spa"
  language?: string;    // active language isocode, e.g. "en"
  currency?: string;    // active currency isocode, e.g. "USD"
  userId?: string;      // user uid / email; undefined when anonymous
  userName?: string;    // firstName + lastName; undefined when anonymous
  isLoggedIn: boolean;
}

// ── Discount Compare template data model ──────────────────────────────────────

/** One product shown inside a bundle option. */
export interface BundleProduct {
  name: string;
  imageUrl?: string;
}

/** A single price breakdown bullet. */
export interface PriceBullet {
  label: string;
  value: string;
  highlight?: boolean; // true → green text
}

/** One purchasable option shown in the comparison card. */
export interface DiscountOption {
  index: number;         // 1-based; used in "I choose option X"
  label: string;         // "Option 1: Shoes Only"
  recommended?: boolean; // shows ✓ RECOMMENDED badge
  products: BundleProduct[];
  bundleName: string;    // "Athleisure Cap + Socks"
  price: number;         // final displayed price
  priceBullets: PriceBullet[];
  whyItWorks?: string;
}

/**
 * Payload the agent returns for the discount-compare template.
 * Delivered as JSON inside artifacts[0].parts[0].text wrapped as:
 * { "templateId": "discount-compare", "data": DiscountCompareData }
 */
export interface DiscountCompareData {
  intro?: string;
  options: DiscountOption[];
}
