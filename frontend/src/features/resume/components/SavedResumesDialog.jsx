import { useState } from "react";
import {
  FileText,
  FolderOpen,
  Check,
  LoaderCircle,
  Trash2,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../../../components/ui/dialog";

import { Button } from "../../../components/ui/button";

export default function SavedResumesDialog({
  open,
  onOpenChange,
  resumes = [],
  loading,
  selectedResumeId,
  onSelect,
  onDelete,
}) {
  const [deletingId, setDeletingId] = useState(null);
  const [confirmResume, setConfirmResume] = useState(null);
  const [error, setError] = useState("");

  async function handleDelete() {
    if (!confirmResume || !onDelete) return;

    const resume = confirmResume;

    try {
      setError("");
      setDeletingId(resume.id);

      await onDelete(resume.id);

      setConfirmResume(null);
    } catch (err) {
      setError(
        err?.message || "Failed to delete resume. Please try again."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FolderOpen className="h-5 w-5" />
              My Saved Resumes
            </DialogTitle>

            <DialogDescription>
              Choose a resume to work with or delete one you no longer need.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
            {loading ? (
              <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Loading resumes...
              </div>
            ) : resumes.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">
                No saved resumes yet. Upload one to get started.
              </p>
            ) : (
              resumes.map((resume) => {
                const selected = selectedResumeId === resume.id;
                const deleting = deletingId === resume.id;

                return (
                  <div
                    key={resume.id}
                    className={`flex items-center gap-2 rounded-xl border p-3 ${
                      selected
                        ? "border-primary bg-primary/5"
                        : "border-border"
                    }`}
                  >
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => {
                        onSelect(resume);
                        onOpenChange(false);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <FileText className="h-5 w-5 shrink-0 text-primary" />

                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-medium">
                          {resume.filename}
                        </p>

                        <p className="mt-1 text-xs text-muted-foreground">
                          Resume ID: {resume.id}
                        </p>
                      </div>

                      {selected && (
                        <Check className="h-5 w-5 shrink-0 text-primary" />
                      )}
                    </button>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={deleting}
                      aria-label={`Delete ${resume.filename}`}
                      title="Delete resume"
                      onClick={() => {
                        setError("");
                        setConfirmResume(resume);
                      }}
                      className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      {deleting ? (
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(confirmResume)}
        onOpenChange={(isOpen) => {
          if (!isOpen && !deletingId) {
            setConfirmResume(null);
            setError("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete resume?</DialogTitle>

            <DialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-medium text-foreground">
                {confirmResume?.filename}
              </span>
              ? This action cannot be undone. Associated analyses will also
              be deleted if cascading deletion is configured on the backend.
            </DialogDescription>
          </DialogHeader>

          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={Boolean(deletingId)}
              onClick={() => {
                setConfirmResume(null);
                setError("");
              }}
            >
              Cancel
            </Button>

            <Button
              type="button"
              variant="destructive"
              disabled={Boolean(deletingId)}
              onClick={handleDelete}
            >
              {deletingId ? (
                <>
                  <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}