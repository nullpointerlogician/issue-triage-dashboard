export interface RankingConfig {
  issue: {
    openFixingPR: number;
    openPR: number;
    linkedPR: number;
    availableVerdict: number;
    blockedVerdict: number;
    filteredVerdict: number;
    notAvailableVerdict: number;
    estHours4: number;
    estHours8: number;
    estHours16: number;
    confidenceHigh: number;
    confidenceMedium: number;
    bugLabel: number;
    priorityP2: number;
    priorityP3: number;
    recentActivity: number;
  };
  pr: {
    openState: number;
    mergedState: number;
    closedState: number;
    referencesIssue: number;
    smallDiff: number;
    mediumDiff: number;
    fewFiles: number;
    openFixingPR: number;
    openPR: number;
    openPRWithReviews: number;
    openPRNoReviews: number;
    closedPR: number;
    linkedPR: number;
    comments: number;
    maxReviewsScore: number;
    maxCommentsScore: number;
  };
}

export const RANKING_CONFIG: RankingConfig = {
  issue: {
    openFixingPR: 40,
    openPR: 25,
    linkedPR: 10,
    availableVerdict: 30,
    blockedVerdict: 0,
    filteredVerdict: -10,
    notAvailableVerdict: -30,
    estHours4: 15,
    estHours8: 10,
    estHours16: 5,
    confidenceHigh: 10,
    confidenceMedium: 5,
    bugLabel: 10,
    priorityP2: 5,
    priorityP3: 2,
    recentActivity: 10,
  },
  pr: {
    openState: 30,
    mergedState: 25,
    closedState: 5,
    referencesIssue: 15,
    smallDiff: 10,
    mediumDiff: 5,
    fewFiles: 5,
    openFixingPR: 40,
    openPR: 30,
    openPRWithReviews: 40,
    openPRNoReviews: 25,
    closedPR: 5,
    linkedPR: 10,
    comments: 5,
    maxReviewsScore: 36,
    maxCommentsScore: 20,
  },
};

export default RANKING_CONFIG;
