// server/src/routes/extractRoutes.ts
import { Router, Request, Response } from "express";
import { extractRequestSchema } from "../schemas/extractRequestSchema";
import { matchRequestSchema, matchAnalysisSchema } from "../schemas/matchSchema";
import { extractWithRetry } from "../retryExtractor";
import { cleanJsonString } from "../extractor";
import { ai } from "../lib/gemini";
import { Extraction } from "../models/Extraction";

const router = Router();

// POST /api/extract - Parses resume, validates with Zod, saves to MongoDB
router.post("/extract", async (req: Request, res: Response): Promise<void> => {
  try {
    const bodyValidation = extractRequestSchema.safeParse(req.body);

    if (!bodyValidation.success) {
      res.status(400).json({
        success: false,
        error: "Invalid request payload",
        details: bodyValidation.error.flatten().fieldErrors,
      });
      return;
    }

    const { text } = bodyValidation.data;

    // Run extraction with Zod auto-retry
    const extractionResult = await extractWithRetry(text, 2);

    if (!extractionResult.success || !extractionResult.data) {
      res.status(422).json({
        success: false,
        error: extractionResult.error || "Failed to extract valid resume data",
        zodErrors: extractionResult.zodErrors,
      });
      return;
    }

    // Save validated candidate to MongoDB
    const savedRecord = await Extraction.create({
      rawText: text,
      candidate: extractionResult.data,
    });

    res.status(200).json({
      success: true,
      data: savedRecord,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("Unhandled error in /api/extract:", message);
    res.status(500).json({
      success: false,
      error: "Internal Server Error during resume extraction",
    });
  }
});

// GET /api/extractions - Retrieve all saved candidate profiles
router.get("/extractions", async (_req: Request, res: Response): Promise<void> => {
  try {
    const records = await Extraction.find({})
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      count: records.length,
      data: records,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("Error fetching extractions:", message);
    res.status(500).json({
      success: false,
      error: "Failed to retrieve extractions",
    });
  }
});

// DELETE /api/extractions/:id - Delete an extraction record
router.delete("/extractions/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const deleted = await Extraction.findByIdAndDelete(id);

    if (!deleted) {
      res.status(404).json({
        success: false,
        error: "Extraction not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Extraction deleted successfully.",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("Error deleting extraction:", message);
    res.status(500).json({
      success: false,
      error: "Failed to delete extraction.",
    });
  }
});

// POST /api/match - Evaluate a structured candidate against a Job Description
router.post("/match", async (req: Request, res: Response): Promise<void> => {
  try {
    const parsedBody = matchRequestSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({
        success: false,
        error: "Invalid match request payload",
        details: parsedBody.error.flatten().fieldErrors,
      });
      return;
    }

    const { candidate, jobDescription } = parsedBody.data;

    const systemInstruction = `You are a Principal Technical Recruiter and Engineering Hiring Manager.
Compare the provided structured candidate profile against the Job Description and return ONLY a valid JSON object matching this exact structure:
{
  "matchScore": integer 0-100,
  "verdict": strictly one of ["STRONG_FIT", "GOOD_FIT", "PARTIAL_FIT", "LOW_FIT"],
  "summary": concise 2-3 sentence assessment,
  "matchedSkills": array of skills the candidate has that match the JD,
  "missingSkills": array of required/preferred skills from the JD that are missing or unclear,
  "strengths": array of 2-4 concrete strengths based on the candidate's experience,
  "gapsAndRisks": array of 1-3 potential gaps or risks,
  "interviewQuestions": array of 3 objects, each with "question" (tailored technical question probing their gaps/depth) and "focusArea" (short topic label)
}`;

    const prompt = `CANDIDATE PROFILE:\n${JSON.stringify(candidate, null, 2)}\n\nJOB DESCRIPTION:\n${jobDescription}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });

    const rawText = response?.text || "";
    const cleaned = cleanJsonString(rawText);
    const jsonObj = JSON.parse(cleaned);
    const validated = matchAnalysisSchema.safeParse(jsonObj);

    if (!validated.success) {
      res.status(422).json({
        success: false,
        error: "Match analysis failed Zod schema validation",
        zodErrors: validated.error.format(),
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: validated.data,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("Error in /api/match:", message);
    res.status(500).json({
      success: false,
      error: message || "Failed to analyze candidate job match.",
    });
  }
});

export default router;