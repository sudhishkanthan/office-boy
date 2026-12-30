import {executeD1Query, fetchDocs} from '../lib/cloudflareD1.ts';

// Both collections are required for the initial account and PIN checks.
// Older workers that reject combined reads retain the original read path.
export async function readDirectory(query = executeD1Query, read = fetchDocs) {
  try {
    const rows = await query('SELECT collection,data FROM office_boy_data WHERE collection IN (?,?)', ['companies','staff']);
    const result: [any[],any[]] = [[],[]];
    for (const row of rows) {
      if (row.collection !== 'companies' && row.collection !== 'staff') throw Error('Invalid directory row');
      result[row.collection === 'companies' ? 0 : 1].push(
        typeof row.data === 'string' ? JSON.parse(row.data) : row.data);
    }
    return result;
  } catch {
    return Promise.all([read('companies'), read('staff')]);
  }
}
