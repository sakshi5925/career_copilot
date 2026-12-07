import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export default function ChatInput({ onSend, disabled, sending, placeholder }) {
    const [value, setValue] = useState("");

    function handleSubmit(e) {
        e?.preventDefault();
        const trimmed = value.trim();
        if (!trimmed || disabled || sending) return;
        onSend(trimmed);
        setValue("");
    }

    function handleKeyDown(e) {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSubmit();
        }
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="border-t bg-background p-3 sm:p-4"
        >
            <div className="flex items-end gap-2">
                <Textarea
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={
                        placeholder ||
                        "Ask a question about your resume... (Enter to send, Shift+Enter for new line)"
                    }
                    disabled={disabled || sending}
                    rows={1}
                    className="min-h-[44px] max-h-36 resize-none"
                />
                <Button
                    type="submit"
                    size="icon"
                    disabled={disabled || sending || !value.trim()}
                    aria-label="Send message"
                    className="h-11 w-11 shrink-0"
                >
                    {sending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                        <Send className="h-4 w-4" />
                    )}
                </Button>
            </div>
        </form>
    );
}
