import type { ReactionType, ResourceCategory, ResourceType } from "@/types/database";

export const LEARNING_CATEGORIES: ResourceCategory[] = [
  "Programming",
  "Mathematics",
  "Science",
  "Artificial Intelligence",
  "Computer Science",
  "Engineering",
  "Languages",
  "Career Development",
  "Communication Skills",
  "General Knowledge",
];

export const RESOURCE_TYPES: { value: ResourceType; label: string }[] = [
  { value: "notes", label: "Study Notes" },
  { value: "pdf", label: "PDF Guide" },
  { value: "tutorial", label: "Programming Tutorial" },
  { value: "video", label: "Educational Video" },
  { value: "website", label: "Learning Website" },
  { value: "career", label: "Career Resource" },
  { value: "skill", label: "Skill Development" },
];

export const REACTION_OPTIONS: { type: ReactionType; label: string; emoji: string }[] = [
  { type: "like", label: "Like", emoji: "👍" },
  { type: "helpful", label: "Helpful!", emoji: "💡" },
  { type: "insightful", label: "Insightful", emoji: "🧠" },
  { type: "celebrate", label: "Great Progress!", emoji: "🎉" },
];

export const POSITIVE_EMOJIS = ["📚", "💡", "🎯", "✨", "👏", "🙌", "🔥", "🧠", "🚀", "🎓", "✅", "💬"];

export const LEARNING_PROMPTS = [
  "Share What You Know",
  "Discover Something New",
  "Keep Learning",
  "Grow Together",
  "Save for Learning",
  "Join the Discussion",
  "Great Progress!",
  "Well Shared!",
];

export const SUGGESTED_COMMUNITY_SEEDS = [
  "Python Learners",
  "Java Developers",
  "English Learning",
  "AI Community",
  "Mathematics",
  "Career Preparation",
];

export const REPORT_REASONS = [
  "Spam or misleading content",
  "Harassment or disrespectful behavior",
  "Inappropriate or unsafe content for learners",
  "Minor safety concern",
  "Plagiarism or copyright violation",
  "Other",
];
