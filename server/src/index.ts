import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import { ai } from './lib/gemini';
import { connectDB } from './lib/db';
import { Conversation } from './models/Conversation';
import { generateConversationTitle } from './lib/titleGenerator';
import { CHAT_FUNCTION_DECLARATIONS, executeChatTool } from './lib/chatTools';
import extractRoutes from './routes/extractRoutes';

dotenv.config();

const app = express();
const port: number = parseInt(process.env.PORT || '5000', 10);
const clientUrl: string = process.env.CLIENT_URL || 'http://localhost:5173';

// Enable trust proxy for reverse proxies (Render, Vercel)
app.set('trust proxy', 1);

// Helper for stepped backoff delays
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Priority fallback cascade across your available Google AI Studio quota buckets
const CHAT_FALLBACK_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
];

function isQuotaOrTransientError(err: any): boolean {
  const msg = err?.message || String(err);
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('Quota exceeded') ||
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand')
  );
}

// 1. Rate Limiting Configurations
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many requests from this IP, please try again after 15 minutes.',
  },
});

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'AI usage quota reached. Please wait a minute before making more requests.',
  },
});

// 2. Middleware configuration
app.use(
  cors({
    origin: clientUrl,
    methods: ['GET', 'POST', 'DELETE'],
    credentials: true,
  })
);

app.use(express.json({ limit: '10mb' }));

// Apply global rate limiting to all /api routes
app.use('/api', globalLimiter);

// Protected extraction routes with AI limiter
app.use('/api', aiLimiter, extractRoutes);

// Health check route
app.get('/api/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', message: 'Backend is running smoothly' });
});

// 3. List all conversations (for sidebar)
app.get('/api/conversations', async (req: Request, res: Response): Promise<void> => {
  try {
    const list = await Conversation.find({}, '_id title updatedAt createdAt')
      .sort({ updatedAt: -1 })
      .lean();
    res.status(200).json(list);
  } catch (error: any) {
    console.error('Fetch conversations error:', error?.message || error);
    res.status(500).json({ error: error?.message || 'Failed to fetch conversations.' });
  }
});

// 4. Create a new conversation session
app.post('/api/conversations', async (req: Request, res: Response): Promise<void> => {
  try {
    const { title } = req.body;
    const conversation = await Conversation.create({
      title: title || 'New Conversation',
      messages: [],
    });
    res.status(201).json(conversation);
  } catch (error: any) {
    console.error('Create conversation error:', error?.message || error);
    res.status(500).json({ error: error?.message || 'Failed to create conversation.' });
  }
});

// 5. Get a specific conversation with all messages
app.get('/api/conversations/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const conversation = await Conversation.findById(id);

    if (!conversation) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }

    res.status(200).json(conversation);
  } catch (error: any) {
    console.error('Fetch conversation error:', error?.message || error);
    res.status(500).json({ error: error?.message || 'Failed to fetch conversation.' });
  }
});

// 6. Delete a conversation and its messages
app.delete('/api/conversations/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const deletedConversation = await Conversation.findByIdAndDelete(id);

    if (!deletedConversation) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }

    res.status(200).json({ success: true, message: 'Conversation deleted successfully.' });
  } catch (error: any) {
    console.error('Delete conversation error:', error?.message || error);
    res.status(500).json({ error: error?.message || 'Failed to delete conversation.' });
  }
});

// 7. Streaming chat route with multi-turn memory, parameter controls, & Stage 3 Tool Calling
interface ChatRequestBody {
  conversationId: string;
  prompt: string;
  temperature?: number;
  maxOutputTokens?: number;
  systemInstruction?: string;
  enableTools?: boolean;
}

