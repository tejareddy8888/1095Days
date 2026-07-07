import { applyLwwUpdate } from '@/utils/storeHelpers';

describe('applyLwwUpdate', () => {
  it('should add a new item if it does not exist', () => {
    const current = [{ id: '1', updatedAt: 100 }];
    const row = { id: '2', updatedAt: 200, name: 'Test' };
    const result = applyLwwUpdate(current, row);
    expect(result).toEqual([{ id: '1', updatedAt: 100 }, row]);
  });

  it('should update an existing item if the new updatedAt is greater', () => {
    const current = [{ id: '1', updatedAt: 100, name: 'Old' }];
    const row = { id: '1', updatedAt: 200, name: 'New' };
    const result = applyLwwUpdate(current, row);
    expect(result).toEqual([row]);
  });

  it('should not update an existing item if the new updatedAt is older or equal', () => {
    const current = [{ id: '1', updatedAt: 200, name: 'Old' }];
    const row = { id: '1', updatedAt: 100, name: 'New' };
    const result = applyLwwUpdate(current, row);
    expect(result).toBeNull();
  });
  
  it('should return null if row has no id', () => {
    const current = [{ id: '1', updatedAt: 200, name: 'Old' }];
    const row = { updatedAt: 300, name: 'New' };
    const result = applyLwwUpdate(current, row);
    expect(result).toBeNull();
  });
});
