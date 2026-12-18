"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  MapPin,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  CAMPUS_LOCATIONS,
  ITEM_CATEGORIES,
  MAX_IMAGE_SIZE_BYTES,
} from "@/lib/constants";
import {
  foundReportSchema,
  lostReportSchema,
  validateImageFile,
} from "@/lib/validations/schemas";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast-provider";

interface ReportFormProps {
  mode: "lost" | "found";
  configured: boolean;
}

export function ReportForm({ mode, configured }: ReportFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const isLost = mode === "lost";

  const today = new Date().toISOString().slice(0, 10);

  const [itemName, setItemName] = React.useState("");
  const [category, setCategory] = React.useState<string>(ITEM_CATEGORIES[0]);
  const [description, setDescription] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [reportDate, setReportDate] = React.useState(today);
  const [color, setColor] = React.useState("");
  const [brand, setBrand] = React.useState("");
  const [model, setModel] = React.useState("");
  const [identifyingDetails, setIdentifyingDetails] = React.useState("");
  const [imageUrl, setImageUrl] = React.useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    const check = validateImageFile(file);
    if (!check.valid) {
      setError(check.error ?? "Invalid image file");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("bucket", "item-images");

    setUploadingImage(true);
    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to upload image");
      } else {
        setImageUrl(data.url);
        toast({
          type: "success",
          title: "Image uploaded",
          description: "Photo attached to your report.",
        });
      }
    } catch {
      setError("Network error while uploading image.");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const payload = isLost
      ? {
          item_name: itemName,
          category,
          description,
          last_seen_location: location,
          date_lost: reportDate,
          image_url: imageUrl ?? "",
          identifying_details: identifyingDetails,
          color,
          brand,
          model,
        }
      : {
          item_name: itemName,
          category,
          description,
          found_location: location,
          date_found: reportDate,
          image_url: imageUrl ?? "",
          identifying_details: identifyingDetails,
          color,
          brand,
          model,
        };

    const parsed = isLost
      ? lostReportSchema.safeParse(payload)
      : foundReportSchema.safeParse(payload);

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please review required fields.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/reports/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Could not submit report.");
        setSubmitting(false);
        return;
      }

      const matchCount = data.matching?.matchesSaved ?? 0;
      toast({
        type: "success",
        title: isLost ? "Lost item reported" : "Found item reported",
        description:
          matchCount > 0
            ? `Matching engine detected ${matchCount} potential match${
                matchCount === 1 ? "" : "es"
              }!`
            : "Your report is live and monitored for incoming matches.",
      });

      router.push(`/items/${mode}/${data.report.id}`);
      router.refresh();
    } catch {
      setError("Network error while submitting report.");
      setSubmitting(false);
    }
  };

  return (
    <Card className="mx-auto max-w-3xl">
      <CardHeader className="border-b border-zinc-100 dark:border-zinc-800 pb-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle className="text-xl">
              {isLost ? "Report a Lost Item" : "Report a Found Item"}
            </CardTitle>
            <CardDescription className="mt-1">
              {isLost
                ? "Provide clear details so our matching engine can compare against campus found reports."
                : "Describe the item you found. Keep sensitive verification clues in Identifying Details."}
            </CardDescription>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
              isLost
                ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Auto-Match Enabled
          </span>
        </div>
      </CardHeader>

      <CardContent className="pt-6">
        {!configured && (
          <div className="mb-5 flex items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-800 dark:text-amber-300">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Supabase environment variables are not configured yet. Configure{" "}
              <code className="font-mono">.env.local</code> to submit reports to the database.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="itemName"
                className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Item Name <span className="text-rose-500">*</span>
              </label>
              <Input
                id="itemName"
                placeholder={
                  isLost
                    ? "e.g. Black Nike Water Bottle"
                    : "e.g. Matte Black Water Bottle"
                }
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="category"
                className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Category <span className="text-rose-500">*</span>
              </label>
              <Select
                id="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="description"
              className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Detailed Description <span className="text-rose-500">*</span>
            </label>
            <Textarea
              id="description"
              placeholder={
                isLost
                  ? "Describe appearance, stickers, scratches, size, or anything distinctive..."
                  : "Describe general appearance and condition where you found it..."
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
            <p className="text-[11px] text-zinc-400">
              Minimum 10 characters. Rich descriptions significantly improve automatic matching accuracy.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="location"
                className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                {isLost ? "Last Seen Location" : "Found Location"}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                <Input
                  id="location"
                  list="campus-locations-list"
                  placeholder="e.g. Main Campus Library, 2nd Floor"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="pl-9"
                  required
                />
                <datalist id="campus-locations-list">
                  {CAMPUS_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reportDate"
                className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                {isLost ? "Date Lost" : "Date Found"}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <Input
                id="reportDate"
                type="date"
                max={today}
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Distinctive Attributes */}
          <div className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 p-4 space-y-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                Distinctive Attributes (Boosts Match Precision)
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="color"
                  className="text-xs font-medium text-zinc-600 dark:text-zinc-400"
                >
                  Color
                </label>
                <Input
                  id="color"
                  placeholder="e.g. Black"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="brand"
                  className="text-xs font-medium text-zinc-600 dark:text-zinc-400"
                >
                  Brand
                </label>
                <Input
                  id="brand"
                  placeholder="e.g. Nike / Apple"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="model"
                  className="text-xs font-medium text-zinc-600 dark:text-zinc-400"
                >
                  Model / Variant
                </label>
                <Input
                  id="model"
                  placeholder="e.g. AirPods Pro 2"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Item Image Upload */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Item Image (Optional — JPEG, PNG, WebP up to{" "}
              {Math.round(MAX_IMAGE_SIZE_BYTES / (1024 * 1024))} MB)
            </label>

            {imageUrl ? (
              <div className="relative flex items-center gap-4 rounded-xl border border-zinc-200 dark:border-zinc-800 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt="Uploaded item preview"
                  className="h-20 w-24 rounded-lg object-cover"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    Image uploaded successfully
                  </p>
                  <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                    {imageUrl}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setImageUrl(null)}
                >
                  <Trash2 className="h-4 w-4 text-rose-500" />
                </Button>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-900/40 px-4 py-6 hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors">
                {uploadingImage ? (
                  <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                    Uploading image to Supabase Storage...
                  </div>
                ) : (
                  <>
                    <ImagePlus className="h-6 w-6 text-zinc-400" />
                    <span className="mt-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Click to upload an item photo
                    </span>
                    <span className="mt-0.5 text-[11px] text-zinc-400">
                      PNG, JPG, or WebP (max 5 MB)
                    </span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  disabled={uploadingImage || !configured}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="identifyingDetails"
              className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Additional Identifying Details
            </label>
            <Textarea
              id="identifyingDetails"
              placeholder={
                isLost
                  ? "Engravings, lockscreen wallpaper, keychain attachment, or serial suffix..."
                  : "Any markings or details helpful during claim verification..."
              }
              value={identifyingDetails}
              onChange={(e) => setIdentifyingDetails(e.target.value)}
              className="min-h-[84px]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={submitting}
              disabled={!configured || uploadingImage}
              size="lg"
            >
              {isLost ? "Submit Lost Report" : "Submit Found Report"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