app.post(
  '/api/chat',
  aiLimiter,
  async (req: Request<{}, {}, ChatRequestBody>, res: Response): Promise<void> => {
    try {
      const {
        conversationId,
        prompt,
        temperature,
        maxOutputTokens,
        systemInstruction,
        enableTools = true,
      } = req.body;

      if (!conversationId || typeof conversationId !== 'string') {
        res.status(400).json({ error: 'Bad Request: "conversationId" is required.' });
        return;
      }

      if (!prompt || typeof prompt !== 'string' || prompt.trim() === '') {
        res.status(400).json({ error: 'Bad Request: "prompt" must be a non-empty string.' });
        return;
      }

      // Fetch conversation from MongoDB
      const conversation = await Conversation.findById(conversationId);
      if (!conversation) {
        res.status(404).json({ error: 'Conversation not found.' });
        return;
      }

      // Check Turn 1 BEFORE pushing user prompt
      const isFirstTurn = conversation.messages.length === 0;

      // Append incoming user prompt
      const userMessage = {
        role: 'user' as const,
        content: prompt.trim(),
        createdAt: new Date(),
      };
      conversation.messages.push(userMessage);

      // Map messages into Gemini's multi-turn format
      const formattedContents: Array<{ role: string; parts: Array<Record<string, unknown>> }> =
        conversation.messages.map((msg) => ({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.content }],
        }));

      const safeTemp =
        typeof temperature === 'number' && !Number.isNaN(temperature)
          ? Math.min(2, Math.max(0, temperature))
          : 0.7;
      const safeMaxTokens =
        typeof maxOutputTokens === 'number' && !Number.isNaN(maxOutputTokens)
          ? Math.min(8192, Math.max(128, Math.round(maxOutputTokens)))
          : 2048;
      const baseInstruction =
        typeof systemInstruction === 'string' && systemInstruction.trim()
          ? systemInstruction.trim()
          : 'You are a helpful, knowledgeable AI assistant. Keep responses clear, helpful, and concise.';
      const effectiveSystemInstruction = enableTools
        ? `${baseInstruction}\n\nYou have access to live MongoDB candidate database tools (search_candidates, get_candidate_stats). Use them whenever the user asks about stored candidates, resumes, skills in the database, or hiring stats.`
        : baseInstruction;

      // HTTP Streaming headers (prevent reverse-proxy buffering on Render)
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Transfer-Encoding', 'chunked');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');

      const streamWithFailover = async (
        contents: Array<{ role: string; parts: Array<Record<string, unknown>> }>,
        allowTools: boolean
      ) => {
        for (const modelCandidate of CHAT_FALLBACK_MODELS) {
          try {
            console.log(`[ChatStream] Attempting generation via: ${modelCandidate}`);
            const stream = await ai.models.generateContentStream({
              model: modelCandidate,
              contents: contents as any,
              config: {
                systemInstruction: effectiveSystemInstruction,
                temperature: safeTemp,
                maxOutputTokens: safeMaxTokens,
                ...(allowTools
                  ? { tools: [{ functionDeclarations: CHAT_FUNCTION_DECLARATIONS }] }
                  : {}),
              },
            });
            console.log(`[ChatStream] Successfully streaming using: ${modelCandidate}`);
            return stream;
          } catch (err: any) {
            if (isQuotaOrTransientError(err)) {
              console.warn(
                `[Failover] Model ${modelCandidate} reached quota limit or is congested. Cascading to next candidate...`
              );
              await sleep(500);
              continue;
            }
            throw err;
          }
        }
        throw new Error(
          'All configured Gemini models have exhausted their quotas or are temporarily unavailable.'
        );
      };

      let completeReply = '';
      const responseStream = await streamWithFailover(formattedContents, enableTools);
      const pendingFunctionCalls: Array<{ name: string; args?: Record<string, unknown> }> = [];

      for await (const chunk of responseStream) {
        if (chunk.functionCalls && chunk.functionCalls.length > 0) {
          for (const fc of chunk.functionCalls) {
            if (fc.name) {
              pendingFunctionCalls.push({
                name: fc.name,
                args: (fc.args as Record<string, unknown>) || {},
              });
            }
          }
        }
        const text = chunk.text;
        if (text) {
          completeReply += text;
          res.write(text);
        }
      }

      // Stage 3: Execute any requested function calls against MongoDB and stream grounded follow-up
      if (pendingFunctionCalls.length > 0) {
        const toolCallNotice = pendingFunctionCalls
          .map((fc) => `\`${fc.name}(${JSON.stringify(fc.args || {})})\``)
          .join(', ');
        const banner = `> **DB Tool Executed:** ${toolCallNotice}\n\n`;
        completeReply += banner;
        res.write(banner);

        formattedContents.push({
          role: 'model',
          parts: pendingFunctionCalls.map((fc) => ({
            functionCall: { name: fc.name, args: fc.args || {} },
          })),
        });

        const functionResponseParts: Array<Record<string, unknown>> = [];
        for (const fc of pendingFunctionCalls) {
          const toolResult = await executeChatTool(fc.name, fc.args || {});
          functionResponseParts.push({
            functionResponse: {
              name: fc.name,
              response: toolResult,
            },
          });
        }

        formattedContents.push({
          role: 'user',
          parts: functionResponseParts,
        });

        const followUpStream = await streamWithFailover(formattedContents, false);
        for await (const chunk of followUpStream) {
          const text = chunk.text;
          if (text) {
            completeReply += text;
            res.write(text);
          }
        }
      }

      // Save complete model reply to conversation history
      conversation.messages.push({
        role: 'assistant',
        content: completeReply.trim(),
        createdAt: new Date(),
      });

      // Auto-generate clean title if this was Turn 1
      if (isFirstTurn) {
        try {
          const smartTitle = await generateConversationTitle(prompt.trim());
          console.log(`[AutoTitler] Generated: "${smartTitle}"`);
          conversation.title = smartTitle;
        } catch (titleErr) {
          console.warn('[AutoTitler] Generation fallback triggered:', titleErr);
          conversation.title = prompt.trim().slice(0, 30);
        }
      }

      await conversation.save();
      res.end();
    } catch (error: any) {
      console.error('Chat error:', error?.message || error);

      if (!res.headersSent) {
        res.status(500).json({
          error: error?.message || 'Internal Server Error: Failed to process chat.',
        });
      } else {
        res.end();
      }
    }
  }
);

// Connect to MongoDB, then boot Express
connectDB().then(() => {
  app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
  });
});