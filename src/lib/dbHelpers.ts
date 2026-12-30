// Throws on any Supabase error so a failed step can never pass silently.
export function unwrap<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

export type RowId = string | number;

// Replace child rows safely: insert the new ones first, then delete the old ones.
// If anything fails the old rows are still there.
export async function replaceRows(db: any, table: string, column: string, parentId: RowId, rows: object[]) {
  const old: { id: RowId }[] = unwrap(await db.from(table).select('id').eq(column, parentId)) ?? [];
  if (rows.length > 0) unwrap(await db.from(table).insert(rows));
  if (old.length > 0) unwrap(await db.from(table).delete().in('id', old.map((r) => r.id)));
}
