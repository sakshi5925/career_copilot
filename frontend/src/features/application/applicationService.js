
import { apiClient } from "@/services/apiClient";

export const applicationService = {
    // Fetch all applications for the logged-in candidate
    async getApplications() {
        const response = await apiClient.get("/applications/");
        return response.data;
    },

    // Fetch the timeline for an application
    async getApplicationTimeline(applicationId) {
        const response = await apiClient.get(
            `/applications/${applicationId}/timeline`
        );
        return response.data;
    },

    async getCandidateAssessments() {
        const response = await apiClient.get("/applications/assessments/me");
        return response.data;
    },

    async getAssessmentDetails(assessmentId) {
        const response = await apiClient.get(
            `/applications/assessments/${assessmentId}`
        );
        return response.data;
    },

    async submitAssessment(assessmentId, payload) {
        const response = await apiClient.post(
            `/applications/assessments/${assessmentId}/submit`,
            payload
        );
        return response.data;
    },

    async getCandidateInterviews() {
        const response = await apiClient.get("/applications/interviews/me");
        return response.data;
    },

    async getInterviewDetails(interviewId) {
        const response = await apiClient.get(
            `/applications/interviews/${interviewId}`
        );
        return response.data;
    },

    // Withdraw an application
    async withdrawApplication(applicationId) {
        const response = await apiClient.patch(
            `/applications/${applicationId}/withdraw`
        );
        return response.data;
    },

    // Delete an application
    async deleteApplication(applicationId) {
        const response = await apiClient.delete(
            `/applications/${applicationId}`
        );
        return response.data;
    },

    // Update application notes
    async updateApplicationNotes(applicationId, notes) {
        const response = await apiClient.patch(
            `/applications/${applicationId}/notes`,
            { notes }
        );
        return response.data;
    },
};
