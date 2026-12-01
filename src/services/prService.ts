import { PRDetail } from '../types';

export async function fetchPrDetails(prNumber: number): Promise<PRDetail | null> {
  if (prDetailsCache[prNumber]) return prDetailsCache[prNumber];
  try {
    const res = await fetch(`pr_details/${prNumber}.json`);
    if (!res.ok) {
      console.warn(`Failed to load PR #${prNumber}: ${res.statusText}`);
      return null;
    }
    const detail = (await res.json()) as PRDetail;
    prDetailsCache[prNumber] = detail;
    return detail;
  } catch (err) {
    console.error('Failed to fetch PR details:', err);
    return null;
  }
}

const prDetailsCache: Record<number, PRDetail | null> = {};
