
import { createAsyncThunk } from "@reduxjs/toolkit";

import {
    refreshRecommendations,
    getRefreshTaskStatus,
    fetchRecommendations,
} from "./matchingService";

import {
    setTask,
    setTaskStatus,
    setRecommendations,
    setError,
} from "./matchingSlice";


// 1. Start recommendation refresh
export const startRecommendationRefresh = createAsyncThunk(
    "matching/startRefresh",
    async (_, { dispatch, rejectWithValue }) => {
        try {
            const data = await refreshRecommendations();

            dispatch(setTask(data));

            return data;
        } catch (error) {
            const message =
                error.response?.data?.detail ||
                "Failed to start recommendation refresh.";

            dispatch(setError(message));

            return rejectWithValue(message);
        }
    }
);


// 2. Fetch recommendations
export const loadRecommendations = createAsyncThunk(
    "matching/loadRecommendations",
    async (_, { dispatch, rejectWithValue }) => {
        try {
            const data = await fetchRecommendations();

            dispatch(setRecommendations(data));

            return data;
        } catch (error) {
            const message =
                error.response?.data?.detail ||
                "Failed to fetch recommendations.";

            dispatch(setError(message));

            return rejectWithValue(message);
        }
    }
);


// Helper: wait before checking task status again
const delay = (ms, signal) => {
    return new Promise((resolve, reject) => {
        if (signal.aborted) {
            reject(new Error("Polling cancelled."));
            return;
        }

        const timeout = setTimeout(() => {
            signal.removeEventListener("abort", onAbort);
            resolve();
        }, ms);

        const onAbort = () => {
            clearTimeout(timeout);
            reject(new Error("Polling cancelled."));
        };

        signal.addEventListener("abort", onAbort, { once: true });
    });
};


// 3. Monitor background task
export const monitorRefreshTask = createAsyncThunk(
    "matching/monitorRefreshTask",
    async (taskId, { dispatch, rejectWithValue, signal }) => {
        try {
            while (true) {
                const task = await getRefreshTaskStatus(taskId);

                dispatch(setTaskStatus(task));

                if (task.status === "COMPLETED") {
                    // Fetch fresh recommendations
                    const recommendations = await fetchRecommendations();

                    dispatch(setRecommendations(recommendations));

                    return task;
                }

                if (task.status === "FAILED") {
                    const message =
                        "Recommendation refresh failed.";

                    dispatch(setError(message));

                    return rejectWithValue(message);
                }

                // Check again after 3 seconds
                await delay(3000, signal);
            }
        } catch (error) {
            if (signal.aborted) {
                throw error;
            }

            const message =
                error.response?.data?.detail ||
                error.message ||
                "Failed to monitor recommendation refresh.";

            dispatch(setError(message));

            return rejectWithValue(message);
        }
    }
);
