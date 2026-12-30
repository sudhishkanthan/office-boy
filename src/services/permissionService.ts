import type { Staff } from '../types/task';
export const DEFAULT_STAFF_PERMISSIONS = {
  dashboard: true,
  tasks: true,
  calendar: true,
  clients: false,
  billing: false,
  documents: true,
  team: true
};

export const ensurePermissions = (list: Staff[]): Staff[] => {
  return list.map(s => s.permissions ? s : ({
    ...s,
    permissions: { ...DEFAULT_STAFF_PERMISSIONS }
  }));
};
