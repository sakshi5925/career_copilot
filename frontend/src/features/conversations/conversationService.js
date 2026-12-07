import { apiClient } from "@/services/apiClient";

export const conversationService = {
    async getConversations(skip = 0, limit = 50) {
        const response = await apiClient.get("/conversations/", {
            params: { skip, limit },
        });
        return response.data;
    },

    async createConversation({ title = "New conversation", resume_version_id = null } = {}) {
        const response = await apiClient.post("/conversations/", {
            title,
            resume_version_id,
        });
        return response.data;
    },

    async getConversationMessages(conversationId) {
        const response = await apiClient.get(
            `/conversations/${conversationId}/messages`
        );
        return response.data;
    },

    async deleteConversation(conversationId) {
        await apiClient.delete(`/conversations/${conversationId}`);
    },

    async chat(conversationId, content) {
        const response = await apiClient.post(
            `/conversations/${conversationId}/chat`,
            { content }
        );
        return response.data;
    },
};
