
export const selectRecommendations = (state) =>
    state.matching.recommendations;

export const selectTotalRecommendations = (state) =>
    state.matching.totalRecommendations;

export const selectTaskId = (state) =>
    state.matching.taskId;

export const selectTaskStatus = (state) =>
    state.matching.taskStatus;

export const selectTotalJobs = (state) =>
    state.matching.totalJobs;

export const selectProcessedJobs = (state) =>
    state.matching.processedJobs;

export const selectFailedJobs = (state) =>
    state.matching.failedJobs;

export const selectRefreshing = (state) =>
    state.matching.refreshing;

export const selectMatchingError = (state) =>
    state.matching.error;
