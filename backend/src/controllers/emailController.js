import * as svc from '../services/emailService.js';
import { asyncHandler } from '../utils/ApiError.js';

const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });

export const sync = asyncHandler(async (req, res) => ok(res, await svc.sync(req.user.id, req.body)));
export const list = asyncHandler(async (req, res) => ok(res, await svc.list(req.user.id, req.validatedQuery)));
export const search = asyncHandler(async (req, res) => ok(res, await svc.search(req.user.id, req.validatedQuery)));
export const detail = asyncHandler(async (req, res) => ok(res, await svc.getDetailWithClassification(req.user.id, req.validatedParams.id)));
export const thread = asyncHandler(async (req, res) => ok(res, await svc.getThread(req.user.id, req.validatedParams.id)));
export const send = asyncHandler(async (req, res) => { const { confirm, ...dto } = req.body; ok(res, await svc.send(req.user.id, dto), 201); });
export const reply = asyncHandler(async (req, res) => ok(res, await svc.reply(req.user.id, req.validatedParams.id, req.body), 201));
export const setRead = asyncHandler(async (req, res) =>
  ok(res, await svc.bulk(req.user.id, [req.validatedParams.id], req.body.read ? 'read' : 'unread')));
export const archive = asyncHandler(async (req, res) => ok(res, await svc.bulk(req.user.id, [req.validatedParams.id], 'archive')));
export const bulk = asyncHandler(async (req, res) => ok(res, await svc.bulk(req.user.id, req.body.ids, req.body.action)));
