import { asyncHandler } from '../utils/ApiError.js';
import { Email } from '../models/Email.js';
import { EmailClassification } from '../models/EmailClassification.js';
import { ApiError } from '../utils/ApiError.js';
import mongoose from 'mongoose';
import { classifyEmail } from '../services/ai/classificationService.js';
import * as summ from '../services/ai/summarizationService.js';
import * as replies from '../services/ai/replyGenerationService.js';
import { generateDailySummary, latestDailySummary } from '../services/ai/dailySummaryService.js';
import { enqueue } from '../queues/index.js';

const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });
const uid = (req) => req.user.id;
const id = (req) => req.validatedParams.id;

export const classify = asyncHandler(async (req, res) => ok(res, await classifyEmail(uid(req), id(req), { force: req.body.force })));
export const getClassification = asyncHandler(async (req, res) => {
  const c = await EmailClassification.findOne({ user: uid(req), email: id(req) });
  if (!c) throw ApiError.notFound('Email has not been classified yet');
  ok(res, { classification: c });
});
export const summary = asyncHandler(async (req, res) => ok(res, await summ.summarizeEmail(uid(req), id(req), req.body)));
export const threadSummary = asyncHandler(async (req, res) => ok(res, await summ.summarizeThread(uid(req), id(req), req.body)));
export const explain = asyncHandler(async (req, res) => ok(res, await summ.explainEmail(uid(req), id(req))));

export const generateReply = asyncHandler(async (req, res) => ok(res, { draft: await replies.generateReply(uid(req), id(req), req.body) }, 201));
export const listDrafts = asyncHandler(async (req, res) => ok(res, await replies.listDrafts(uid(req), req.validatedQuery)));
export const getDraft = asyncHandler(async (req, res) => {
  const { EmailDraft } = await import('../models/EmailDraft.js');
  const d = await EmailDraft.findOne({ _id: id(req), user: uid(req) }).populate('email', 'subject from receivedAt threadId');
  if (!d) throw ApiError.notFound('Draft not found');
  ok(res, { draft: d });
});
export const updateDraft = asyncHandler(async (req, res) => ok(res, { draft: await replies.updateDraft(uid(req), id(req), req.body) }));
export const deleteDraft = asyncHandler(async (req, res) => { await replies.deleteDraft(uid(req), id(req)); ok(res, { deleted: true }); });
export const regenerate = asyncHandler(async (req, res) => ok(res, { draft: await replies.regenerateDraft(uid(req), id(req), req.body) }));
export const rewrite = asyncHandler(async (req, res) => ok(res, { draft: await replies.rewriteDraft(uid(req), id(req), req.body) }));
export const sendDraft = asyncHandler(async (req, res) => ok(res, { draft: await replies.sendDraft(uid(req), id(req)) }));

// Queues classification for the newest inbox emails that have none yet.
export const classifyPending = asyncHandler(async (req, res) => {
  const rows = await Email.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(uid(req)), isArchived: false } }, { $sort: { receivedAt: -1 } }, { $limit: 500 },
    { $lookup: { from: EmailClassification.collection.name, localField: '_id', foreignField: 'email', as: 'c' } },
    { $match: { c: { $not: { $elemMatch: { classifiedAt: { $exists: true } } } } } },
    { $limit: req.body.limit }, { $project: { _id: 1 } },
  ]);
  for (const r of rows) await enqueue('classifyEmail', { userId: uid(req), emailId: String(r._id) }, { jobId: `classify-${r._id}` });
  ok(res, { queued: rows.length }, 202);
});

export const dailySummary = asyncHandler(async (req, res) => ok(res, { summary: await latestDailySummary(uid(req)) }));
export const generateDaily = asyncHandler(async (req, res) => ok(res, { summary: await generateDailySummary(uid(req)) }, 201));
