"use client";

import { useState } from "react";
import { Flag, X, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { REPORT_REASONS } from "@/lib/constants";
import type { Report } from "@/types/database";

interface ReportModalProps {
  targetType: Report["target_type"];
  targetId: string;
  targetLabel?: string;
  onClose: () => void;
}

export function ReportModal({ targetType, targetId, targetLabel, onClose }: ReportModalProps) {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setError("Please sign in to submit a report.");
        setSubmitting(false);
        return;
      }

      const { error: insertErr } = await supabase.from("reports").insert({
        reporter_id: user.id,
        target_type: targetType,
        target_id: targetId,
        reason,
        details: details.trim(),
      });

      if (insertErr) throw insertErr;
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit report.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#ECE7E8] max-w-md w-full p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-[#681C32] font-semibold">
            <Flag className="w-4 h-4" />
            <span>Report {targetLabel || targetType}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="p-1.5 rounded-lg text-[#777777] hover:bg-[#F5F5F5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="text-center py-4">
            <CheckCircle2 className="w-10 h-10 text-[#681C32] mx-auto mb-3" />
            <p className="font-semibold text-[#252525]">Thank you for helping keep NIVO safe</p>
            <p className="text-sm text-[#777777] mt-1">
              Our moderation team will review this report promptly.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 px-5 py-2.5 rounded-xl bg-[#681C32] text-white text-sm font-medium hover:bg-[#531527]"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#252525] mb-1.5">
                Why are you reporting this?
              </label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3 py-2.5 text-sm text-[#252525] focus:outline-none focus:border-[#681C32]"
              >
                {REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#252525] mb-1.5">
                Additional context (optional)
              </label>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Share details that can help moderators review this safely..."
                className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3 py-2.5 text-sm text-[#252525] focus:outline-none focus:border-[#681C32]"
              />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[#E5E0E2] text-sm font-medium text-[#252525] hover:bg-[#F5F5F5]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#681C32] text-white text-sm font-medium hover:bg-[#531527] disabled:opacity-60"
              >
                {submitting ? "Submitting..." : "Submit Report"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
