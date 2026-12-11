"use client";

import { useEffect, useId, useMemo, type ChangeEvent } from "react";
import { Camera, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PHOTO_ACCEPTED_TYPES, describePhotoProblem } from "@/lib/storage/photo-rules";

type PhotoPickerProps = {
  file: File | null;
  error: string | null;
  disabled: boolean;
  onChange: (file: File | null) => void;
  onError: (message: string | null) => void;
  required: boolean;
};

// Lets the employee take a photo with the tablet camera or pick one from the gallery.
// Shows a preview and a remove button. The preview URL is released when the file changes.
export function PhotoPicker({
  file,
  error,
  disabled,
  onChange,
  onError,
  required,
}: PhotoPickerProps) {
  const inputId = useId();
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function handlePick(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!picked) return;
    const problem = describePhotoProblem(picked);
    if (problem) {
      onChange(null);
      onError(problem);
      return;
    }
    onError(null);
    onChange(picked);
  }

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={inputId} className="text-base">
        Photo {required ? "(required)" : "(optional)"}
      </Label>

      {previewUrl ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {/* Local object URL from the file the user just picked, so next/image does not apply. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="Preview of the photo you chose"
            className="h-40 w-full rounded-lg border border-border object-cover sm:w-56"
          />
          <Button
            type="button"
            variant="outline"
            className="min-h-11 gap-2 px-4 text-base"
            disabled={disabled}
            onClick={() => onChange(null)}
          >
            <X className="size-5" aria-hidden="true" />
            Remove photo
          </Button>
        </div>
      ) : (
        <div>
          <input
            id={inputId}
            type="file"
            accept={PHOTO_ACCEPTED_TYPES.join(",")}
            capture="environment"
            disabled={disabled}
            onChange={handlePick}
            className="peer sr-only"
            aria-describedby={error ? `${inputId}-error` : undefined}
          />
          <label
            htmlFor={inputId}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-input bg-background px-4 text-base font-medium hover:bg-accent peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"
          >
            <Camera className="size-5" aria-hidden="true" />
            Take or choose photo
          </label>
        </div>
      )}

      {error ? (
        <p id={`${inputId}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
