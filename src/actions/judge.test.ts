import { expect, it, vi } from 'vitest'
import { actions } from './index'

it('reports a failed judge write and still saves the next rating', async () => {
  const items = ['a', 'b'].map((recordId, order) => ({ recordId, data: { order, output: 'sample' } }))
  const ratings = items.map(({ recordId }) => ({ id: recordId, label: 'Yes' }))
  const tools = {
    get: async (collection: string, recordId: string) => {
      const data = collection === 'rooms' ? { ownerId: 'owner', labelOptions: ['Yes', 'No'] } : { status: 'active' }
      return { success: true, data: { record: { recordId, data } } }
    },
    query: vi.fn(async (collection: string) => ({
      success: true, data: { records: collection === 'items' ? items : [] },
    })),
    integration: async () => ({ success: true, data: { text: JSON.stringify({ ratings }) } }),
    create: vi.fn(async (collection: string, data: { itemId?: string }) =>
      collection === 'labels' && data.itemId === 'a' ? { success: false, error: 'write failed' } : { success: true }),
    update: vi.fn(async () => ({ success: true })),
  }
  const result = await actions.runJudge({
    userId: 'owner', params: { roomId: 'room' }, tools,
  } as unknown as Parameters<typeof actions.runJudge>[0])

  expect(result).toEqual({ success: false, error: 'Saved 1 of 2 judge ratings. 1 could not be saved.' })
  expect(tools.update).toHaveBeenCalledWith('rooms', 'room', { judgeStatus: 'rated 1/2 · 1 not saved' })
  expect(tools.create).toHaveBeenCalledWith('labels', expect.objectContaining({ itemId: 'b' }), expect.any(String))
  expect(tools.query).not.toHaveBeenCalledWith('labels', expect.objectContaining({ where: { itemId: 'a' } }))
})
