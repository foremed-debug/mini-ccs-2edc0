import React, { useContext, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, ClipboardCheck } from 'lucide-react';
import { api, askReason, canWrite, report, UserContext } from '../api';
import { AuditButton } from '../AuditTrail';
import { CHECKLISTS, ASSESSMENTS } from './assessments';
import { completion, type ReqStatus } from './limits';
import type { Requirement } from './registry';

export const STATUSES: ReqStatus[] = ['Not assessed', 'Compliant', 'Partial', 'Gap', 'N/A'];
export interface ReqState { status: ReqStatus; evidence: string; owner: string }
export type SavedReqs = Record<string, { data: ReqState; version: number }>;
const BLANK: ReqState = { status: 'Not assessed', evidence: '', owner: '' };

export const toSaved = (rows: any[]): SavedReqs => Object.fromEntries(rows.map(x => [x.key, { data: x.data, version: x.version }]));
/** Share of requirements met, from saved statuses only (unsaved edits don't count). */
export const savedCompletion = (requirements: Requirement[], saved: SavedReqs) =>
  completion(requirements.map((_, i) => saved[i]?.data.status ?? 'Not assessed'));

/**
 * Requirement checklist with status, evidence and owner. The first save needs no reason;
 * changing a saved line asks for one (Part 11 §11.10(e)), and every save is in the audit trail.
 */
export function RequirementsChecklist({ unitId, requirements, saved, onSaved }: {
  unitId: string; requirements: Requirement[]; saved: SavedReqs; onSaved: (next: SavedReqs) => void;
}) {
  const user = useContext(UserContext);
  const [edits, setEdits] = useState<Record<number, ReqState>>({});
  const reqs: ReqState[] = requirements.map((_, i) => edits[i] ?? saved[i]?.data ?? BLANK);
  const updateReq = (i: number, patch: Partial<ReqState>) => setEdits({ ...edits, [i]: { ...reqs[i], ...patch } });

  const saveReq = async (i: number) => {
    const prev = saved[i];
    let reason: string | null | undefined;
    if (prev) {
      reason = await askReason(`Reason for changing requirement ${requirements[i].ref}`);
      if (!reason) return;
    }
    try {
      const row = await api('PUT', `/modules/${unitId}/requirements/${i}`, { data: reqs[i], version: prev?.version, reason });
      onSaved({ ...saved, [i]: { data: row.data, version: row.version } });
      const { [i]: _, ...rest } = edits;
      setEdits(rest);
    } catch (e) {
      report(e);
    }
  };

  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-gray-500 border-b">
          <th className="py-2 w-36">Reference</th><th>Requirement</th><th className="w-36">Status</th><th className="w-56">Evidence (SOP, report, record)</th><th className="w-36">Owner</th><th className="w-20" />
        </tr>
      </thead>
      <tbody>
        {requirements.map((q, i) => (
          <tr key={i} className="border-b align-top">
            <td className="py-2 font-medium text-blue-700">{q.ref}</td>
            <td className="py-2 pr-4">{q.text}</td>
            <td className="py-2">
              <select aria-label={`Status for ${q.ref}`} value={reqs[i].status} disabled={!canWrite(user)} onChange={e => updateReq(i, { status: e.target.value as ReqStatus })} className="border rounded px-2 py-1 w-full">
                {STATUSES.map(s => <option key={s}>{s}</option>)}
              </select>
            </td>
            <td className="py-2 pr-2"><input aria-label={`Evidence for ${q.ref}`} value={reqs[i].evidence} disabled={!canWrite(user)} onChange={e => updateReq(i, { evidence: e.target.value })} className="border rounded px-2 py-1 w-full" /></td>
            <td className="py-2"><input aria-label={`Owner for ${q.ref}`} value={reqs[i].owner} disabled={!canWrite(user)} onChange={e => updateReq(i, { owner: e.target.value })} className="border rounded px-2 py-1 w-full" /></td>
            <td className="py-2 pl-2">{edits[i] && <button onClick={() => saveReq(i)} className="bg-blue-600 text-white px-3 py-1 rounded text-xs hover:bg-blue-700">Save</button>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Collapsible requirement checklist shown on top of a REV16 page; its percentage feeds the main page tile. */
export function AssessmentPanel({ unitId }: { unitId: string }) {
  const unit = CHECKLISTS[unitId];
  const refs = ASSESSMENTS.find(a => a.id === unitId)?.references;
  const [saved, setSaved] = useState<SavedReqs>({});
  const [open, setOpen] = useState(false);
  useEffect(() => { api('GET', `/modules/${unitId}`).then(r => setSaved(toSaved(r.requirements)), report); }, [unitId]);
  const pct = savedCompletion(unit.requirements, saved);
  const assessed = Object.values(saved).filter(s => s.data.status !== 'Not assessed').length;
  return (
    <div className="bg-white rounded-lg shadow mb-6">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-6 py-4 text-left" aria-expanded={open}>
        <span className="flex items-center gap-3">
          <ClipboardCheck className="w-5 h-5 text-blue-600" />
          <span>
            <span className="font-semibold">{unit.title}: CCS requirements</span>
            {refs && <span className="block text-xs text-gray-500">{refs}</span>}
          </span>
        </span>
        <span className="flex items-center gap-3">
          <span className="text-sm text-gray-600">{assessed} of {unit.requirements.length} assessed</span>
          <span className="text-xl font-bold text-blue-700">{pct}%</span>
          {open ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
        </span>
      </button>
      {open && (
        <div className="px-6 pb-6 space-y-3">
          <RequirementsChecklist unitId={unitId} requirements={unit.requirements} saved={saved} onSaved={setSaved} />
          <div className="flex justify-end"><AuditButton moduleId={unitId} label="Checklist" /></div>
        </div>
      )}
    </div>
  );
}
