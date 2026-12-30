import { replaceRows, unwrap, type RowId } from './dbHelpers';
import type { AuditFormValues } from './schemas/audit.schema';

/**
 * Saves the team and findings of an audit without deleting anything first.
 * Returns a warning message if the audit saved but its CAPAs did not.
 */
export async function saveAuditDetails(
  db: any,
  auditId: RowId,
  auditRef: string,
  values: AuditFormValues,
  onFindingSaved: (index: number, dbId: RowId) => void,
): Promise<string> {
  await replaceRows(db, 'audit_team', 'audit_id', auditId, values.auditors.map((a) => ({
    audit_id: auditId,
    auditor_name: a.name,
    auditor_role: a.role ?? null,
    auditor_contact: a.contact ?? null,
  })));

  const existing: { id: RowId; requires_capa: boolean }[] =
    unwrap(await db.from('audit_findings').select('id, requires_capa').eq('audit_id', auditId)) ?? [];
  const kept = new Set<RowId>();
  const needCapa: AuditFormValues['findings'] = [];

  for (const [index, f] of values.findings.entries()) {
    const row = {
      audit_id: auditId,
      finding_type: f.findingType,
      description: f.description,
      severity: f.severity,
      responsible_person: f.responsiblePerson ?? null,
      due_date: f.dueDate ?? null,
      status: f.status,
      requires_capa: f.requiresCapa,
    };
    const before = existing.find((e) => e.id === f.dbId);
    let findingId = f.dbId;

    if (before) {
      unwrap(await db.from('audit_findings').update(row).eq('id', before.id));
    } else {
      const created: any = unwrap(await db.from('audit_findings').insert([row]).select().single());
      findingId = created.id as RowId;
      onFindingSaved(index, findingId);
    }
    kept.add(findingId!);

    // Only findings newly flagged for CAPA get one, so re-saving never duplicates
    if (f.requiresCapa && !before?.requires_capa) needCapa.push(f);
  }

  const removed = existing.map((e) => e.id).filter((id) => !kept.has(id));
  if (removed.length > 0) unwrap(await db.from('audit_findings').delete().in('id', removed));

  if (needCapa.length === 0) return '';

  try {
    const current: { description: string }[] =
      unwrap(await db.from('capa_actions').select('description').eq('source_reference', auditRef)) ?? [];
    const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const rows = needCapa
      .filter((f) => !current.some((c) => c.description === f.description))
      .map((f) => ({
        action_title: `Audit Finding: ${f.findingType}`,
        description: f.description,
        source_type: 'Audit',
        source_reference: auditRef,
        site: values.site,
        action_type: 'Corrective',
        priority: f.severity,
        owner: f.responsiblePerson || 'Unassigned',
        due_date: f.dueDate || nextWeek,
        status: 'open',
      }));
    if (rows.length > 0) unwrap(await db.from('capa_actions').insert(rows));
    return '';
  } catch (error) {
    return `The audit was saved, but its CAPA actions were NOT created. Add them on the CAPA page. (${(error as Error).message})`;
  }
}
