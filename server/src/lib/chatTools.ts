import { Type, FunctionDeclaration } from "@google/genai";
import { Extraction } from "../models/Extraction";

export const CHAT_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "search_candidates",
    description:
      "Search saved candidate resumes in MongoDB by technical skill, experience level, or candidate name.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        skill: {
          type: Type.STRING,
          description: "Technical skill to filter by (case-insensitive), e.g., 'TypeScript', 'Docker', 'Go'.",
        },
        experienceLevel: {
          type: Type.STRING,
          description: "Experience level filter: ENTRY, MID, SENIOR, or LEAD.",
          enum: ["ENTRY", "MID", "SENIOR", "LEAD"],
        },
        nameQuery: {
          type: Type.STRING,
          description: "Partial candidate name to search for (case-insensitive).",
        },
      },
    },
  },
  {
    name: "get_candidate_stats",
    description:
      "Get aggregate statistics from the MongoDB candidate database: total count, breakdown by experience level, and most common technical skills.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
];

export async function executeChatTool(
  name: string,
  args: Record<string, unknown> = {}
): Promise<Record<string, unknown>> {
  if (name === "search_candidates") {
    const filter: Record<string, unknown> = {};

    if (typeof args.skill === "string" && args.skill.trim()) {
      filter["candidate.technicalSkills"] = {
        $regex: args.skill.trim(),
        $options: "i",
      };
    }

    if (
      typeof args.experienceLevel === "string" &&
      ["ENTRY", "MID", "SENIOR", "LEAD"].includes(args.experienceLevel.toUpperCase())
    ) {
      filter["candidate.experienceLevel"] = args.experienceLevel.toUpperCase();
    }

    if (typeof args.nameQuery === "string" && args.nameQuery.trim()) {
      filter["candidate.candidateName"] = {
        $regex: args.nameQuery.trim(),
        $options: "i",
      };
    }

    const records = await Extraction.find(filter)
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    return {
      count: records.length,
      candidates: records.map((r) => ({
        id: String(r._id),
        name: r.candidate.candidateName,
        experienceLevel: r.candidate.experienceLevel,
        location: r.candidate.location,
        email: r.candidate.email,
        summary: r.candidate.summary,
        technicalSkills: r.candidate.technicalSkills,
        latestRole: r.candidate.workExperience?.[0]
          ? `${r.candidate.workExperience[0].role} @ ${r.candidate.workExperience[0].company}`
          : null,
      })),
    };
  }

  if (name === "get_candidate_stats") {
    const records = await Extraction.find({}).lean();
    const levelCounts: Record<string, number> = {
      ENTRY: 0,
      MID: 0,
      SENIOR: 0,
      LEAD: 0,
    };
    const skillFreq: Record<string, number> = {};

    for (const rec of records) {
      const lvl = rec.candidate.experienceLevel;
      if (lvl) {
        levelCounts[lvl] = (levelCounts[lvl] || 0) + 1;
      }
      for (const skill of rec.candidate.technicalSkills || []) {
        const normalized = skill.trim();
        if (normalized) {
          skillFreq[normalized] = (skillFreq[normalized] || 0) + 1;
        }
      }
    }

    const topSkills = Object.entries(skillFreq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([skill, count]) => ({ skill, count }));

    return {
      totalCandidates: records.length,
      experienceBreakdown: levelCounts,
      topSkills,
    };
  }

  return { error: `Unknown tool: ${name}` };
}
