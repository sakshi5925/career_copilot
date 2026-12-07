import { Bot, User } from "lucide-react";
import { cn } from "@/lib/utils";
import ChatSources from "./ChatSources";

export default function ChatMessage({ message, sources }) {
    const isUser = message.role === "user";

    return (
        <div
            className={cn(
                "flex gap-3",
                isUser ? "justify-end" : "justify-start"
            )}
        >
            {!isUser && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-muted text-foreground">
                    <Bot className="h-4 w-4" />
                </div>
            )}

            <div
                className={cn(
                    "max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-xs",
                    isUser
                        ? "bg-primary text-primary-foreground rounded-br-sm"
                        : "bg-card text-card-foreground border rounded-bl-sm"
                )}
            >
                <div className="whitespace-pre-wrap break-words">
                    {message.content}
                </div>

                {!isUser && <ChatSources sources={sources} />}
            </div>

            {isUser && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <User className="h-4 w-4" />
                </div>
            )}
        </div>
    );
}
