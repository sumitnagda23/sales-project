import { GoogleGenAI, Type } from '@google/genai';
import type { Request, Response, Router } from 'express';
import express from 'express';
import { getCrmState } from './crmStore.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add a valid key in Settings > Secrets to run AI workflows.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function handleAiError(res: Response, err: unknown) {
  console.error('Gemini API error:', err);
  const message =
    err instanceof Error ? err.message : 'Unexpected error communicating with Gemini API.';
  const status = message.includes('GEMINI_API_KEY') ? 400 : 500;
  res.status(status).json({ error: message });
}

export function createAiRouter(): Router {
  const router = express.Router();

  // 1. Analyze Deal Risk & Next-Best Actions
  router.post('/analyze-deal', async (req: Request, res: Response) => {
    try {
      const { dealId } = req.body as { dealId?: string };
      if (!dealId) {
        res.status(400).json({ error: 'dealId is required.' });
        return;
      }

      const state = getCrmState();
      const deal = state.deals.find((d) => d.id === dealId);
      if (!deal) {
        res.status(404).json({ error: 'Deal not found.' });
        return;
      }

      const contact = state.contacts.find((c) => c.id === deal.primaryContactId);
      const recentActivities = state.activities
        .filter((a) => a.dealId === deal.id)
        .slice(0, 8);

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: JSON.stringify({
          deal,
          primaryContact: contact,
          recentActivities,
          currentDate: new Date().toISOString(),
        }),
        config: {
          systemInstruction:
            'You are a senior Enterprise Revenue Operations & Sales Strategy Advisor. Analyze the CRM deal record, MEDDIC completeness, days in stage, and activity recency. Return sharp, concrete, actionable sales guidance without generic fluff.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              riskLevel: {
                type: Type.STRING,
                enum: ['Healthy', 'Watch', 'At Risk'],
              },
              recommendedProbability: {
                type: Type.INTEGER,
                description: 'Realistic win probability percentage from 0 to 100',
              },
              momentumSummary: {
                type: Type.STRING,
                description: 'Two-sentence executive assessment of deal momentum and MEDDIC gaps.',
              },
              riskSignals: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Up to 3 concrete risk or blocker signals grounded in the data.',
              },
              nextBestActions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    ownerActionType: {
                      type: Type.STRING,
                      enum: ['email', 'task', 'meeting'],
                    },
                    priority: {
                      type: Type.STRING,
                      enum: ['High', 'Medium'],
                    },
                    rationale: { type: Type.STRING },
                  },
                  required: ['title', 'ownerActionType', 'priority', 'rationale'],
                },
              },
            },
            required: [
              'riskLevel',
              'recommendedProbability',
              'momentumSummary',
              'riskSignals',
              'nextBestActions',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        analyzedAt: new Date().toISOString(),
        ...parsed,
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 2. Draft Personalized Sales Email
  router.post('/draft-email', async (req: Request, res: Response) => {
    try {
      const { contactId, dealId, tone, objective } = req.body as {
        contactId?: string;
        dealId?: string;
        tone?: string;
        objective?: string;
      };

      const state = getCrmState();
      const contact = contactId
        ? state.contacts.find((c) => c.id === contactId)
        : undefined;
      const deal = dealId ? state.deals.find((d) => d.id === dealId) : undefined;
      const resolvedContact =
        contact ??
        (deal ? state.contacts.find((c) => c.id === deal.primaryContactId) : undefined);

      if (!resolvedContact) {
        res.status(400).json({ error: 'Valid contactId or dealId is required.' });
        return;
      }

      const recentActivities = state.activities
        .filter((a) => a.contactId === resolvedContact.id || (deal && a.dealId === deal.id))
        .slice(0, 5);

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: JSON.stringify({
          recipient: resolvedContact,
          deal: deal ?? null,
          recentActivities,
          requestedTone: tone || 'Executive Brief',
          objective: objective || 'Advance deal to clear next milestone',
          senderName: 'Claire Vance',
          senderRole: 'Enterprise Account Executive, Meridian',
        }),
        config: {
          systemInstruction:
            'Draft a crisp, high-converting B2B enterprise sales email grounded strictly in the provided recipient role, intent signals, and deal context. Keep body under 140 words, direct, human, no buzzwords or fake flattery.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subject: { type: Type.STRING },
              body: { type: Type.STRING },
              rationale: {
                type: Type.STRING,
                description: 'One sentence explaining why this framing fits the buyer stage.',
              },
            },
            required: ['subject', 'body', 'rationale'],
          },
        },
      });

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 3. Call & Meeting Transcript Analyzer (MEDDIC Extraction)
  router.post('/analyze-transcript', async (req: Request, res: Response) => {
    try {
      const { transcript, title, dealId } = req.body as {
        transcript?: string;
        title?: string;
        dealId?: string;
      };

      if (!transcript || transcript.trim().length < 30) {
        res.status(400).json({ error: 'Please provide a call transcript (at least 30 characters).' });
        return;
      }

      const state = getCrmState();
      const deal = dealId ? state.deals.find((d) => d.id === dealId) : undefined;

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: JSON.stringify({
          callTitle: title || 'Sales Call Transcript',
          linkedDeal: deal ?? null,
          rawTranscript: transcript,
        }),
        config: {
          systemInstruction:
            'You are a Revenue Intelligence analyst. Extract structured MEDDIC qualification, buyer sentiment, explicit objections, recommended pipeline stage, and concrete action items from the sales call transcript. Be factual and cite specifics mentioned in the transcript.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: { type: Type.STRING },
              sentiment: {
                type: Type.STRING,
                enum: ['Positive', 'Neutral', 'Cautious'],
              },
              objections: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              recommendedStage: {
                type: Type.STRING,
                enum: [
                  'Discovery',
                  'Qualification',
                  'Proposal',
                  'Negotiation',
                  'Closed Won',
                  'Closed Lost',
                ],
              },
              meddicExtracted: {
                type: Type.OBJECT,
                properties: {
                  metrics: { type: Type.STRING },
                  economicBuyer: { type: Type.STRING },
                  decisionCriteria: { type: Type.STRING },
                  decisionProcess: { type: Type.STRING },
                  identifyPain: { type: Type.STRING },
                  champion: { type: Type.STRING },
                },
                required: [
                  'metrics',
                  'economicBuyer',
                  'decisionCriteria',
                  'decisionProcess',
                  'identifyPain',
                  'champion',
                ],
              },
              actionItems: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'executiveSummary',
              'sentiment',
              'objections',
              'recommendedStage',
              'meddicExtracted',
              'actionItems',
            ],
          },
        },
      });

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 4. Lead Qualification & Sequence Routing
  router.post('/score-lead', async (req: Request, res: Response) => {
    try {
      const { contactId } = req.body as { contactId?: string };
      if (!contactId) {
        res.status(400).json({ error: 'contactId is required.' });
        return;
      }

      const state = getCrmState();
      const contact = state.contacts.find((c) => c.id === contactId);
      if (!contact) {
        res.status(404).json({ error: 'Contact not found.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: JSON.stringify({
          contact,
          availableSequences: state.sequences.map((s) => ({
            id: s.id,
            name: s.name,
            targetPersona: s.targetPersona,
          })),
        }),
        config: {
          systemInstruction:
            'Evaluate B2B lead fit and buying intent. Return a calibrated 0-100 lead score, fit tier, concise rationale, and the single best sequence ID from availableSequences.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              leadScore: { type: Type.INTEGER },
              fitTier: {
                type: Type.STRING,
                enum: ['High Fit', 'Medium Fit', 'Nurture'],
              },
              recommendedSequenceId: { type: Type.STRING },
              rationale: { type: Type.STRING },
            },
            required: ['leadScore', 'fitTier', 'recommendedSequenceId', 'rationale'],
          },
        },
      });

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 5. Live Web-Grounded Account Intelligence (Google Search Grounding)
  router.post('/account-brief', async (req: Request, res: Response) => {
    try {
      const { company, dealTitle, contactTitle } = req.body as {
        company?: string;
        dealTitle?: string;
        contactTitle?: string;
      };
      if (!company?.trim()) {
        res.status(400).json({ error: 'company is required.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Research "${company}" for an enterprise B2B sales executive pitching "${dealTitle || 'Operations & Workflow Automation'}" to a ${contactTitle || 'VP/Executive'}. Provide a crisp 3-section executive brief in plain prose with short bullet points: (1) Business & Operational Context, (2) Likely Strategic Priorities & Triggers, (3) Three High-Leverage Discovery Questions. Keep it concise (under 220 words).`,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const chunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources = chunks
        .map((c) => c.web)
        .filter((w): w is { uri: string; title: string } => Boolean(w?.uri))
        .slice(0, 5)
        .map((w) => ({
          title: w.title || w.uri,
          uri: w.uri,
        }));

      res.json({
        company: company.trim(),
        generatedAt: new Date().toISOString(),
        summary: (response.text ?? 'No brief generated.').trim(),
        sources,
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 6. Objection Battlecard & Negotiation Coach
  router.post('/battlecard', async (req: Request, res: Response) => {
    try {
      const { dealId, objection } = req.body as {
        dealId?: string;
        objection?: string;
      };
      if (!dealId || !objection?.trim()) {
        res.status(400).json({ error: 'dealId and objection are required.' });
        return;
      }

      const state = getCrmState();
      const deal = state.deals.find((d) => d.id === dealId);
      if (!deal) {
        res.status(404).json({ error: 'Deal not found.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: JSON.stringify({
          deal: {
            title: deal.title,
            company: deal.company,
            value: deal.value,
            stage: deal.stage,
            meddic: deal.meddic,
          },
          buyerObjection: objection.trim(),
        }),
        config: {
          systemInstruction:
            'You are an enterprise deal desk & negotiation coach. Given the deal MEDDIC metrics and the buyer objection, craft a sharp, credible executive response with: reframe (validate and pivot to value), proofPoint (grounded in their metrics/criteria), and closingQuestion (advance commitment).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              objection: { type: Type.STRING },
              reframe: { type: Type.STRING },
              proofPoint: { type: Type.STRING },
              closingQuestion: { type: Type.STRING },
            },
            required: ['objection', 'reframe', 'proofPoint', 'closingQuestion'],
          },
        },
      });

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 7. AI-Tailored Sequence Step Personalization
  router.post('/personalize-step', async (req: Request, res: Response) => {
    try {
      const { sequenceId, contactId, stepIndex } = req.body as {
        sequenceId?: string;
        contactId?: string;
        stepIndex?: number;
      };

      const state = getCrmState();
      const seq = state.sequences.find((s) => s.id === sequenceId);
      const contact = state.contacts.find((c) => c.id === contactId);
      if (!seq || !contact) {
        res.status(404).json({ error: 'Sequence or contact not found.' });
        return;
      }

      const step = seq.steps[stepIndex ?? 0];
      if (!step) {
        res.status(400).json({ error: 'Sequence step not found.' });
        return;
      }

      const linkedDeal = state.deals.find((d) => d.primaryContactId === contact.id);

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: JSON.stringify({
          sequenceName: seq.name,
          step,
          contact,
          linkedDeal: linkedDeal ?? null,
        }),
        config: {
          systemInstruction:
            'Personalize this automated sales cadence step into a crisp, ready-to-send message or call talk-track tailored to the recipient role, company, intent signal, and any active deal MEDDIC context. Keep under 120 words.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subject: { type: Type.STRING },
              message: { type: Type.STRING },
            },
            required: ['subject', 'message'],
          },
        },
      });

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 8. Revenue Intelligence Copilot Query (Command Palette AI)
  router.post('/copilot-query', async (req: Request, res: Response) => {
    try {
      const { query } = req.body as { query?: string };
      if (!query?.trim()) {
        res.status(400).json({ error: 'query is required.' });
        return;
      }

      const state = getCrmState();
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: JSON.stringify({
          userQuery: query.trim(),
          deals: state.deals.map((d) => ({
            id: d.id,
            title: d.title,
            company: d.company,
            value: d.value,
            stage: d.stage,
            probability: d.probability,
            daysInStage: d.daysInStage,
            riskLevel: d.riskLevel,
            nextStep: d.nextStep,
          })),
          contacts: state.contacts.map((c) => ({
            id: c.id,
            name: c.name,
            title: c.title,
            company: c.company,
            leadScore: c.leadScore,
            status: c.status,
            intentSignal: c.intentSignal,
          })),
          openTasksCount: state.activities.filter(
            (a) => a.type === 'task' && !a.completed
          ).length,
          activeEnrollmentsCount: state.enrollments.filter(
            (e) => e.status === 'Active'
          ).length,
        }),
        config: {
          systemInstruction:
            'You are the Meridian Revenue Intelligence Copilot. Answer the revenue leader or AE question concisely using exact numbers, account names, and facts from the provided CRM dataset. Also return up to 3 relevant navigation jump targets using exact IDs from the dataset.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              recommendedActions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    targetType: {
                      type: Type.STRING,
                      enum: ['deal', 'contact', 'sequence', 'view'],
                    },
                    targetId: { type: Type.STRING },
                  },
                  required: ['label', 'targetType', 'targetId'],
                },
              },
            },
            required: ['answer', 'recommendedActions'],
          },
        },
      });

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      handleAiError(res, err);
    }
  });

  return router;
}
