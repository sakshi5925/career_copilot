
import { apiClient } from "@/services/apiClient";

export const jobService = {
    async getUserJobs() {
        const response = await apiClient.get("/jobs/");
        return response.data;
    },

    async getJob(jobId) {
        const response = await apiClient.get(`/jobs/${jobId}`);
        return response.data;
    },

    async getDiscoveredJob(jobId) {
        const response = await apiClient.get(
            `/jobs/discover/${jobId}`
        );
        return response.data;
    },

    async createJob(jobData) {
        const response = await apiClient.post("/jobs/", jobData);
        return response.data;
    },

    async updateJob(jobId, jobData) {
        const response = await apiClient.patch(
            `/jobs/${jobId}`,
            jobData
        );
        return response.data;
    },

    async deleteJob(jobId) {
        const response = await apiClient.delete(`/jobs/${jobId}`);
        return response.data;
    },

    async publishJob(jobId) {
        const response = await apiClient.patch(
            `/jobs/${jobId}/publish`
        );
        return response.data;
    },

    async unpublishJob(jobId) {
        const response = await apiClient.patch(
            `/jobs/${jobId}/unpublish`
        );
        return response.data;
    },

    async discoverJobs({
        search = "",
        employment_type,
        work_mode,
        experience_level,
        location = "",
        skip = 0,
        limit = 20,
    } = {}) {
        const response = await apiClient.get("/jobs/discover", {
            params: {
                search: search || undefined,
                employment_type: employment_type || undefined,
                work_mode: work_mode || undefined,
                experience_level: experience_level || undefined,
                location: location.trim() || undefined,
                skip,
                limit,
            },
        });

        return response.data;
    },
};
