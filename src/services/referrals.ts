import { authedFetch } from './dataService';

export interface ReferralSummary {
  code: string;
  shareUrl: string;
  total: number;
  qualified: number;
  rewards: number;
  threshold: number;
  progress: number;
  inviteeFreeMonths: number;
  inviterRewardMonths: number;
}

export const getReferralSummary = async (): Promise<ReferralSummary | null> => {
  try {
    const response = await authedFetch('/referrals/me');
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
};

