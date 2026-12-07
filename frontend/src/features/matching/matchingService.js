
import { apiClient } from "@/services/apiClient";

// 1. Start recommendation refresh
export const refreshRecommendations = async () => {
    const response = await apiClient.post(
        "/matching/recommendations/refresh"
    );

    return response.data;
};

// 2. Check background task status
export const getRefreshTaskStatus = async (taskId) => {
    const response = await apiClient.get(
        `/matching/recommendations/refresh/${taskId}`
    );

    return response.data;
};

// 3. Fetch updated recommendations
export const fetchRecommendations = async () => {
    const response = await apiClient.get(
        "/matching/recommendations"
    );

    return response.data;
};
