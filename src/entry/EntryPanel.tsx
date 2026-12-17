import React, { useContext, useState } from 'react';
import { ClipboardPlus, Trash2 } from 'lucide-react';
import { AuditButton } from '../AuditTrail';
import { canWrite, UserContext, type useCollection } from '../api';

export interface FieldDef { key: string; label: string; type: 'text' | 'number' | 'date' | 'select' | 'checkbox'; options?: string[]; labels?: Record<string, string>; required?: boolean }
export interface EntryType { list: string; label: string; prefix: string; fields: FieldDef[]; summary: (it: any) => string }
type List = ReturnType<typeof useCollection<any>>;

const today = () => new Date().toISOString().slice(0, 10);
const blank = (t: EntryType) => Object.fromEntries(t.fields.map(f => [f.key, f.type === 'checkbox' ? false : f.type === 'date' ? today() : f.type === 'select' ? f.options![0] : '']));
const field = 'mt-1 border rounded px-2 py-1 w-full text-sm text-gray-900 bg-white';

/** Data entry for one page's saved lists: a form per record type, recent entries with removal, and the audit trail. */
export default function EntryPanel({ types, lists }: { types: EntryType[]; lists: Record<string, List> }) {
  const user = useContext(UserContext);
  const [open, setOpen] = useState(false);
  const [typeIdx, setTypeIdx] = useState(0);
  const t = types[typeIdx];
  const [values, setValues] = useState<Record<string, any>>(() => blank(t));
  const [items, ops] = lists[t.list];

  const pick = (i: number) => { setTypeIdx(i); setValues(blank(types[i])); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await ops.add({ id: `${t.prefix}-${Date.now().toString(36).toUpperCase()}`, ...values })) setValues(blank(t));
  };

  return (
    <div className="bg-white border-b shadow-sm text-gray-900">
      <div className="max-w-7xl mx-auto px-6 py-3 flex flex-wrap items-center gap-2">
        {canWrite(user) && (
          <button onClick={() => setOpen(!open)} aria-expanded={open} className="inline-flex items-center gap-1 bg-blue-600 text-white px-3 py-1.5 rounded hover:bg-blue-700 text-sm">
            <ClipboardPlus className="w-4 h-4" /> {open ? 'Close data entry' : 'Enter data'}
          </button>
        )}
        {types.map(x => <AuditButton key={x.list} moduleId={x.list} label={x.label} />)}
      </div>
      {open && (
        <div className="max-w-7xl mx-auto px-6 pb-4 space-y-3">
          <div className="flex flex-wrap gap-2" role="tablist">
            {types.map((x, i) => (
              <button key={x.list} role="tab" aria-selected={i === typeIdx} onClick={() => pick(i)} className={`px-3 py-1 rounded text-sm ${i === typeIdx ? 'bg-blue-100 text-blue-800 font-medium' : 'bg-gray-100 hover:bg-gray-200'}`}>{x.label}</button>
            ))}
          </div>
          <form onSubmit={submit} className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 bg-gray-50 p-3 rounded items-end">
            {t.fields.map(f => (
              <label key={f.key} className="text-xs text-gray-600">
                {f.label}
                {f.type === 'select' ? (
                  <select value={values[f.key]} onChange={e => setValues({ ...values, [f.key]: e.target.value })} className={field}>
                    {f.options!.map(o => <option key={o} value={o}>{f.labels?.[o] ?? o}</option>)}
                  </select>
                ) : f.type === 'checkbox' ? (
                  <input type="checkbox" checked={!!values[f.key]} onChange={e => setValues({ ...values, [f.key]: e.target.checked })} className="block mt-2 w-4 h-4" />
                ) : (
                  <input type={f.type} step="any" min={f.type === 'number' ? 0 : undefined} required={f.required ?? f.type !== 'text'} value={values[f.key]} onChange={e => setValues({ ...values, [f.key]: e.target.value })} className={field} />
                )}
              </label>
            ))}
            <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 text-sm">Save {t.label.toLowerCase()}</button>
          </form>
          <div>
            <p className="text-xs text-gray-500 mb-1">Latest {t.label.toLowerCase()} entries ({items.length} saved). To correct one, remove it with a reason and enter it again.</p>
            <ul className="divide-y text-sm">
              {[...items].reverse().slice(0, 8).map(it => (
                <li key={it._id} className="py-1 flex justify-between gap-3">
                  <span>{it.id}: {t.summary(it)}</span>
                  <button onClick={() => ops.retire(it)} aria-label={`Remove ${it.id}`} className="text-red-700 hover:underline inline-flex items-center gap-1 text-xs"><Trash2 className="w-3 h-3" /> Remove</button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
