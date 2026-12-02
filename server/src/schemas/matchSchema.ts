import { z } from "zod";

export const matchRequestSchema = z.object({
  candidate: z.object({
    candidateName: z.string().min(1),
    experienceLevel: z.enum(["ENTRY", "MID", "SENIOR", "LEAD"]),
    summary: z.string().nullable().optional(),
    technicalSkills: z.array(z.string()),
    workExperience: z.array(
      z.object({
        company: z.string(),
        role: z.string(),
        startDate: z.string().nullable().optional(),
        endDate: z.string().nullable().optional(),
        keyHighlights: z.array(z.string()),
      })
    ),
    education: z
      .array(
        z.object({
          institution: z.string(),
          degree: z.string(),
          graduationYear: z.number().nullable().optional(),
        })
      )
      .optional(),
  }),
  jobDescription: z
    .string()
    .trim()
    .min(30, "Job description must be at least 30 characters")
    .max(12000, "Job description cannot exceed 12,000 characters"),
});

export const matchAnalysisSchema = z.object({
  matchScore: z.number().min(0).max(100),
  verdict: z.enum(["STRONG_FIT", "GOOD_FIT", "PARTIAL_FIT", "LOW_FIT"]),
  summary: z.string().min(10),
  matchedSkills: z.array(z.string()),
  missingSkills: z.array(z.string()),
  strengths: z.array(z.string()).min(1),
  gapsAndRisks: z.array(z.string()),
  interviewQuestions: z
    .array(
      z.object({
        question: z.string().min(10),
        focusArea: z.string().min(2),
      })
    )
    .min(1)
    .max(5),
});

export type MatchAnalysis = z.infer<typeof matchAnalysisSchema>;
