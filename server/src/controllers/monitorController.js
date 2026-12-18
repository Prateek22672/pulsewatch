// Controllers only translate HTTP to service calls. Express 5 passes errors thrown
// in async handlers to the error handler, so no try/catch is needed here.
import * as monitorService from '../services/monitorService.js';
import { getStats, listChecks, listIncidents, rangeStart } from '../services/statsService.js';
import { parseMonitorInput } from '../validators/monitorValidator.js';

export async function list(req, res) {
  res.json(await monitorService.listMonitors());
}

export async function get(req, res) {
  res.json(await monitorService.getMonitor(req.params.id));
}

export async function create(req, res) {
  const data = parseMonitorInput(req.body);
  res.status(201).json(await monitorService.createMonitor(data));
}

export async function update(req, res) {
  const data = parseMonitorInput(req.body, { partial: true });
  res.json(await monitorService.updateMonitor(req.params.id, data));
}

export async function remove(req, res) {
  await monitorService.deleteMonitor(req.params.id);
  res.status(204).end();
}

export async function checkNow(req, res) {
  const monitor = await monitorService.getMonitor(req.params.id);
  const checked = await monitorService.runCheck(monitor);
  // A discarded result returns null: answer with the monitor as it is now.
  res.json(checked ?? (await monitorService.getMonitor(req.params.id)));
}

export async function stats(req, res) {
  await monitorService.getMonitor(req.params.id);
  res.json(await getStats(req.params.id, rangeStart(req.query.range)));
}

export async function checks(req, res) {
  await monitorService.getMonitor(req.params.id);
  res.json(await listChecks(req.params.id, rangeStart(req.query.range)));
}

export async function incidents(req, res) {
  await monitorService.getMonitor(req.params.id);
  res.json(await listIncidents({ monitorId: req.params.id }));
}
