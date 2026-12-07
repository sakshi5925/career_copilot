import { useEffect, useRef } from "react";
import { Bot, Loader2, Sparkles } from "lucide-react";
import ChatMessage from "./ChatMessage";

const STARTER_QUESTIONS = [
    "Summarize my strongest technical skills from this resume.",
    "What roles am I best suited for based on my experience?",
    "How can I improve my resume bullet points for impact?",
];

export default function ChatMessages({
    messages,
    sourcesByMessageId,
    loadingMessages,
    sending,
    hasLinkedResume,
    onSelectStarter,
}) {
    const bottomRef = useRef(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, sending]);

    if (loadingMessages) {
        return (
            <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading conversation...
            </div>
        );
    }

    if (messages.length === 0) {
        return (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border bg-muted">
                    <Sparkles className="h-5 w-5 text-primary" />
                </div>
                <h2 className="text-lg font-semibold">AI Career Copilot</h2>
                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                    {hasLinkedResume
                        ? "Ask questions about your linked resume, career path, or how to tailor your experience."
                        : "Select or upload a resume to start asking resume-grounded career questions."}
                </p>

                {hasLinkedResume && onSelectStarter && (
                    <div className="mt-5 flex flex-wrap justify-center gap-2 max-w-xl">
                        {STARTER_QUESTIONS.map((q) => (
                            <button
                                key={q}
                                type="button"
                                onClick={() => onSelectStarter(q)}
                                className="rounded-lg border bg-card px-3 py-2 text-left text-xs text-foreground hover:bg-accent transition-colors"
                            >
                                {q}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {messages.map((msg) => (
                <ChatMessage
                    key={msg.id}
                    message={msg}
                    sources={sourcesByMessageId?.[msg.id]}
                />
            ))}

            {sending && (
                <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-muted text-foreground">
                        <Bot className="h-4 w-4" />
                    </div>
                    <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border bg-card px-4 py-2.5 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Thinking...</span>
                    </div>
                </div>
            )}

            <div ref={bottomRef} />
        </div>
    );
}
