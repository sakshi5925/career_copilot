import { useState } from "react";
import { Link } from "react-router-dom";
import {
    AlertCircle,
    FileText,
    Loader2,
    MessageSquare,
    Plus,
    Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

export default function ConversationSidebar({
    conversations,
    activeConversationId,
    onSelectConversation,
    onNewChat,
    onDeleteConversation,
    loadingConversations,
    creatingConversation,
    conversationsError,
    resumes,
    selectedResumeVersionId,
    onSelectResumeVersionId,
    loadingResumes,
}) {
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const availableResumes = (resumes || []).filter(
        (r) => r.resume_version_id != null
    );

    async function handleConfirmDelete() {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            await onDeleteConversation(deleteTarget.id);
        } finally {
            setDeleting(false);
            setDeleteTarget(null);
        }
    }

    return (
        <aside className="flex h-full w-full flex-col border-r bg-muted/20">
            <div className="space-y-3 border-b p-3">
                <Button
                    type="button"
                    onClick={onNewChat}
                    disabled={creatingConversation || availableResumes.length === 0}
                    className="w-full justify-start gap-2"
                >
                    {creatingConversation ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                        <Plus className="h-4 w-4" />
                    )}
                    New Chat
                </Button>

                <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <FileText className="h-3.5 w-3.5" />
                        <span>Resume Context</span>
                    </div>

                    {loadingResumes ? (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground py-1.5">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Loading resumes...
                        </div>
                    ) : availableResumes.length === 0 ? (
                        <div className="rounded-md border border-dashed p-2.5 text-xs text-muted-foreground space-y-1">
                            <p>No resumes uploaded yet.</p>
                            <Link
                                to="/resumes"
                                className="inline-block font-medium text-primary underline-offset-4 hover:underline"
                            >
                                Upload a resume first
                            </Link>
                        </div>
                    ) : (
                        <Select
                            value={
                                selectedResumeVersionId != null
                                    ? String(selectedResumeVersionId)
                                    : ""
                            }
                            onValueChange={(val) =>
                                onSelectResumeVersionId(Number(val))
                            }
                        >
                            <SelectTrigger className="w-full text-xs h-9">
                                <SelectValue placeholder="Select a resume" />
                            </SelectTrigger>
                            <SelectContent>
                                {availableResumes.map((resume) => (
                                    <SelectItem
                                        key={resume.id}
                                        value={String(resume.resume_version_id)}
                                    >
                                        {resume.filename} (v{resume.resume_version_id})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {loadingConversations ? (
                    <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Loading chats...
                    </div>
                ) : conversationsError ? (
                    <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{conversationsError}</span>
                    </div>
                ) : conversations.length === 0 ? (
                    <div className="px-3 py-8 text-center text-xs text-muted-foreground">
                        No conversations yet. Start a new chat above.
                    </div>
                ) : (
                    conversations.map((conv) => {
                        const isActive = conv.id === activeConversationId;
                        return (
                            <div
                                key={conv.id}
                                className={cn(
                                    "group flex items-center justify-between rounded-md px-2.5 py-2 text-sm transition-colors cursor-pointer",
                                    isActive
                                        ? "bg-accent text-accent-foreground font-medium"
                                        : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                                )}
                                onClick={() => onSelectConversation(conv.id)}
                            >
                                <div className="flex min-w-0 items-center gap-2">
                                    <MessageSquare className="h-4 w-4 shrink-0" />
                                    <span className="truncate">
                                        {conv.title || "New conversation"}
                                    </span>
                                </div>

                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Delete ${conv.title || "conversation"}`}
                                    className="h-7 w-7 shrink-0 opacity-0 group-hover:opacity-100 focus:opacity-100 text-muted-foreground hover:text-destructive"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setDeleteTarget(conv);
                                    }}
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                            </div>
                        );
                    })
                )}
            </div>

            <AlertDialog
                open={Boolean(deleteTarget)}
                onOpenChange={(open) => {
                    if (!open && !deleting) setDeleteTarget(null);
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete conversation?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will permanently delete "
                            {deleteTarget?.title || "New conversation"}" and its
                            messages.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deleting}>
                            Cancel
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleConfirmDelete}
                            disabled={deleting}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                            {deleting ? "Deleting..." : "Delete"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </aside>
    );
}
