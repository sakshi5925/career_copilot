
import { apiClient } from "@/services/apiClient";

export const candidateJobService = {
    // Generate job analysis or return the existing analysis.
    async analyzeJob(jobId) {
        const response = await apiClient.post(
            `/jobs/${jobId}/analyze`
        );

        return response.data;
    },

    // Fetch the latest saved job analysis.
    async getJobAnalysis(jobId) {
        const response = await apiClient.get(
            `/jobs/${jobId}/analysis`
        );

        return response.data;
    },

    // Save a job for the candidate.
    async saveJob(jobId) {
        const response = await apiClient.post("/saved-jobs/", {
            job_id: jobId,
        });

        return response.data;
    },

    // Apply without sending a resume ID.
    // Backend automatically selects the best resume.
    async applyJob(jobId) {
        const response = await apiClient.post("/applications/", {
            job_id: jobId,
            status: "applied",
        });

        return response.data;
    },

    async getSavedJobs() {
        const response = await apiClient.get("/saved-jobs/");
        return response.data;
    },

    async getSavedJobDetails(jobId) {
        const response = await apiClient.get(
            `/jobs/discover/${jobId}`
        );
        return response.data;
    },
    async removeSavedJob(jobId) {
        const response = await apiClient.delete(
            `/saved-jobs/${jobId}`
        );
        return response.data;
    },
};
