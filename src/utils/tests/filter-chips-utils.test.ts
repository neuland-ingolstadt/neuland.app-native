import { describe, expect, it } from 'bun:test'
import {
	moveSelectedToFront,
	shouldAnimateChipOrder
} from '../filter-chips-utils'

const chips = [{ id: 1 }, { id: 2 }, { id: 3 }]

describe('filter-chips-utils', () => {
	it('moveSelectedToFront - Should move only the selected chip', () => {
		expect(moveSelectedToFront(chips, 3)).toEqual([
			{ id: 3 },
			{ id: 1 },
			{ id: 2 }
		])
		expect(chips).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }])
	})

	it('moveSelectedToFront - Should keep the order without a movable selection', () => {
		expect(moveSelectedToFront(chips, null)).toBe(chips)
		expect(moveSelectedToFront(chips, 1)).toBe(chips)
		expect(moveSelectedToFront(chips, 99)).toBe(chips)
	})

	it('shouldAnimateChipOrder - Should animate when a chip changes its position', () => {
		expect(shouldAnimateChipOrder(null, 2, chips)).toBe(true)
		expect(shouldAnimateChipOrder(2, null, chips)).toBe(true)
		expect(shouldAnimateChipOrder(2, 3, chips)).toBe(true)
	})

	it('shouldAnimateChipOrder - Should not animate when nothing moves', () => {
		expect(shouldAnimateChipOrder(null, null, chips)).toBe(false)
		expect(shouldAnimateChipOrder(2, 2, chips)).toBe(false)
		expect(shouldAnimateChipOrder(null, 1, chips)).toBe(false)
	})
})
