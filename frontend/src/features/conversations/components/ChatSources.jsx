import { useState } from "react";
import { ChevronDown, ChevronRight, FileText } from "lucide-react";

export default function ChatSources({ sources }) {
    const [expanded, setExpanded] = useState(false);

    if (!Array.isArray(sources) || sources.length === 0) {
        return null;
    }

    return (
        <div className="mt-2 border-t border-border/60 pt-2">
            <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
                {expanded ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                )}
                <span>
                    Sources ({sources.length})
                </span>
            </button>

            {expanded && (
                <div className="mt-2 space-y-2">
                    {sources.map((source) => (
                        <div
                            key={source.id ?? `chunk-${source.chunk_index}`}
                            className="rounded-md border border-border/70 bg-muted/40 p-2.5 text-xs"
                        >
                            <div className="mb-1 flex items-center gap-1.5 font-medium text-foreground">
                                <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                                <span>Chunk #{source.chunk_index}</span>
                                {source.resume_version_id != null && (
                                    <span className="text-muted-foreground">
                                        · Resume Version {source.resume_version_id}
                                    </span>
                                )}
                            </div>
                            <p className="whitespace-pre-wrap text-muted-foreground leading-relaxed">
                                {source.content}
                            </p>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
