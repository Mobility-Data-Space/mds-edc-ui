import { ContractAgreement } from "@think-it-labs/edc-connector-client";

export interface EnrichedContractAgreement extends ContractAgreement {
  // Retirement is carried by the agreement itself (EDC >= 1.0).
  retired?: boolean;
  retirementReason?: string;
  /** Epoch seconds; only set on a retired agreement. */
  retirementDate?: number;
  isRunning?: boolean;
  transferCount?: number;
  assetTitle?: string | null;
}
