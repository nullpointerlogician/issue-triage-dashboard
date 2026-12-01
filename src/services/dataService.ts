import { DashboardData } from '../types';

export async function fetchDashboardData(): Promise<DashboardData> {
  const res = await fetch('dashboard_data.json');
  if (!res.ok) {
    throw new Error(`Failed to load dashboard data: ${res.statusText}`);
  }
  return (await res.json()) as DashboardData;
}
