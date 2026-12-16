import { asyncHandler } from '../utils/ApiError.js';
import * as rules from '../services/ruleService.js';
import { dryRun } from '../services/automation/automationService.js';

const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });
const uid = (req) => req.user.id;
const id = (req) => req.validatedParams.id;

export const list = asyncHandler(async (req, res) => ok(res, { rules: await rules.listRules(uid(req)) }));
export const create = asyncHandler(async (req, res) => ok(res, { rule: await rules.createRule(uid(req), req.body) }, 201));
export const get = asyncHandler(async (req, res) => ok(res, { rule: await rules.getRule(uid(req), id(req)) }));
export const update = asyncHandler(async (req, res) => ok(res, { rule: await rules.updateRule(uid(req), id(req), req.body) }));
export const toggle = asyncHandler(async (req, res) => ok(res, { rule: await rules.updateRule(uid(req), id(req), { enabled: req.body.enabled }) }));
export const remove = asyncHandler(async (req, res) => { await rules.removeRule(uid(req), id(req)); ok(res, { deleted: true }); });
export const test = asyncHandler(async (req, res) => ok(res, await dryRun(uid(req), id(req), req.body.emailId)));
export const logs = asyncHandler(async (req, res) => ok(res, await rules.listLogs(uid(req), req.validatedQuery)));
export const ruleLogs = asyncHandler(async (req, res) => {
  await rules.getRule(uid(req), id(req)); // ownership check
  ok(res, await rules.listLogs(uid(req), { ...req.validatedQuery, ruleId: id(req) }));
});
