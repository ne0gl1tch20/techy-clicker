export function isValidSaveSlotId(id) {
  return typeof id === 'string'
    && id.length > 0
    && id.length <= 128
    && id === id.trim()
    && !/[\u0000-\u001f\u007f]/.test(id);
}

export function resolveActiveSaveSlotId(storedId, slotIds) {
  const ids = Array.isArray(slotIds) ? slotIds : [];
  if (isValidSaveSlotId(storedId) && ids.includes(storedId)) return storedId;
  if (ids.includes('slot-1')) return 'slot-1';
  return ids.find(isValidSaveSlotId) || 'slot-1';
}
