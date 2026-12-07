
import { createSlice } from "@reduxjs/toolkit";

const initialState = {
    recommendations: [],
    totalRecommendations: 0,

    taskId: null,
    taskStatus: null,

    totalJobs: 0,
    processedJobs: 0,
    failedJobs: 0,

    loading: false,
    refreshing: false,
    error: null,
};

const matchingSlice = createSlice({
    name: "matching",
    initialState,

    reducers: {
        setRecommendations: (state, action) => {
            state.recommendations = action.payload.recommendations;
            state.totalRecommendations =
                action.payload.total_recommendations;
        },

        setTask: (state, action) => {
            state.taskId = action.payload.task_id;
            state.taskStatus = action.payload.status;

            state.totalJobs = 0;
            state.processedJobs = 0;
            state.failedJobs = 0;

            state.refreshing = true;
            state.error = null;
        },

        setTaskStatus: (state, action) => {
            state.taskStatus = action.payload.status;
            state.totalJobs = action.payload.total_jobs;
            state.processedJobs = action.payload.processed_jobs;
            state.failedJobs = action.payload.failed_jobs;

            if (
                action.payload.status === "COMPLETED" ||
                action.payload.status === "FAILED"
            ) {
                state.refreshing = false;
            }
        },

        setLoading: (state, action) => {
            state.loading = action.payload;
        },

        setRefreshing: (state, action) => {
            state.refreshing = action.payload;
        },

        setError: (state, action) => {
            state.error = action.payload;
        },

        clearTask: (state) => {
            state.taskId = null;
            state.taskStatus = null;
            state.totalJobs = 0;
            state.processedJobs = 0;
            state.failedJobs = 0;
            state.refreshing = false;
        },
    },
});

export const {
    setRecommendations,
    setTask,
    setTaskStatus,
    setLoading,
    setRefreshing,
    setError,
    clearTask,
} = matchingSlice.actions;

export default matchingSlice.reducer;
