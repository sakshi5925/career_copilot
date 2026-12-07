import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, FileText, Menu, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import { resumeService } from "@/features/resume/resumeService";
import { conversationService } from "../conversationService";
import ConversationSidebar from "../components/ConversationSidebar";
import ChatMessages from "../components/ChatMessages";
import ChatInput from "../components/ChatInput";
import { showToast } from "@/utils/toast";

export default function ConversationsPage() {
    const [conversations, setConversations] = useState([]);
    const [activeConversationId, setActiveConversationId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [sourcesByMessageId, setSourcesByMessageId] = useState({});

    const [resumes, setResumes] = useState([]);
    const [selectedResumeVersionId, setSelectedResumeVersionId] = useState(null);
    const [conversationResumeMap, setConversationResumeMap] = useState({});

    const [loadingConversations, setLoadingConversations] = useState(true);
    const [loadingResumes, setLoadingResumes] = useState(true);
    const [loadingMessages, setLoadingMessages] = useState(false);
    const [creatingConversation, setCreatingConversation] = useState(false);
    const [sending, setSending] = useState(false);

    const [conversationsError, setConversationsError] = useState(null);
    const [chatError, setChatError] = useState(null);
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

    const loadConversations = useCallback(async () => {
        setLoadingConversations(true);
        setConversationsError(null);
        try {
            const data = await conversationService.getConversations();
            setConversations(Array.isArray(data) ? data : []);
            return data;
        } catch (err) {
            const msg =
                err?.response?.data?.detail ||
                "Failed to load conversations.";
            setConversationsError(msg);
            return [];
        } finally {
            setLoadingConversations(false);
        }
    }, []);

    const loadResumes = useCallback(async () => {
        setLoadingResumes(true);
        try {
            const data = await resumeService.getUserResumes();
            const list = Array.isArray(data) ? data : [];
            setResumes(list);
            const firstWithVersion = list.find(
                (r) => r.resume_version_id != null
            );
            if (firstWithVersion) {
                setSelectedResumeVersionId(
                    (prev) => prev ?? firstWithVersion.resume_version_id
                );
            }
        } catch {
            // Handled gracefully via empty resume state
            setResumes([]);
        } finally {
            setLoadingResumes(false);
        }
    }, []);

    useEffect(() => {
        loadConversations();
        loadResumes();
    }, [loadConversations, loadResumes]);

    const loadMessages = useCallback(async (conversationId) => {
        if (!conversationId) {
            setMessages([]);
            return;
        }
        setLoadingMessages(true);
        setChatError(null);
        try {
            const data =
                await conversationService.getConversationMessages(
                    conversationId
                );
            setMessages(Array.isArray(data) ? data : []);
        } catch (err) {
            const msg =
                err?.response?.data?.detail ||
                "Failed to load conversation messages.";
            setChatError(msg);
        } finally {
            setLoadingMessages(false);
        }
    }, []);

    function handleSelectConversation(conversationId) {
        setActiveConversationId(conversationId);
        setMobileSidebarOpen(false);
        loadMessages(conversationId);
    }

    async function handleNewChat() {
        if (!selectedResumeVersionId) {
            showToast.error("Please upload and select a resume first.");
            return;
        }

        setCreatingConversation(true);
        setChatError(null);
        try {
            const created = await conversationService.createConversation({
                title: "New conversation",
                resume_version_id: selectedResumeVersionId,
            });
            setConversationResumeMap((prev) => ({
                ...prev,
                [created.id]: selectedResumeVersionId,
            }));
            await loadConversations();
            setActiveConversationId(created.id);
            setMessages([]);
            setMobileSidebarOpen(false);
        } catch (err) {
            const msg =
                err?.response?.data?.detail ||
                "Failed to create conversation.";
            showToast.error(msg);
        } finally {
            setCreatingConversation(false);
        }
    }

    async function handleDeleteConversation(conversationId) {
        try {
            await conversationService.deleteConversation(conversationId);
            setConversations((prev) =>
                prev.filter((c) => c.id !== conversationId)
            );
            if (activeConversationId === conversationId) {
                setActiveConversationId(null);
                setMessages([]);
                setChatError(null);
            }
            showToast.success("Conversation deleted.");
        } catch (err) {
            const msg =
                err?.response?.data?.detail ||
                "Failed to delete conversation.";
            showToast.error(msg);
        }
    }

    async function handleSendMessage(content) {
        if (sending) return;

        let targetConversationId = activeConversationId;

        if (!targetConversationId) {
            if (!selectedResumeVersionId) {
                setChatError(
                    "Please upload a resume first before asking questions."
                );
                return;
            }
            setCreatingConversation(true);
            try {
                const created = await conversationService.createConversation({
                    title: content.slice(0, 60),
                    resume_version_id: selectedResumeVersionId,
                });
                targetConversationId = created.id;
                setConversationResumeMap((prev) => ({
                    ...prev,
                    [created.id]: selectedResumeVersionId,
                }));
                setActiveConversationId(created.id);
                await loadConversations();
            } catch (err) {
                const msg =
                    err?.response?.data?.detail ||
                    "Failed to start conversation.";
                setChatError(msg);
                setCreatingConversation(false);
                return;
            } finally {
                setCreatingConversation(false);
            }
        }

        setSending(true);
        setChatError(null);

        try {
            const response = await conversationService.chat(
                targetConversationId,
                content
            );
            const { user_message, assistant_message, sources } = response;

            setMessages((prev) => [
                ...prev,
                user_message,
                assistant_message,
            ]);

            if (Array.isArray(sources) && sources.length > 0 && assistant_message?.id) {
                setSourcesByMessageId((prev) => ({
                    ...prev,
                    [assistant_message.id]: sources,
                }));
            }
        } catch (err) {
            const msg =
                err?.response?.data?.detail ||
                "Unable to generate an answer right now. Please try again.";
            setChatError(msg);
        } finally {
            setSending(false);
        }
    }

    const activeConversation = conversations.find(
        (c) => c.id === activeConversationId
    );
    const linkedVersionId = activeConversationId
        ? conversationResumeMap[activeConversationId] ?? null
        : selectedResumeVersionId;
    const linkedResume = resumes.find(
        (r) => r.resume_version_id === linkedVersionId
    );
    const hasAvailableResume = resumes.some(
        (r) => r.resume_version_id != null
    );

    const sidebarElement = (
        <ConversationSidebar
            conversations={conversations}
            activeConversationId={activeConversationId}
            onSelectConversation={handleSelectConversation}
            onNewChat={handleNewChat}
            onDeleteConversation={handleDeleteConversation}
            loadingConversations={loadingConversations}
            creatingConversation={creatingConversation}
            conversationsError={conversationsError}
            resumes={resumes}
            selectedResumeVersionId={selectedResumeVersionId}
            onSelectResumeVersionId={setSelectedResumeVersionId}
            loadingResumes={loadingResumes}
        />
    );

    return (
        <div className="flex h-[calc(100vh-4rem)] w-full overflow-hidden rounded-lg border bg-background">
            {/* Desktop Sidebar */}
            <div className="hidden md:flex md:w-72 md:shrink-0">
                {sidebarElement}
            </div>

            {/* Main Chat Area */}
            <div className="flex flex-1 flex-col min-w-0">
                {/* Header */}
                <header className="flex items-center justify-between gap-3 border-b px-4 py-3">
                    <div className="flex items-center gap-2 min-w-0">
                        <Sheet
                            open={mobileSidebarOpen}
                            onOpenChange={setMobileSidebarOpen}
                        >
                            <SheetTrigger
                                render={
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="md:hidden shrink-0"
                                        aria-label="Open conversations"
                                    />
                                }
                            >
                                <Menu className="h-5 w-5" />
                            </SheetTrigger>
                            <SheetContent side="left" className="w-72 p-0">
                                <SheetHeader className="sr-only">
                                    <SheetTitle>Conversations</SheetTitle>
                                </SheetHeader>
                                {sidebarElement}
                            </SheetContent>
                        </Sheet>

                        <MessageSquare className="h-4 w-4 text-primary shrink-0" />
                        <h1 className="truncate text-sm font-semibold">
                            {activeConversation?.title || "AI Career Chat"}
                        </h1>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        {linkedResume ? (
                            <Badge variant="secondary" className="gap-1.5 font-normal">
                                <FileText className="h-3 w-3" />
                                <span className="max-w-[160px] truncate">
                                    {linkedResume.filename} (v
                                    {linkedResume.resume_version_id})
                                </span>
                            </Badge>
                        ) : !hasAvailableResume && !loadingResumes ? (
                            <Link
                                to="/resumes"
                                className="text-xs font-medium text-primary underline-offset-4 hover:underline"
                            >
                                Upload resume
                            </Link>
                        ) : null}
                    </div>
                </header>

                {chatError && (
                    <div
                        role="alert"
                        className="mx-4 mt-3 flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                    >
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{chatError}</span>
                    </div>
                )}

                <ChatMessages
                    messages={messages}
                    sourcesByMessageId={sourcesByMessageId}
                    loadingMessages={loadingMessages}
                    sending={sending}
                    hasLinkedResume={Boolean(linkedVersionId)}
                    onSelectStarter={handleSendMessage}
                />

                <ChatInput
                    onSend={handleSendMessage}
                    disabled={!hasAvailableResume && !activeConversationId}
                    sending={sending || creatingConversation}
                    placeholder={
                        !hasAvailableResume && !activeConversationId
                            ? "Upload a resume first to start chatting..."
                            : undefined
                    }
                />
            </div>
        </div>
    );
}
