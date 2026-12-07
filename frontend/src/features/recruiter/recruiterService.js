
import { apiClient } from "@/services/apiClient";

export const recruiterService = {
  async getMyJobs() {
    const response = await apiClient.get("/jobs/");
    return response.data;
  },

  async getReceivedApplications() {
    const response = await apiClient.get("/applications/received");
    return response.data;
  },

  async getRankedApplications(jobId) {
    const response = await apiClient.get("/applications/received/ranked", {
      params: { job_id: jobId },
    });
    return response.data;
  },

  async getApplicationDetails(applicationId) {
    const response = await apiClient.get(
      `/applications/${applicationId}/details`
    );
    return response.data;
  },

  async updateApplicationStatus(applicationId, status) {
    const response = await apiClient.patch(
      `/applications/${applicationId}/status`,
      { status }
    );
    return response.data;
  },

  async getRecruiterNotes(applicationId) {
    const response = await apiClient.get(
      `/applications/${applicationId}/notes/internal`
    );
    return response.data;
  },

  async createRecruiterNote(applicationId, content) {
    const response = await apiClient.post(
      `/applications/${applicationId}/notes/internal`,
      { content }
    );
    return response.data;
  },

  async updateRecruiterNote(noteId, content) {
    const response = await apiClient.patch(
      `/applications/notes/internal/${noteId}`,
      { content }
    );
    return response.data;
  },

  async deleteRecruiterNote(noteId) {
    const response = await apiClient.delete(
      `/applications/notes/internal/${noteId}`
    );
    return response.data;
  },

  async getApplicationAssessments(applicationId) {
    const response = await apiClient.get(
      `/applications/${applicationId}/assessments`
    );
    return response.data;
  },

  async createApplicationAssessment(applicationId, payload) {
    const response = await apiClient.post(
      `/applications/${applicationId}/assessments`,
      payload
    );
    return response.data;
  },

  async reviewApplicationAssessment(assessmentId, payload) {
    const response = await apiClient.patch(
      `/applications/assessments/${assessmentId}/review`,
      payload
    );
    return response.data;
  },

  async getApplicationInterviews(applicationId) {
    const response = await apiClient.get(
      `/applications/${applicationId}/interviews`
    );
    return response.data;
  },

  async createApplicationInterview(applicationId, payload) {
    const response = await apiClient.post(
      `/applications/${applicationId}/interviews`,
      payload
    );
    return response.data;
  },

  async updateApplicationInterview(interviewId, payload) {
    const response = await apiClient.patch(
      `/applications/interviews/${interviewId}`,
      payload
    );
    return response.data;
  },

  async cancelApplicationInterview(interviewId) {
    const response = await apiClient.patch(
      `/applications/interviews/${interviewId}/cancel`
    );
    return response.data;
  },

  async evaluateApplicationInterview(interviewId, payload) {
    const response = await apiClient.patch(
      `/applications/interviews/${interviewId}/evaluate`,
      payload
    );
    return response.data;
  },

  async markApplicationInterviewNoShow(interviewId) {
    const response = await apiClient.patch(
      `/applications/interviews/${interviewId}/no-show`
    );
    return response.data;
  },
};
