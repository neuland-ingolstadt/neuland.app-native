interface Identifiable {
	id: string | number
}

/** Moves the selected chip to the front and keeps the order of all others. */
export function moveSelectedToFront<C extends Identifiable>(
	chips: C[],
	selectedId: C['id'] | null
): C[] {
	const selectedIndex = chips.findIndex((chip) => chip.id === selectedId)
	if (selectedIndex <= 0) {
		return chips
	}
	const reordered = [...chips]
	const [selected] = reordered.splice(selectedIndex, 1)
	reordered.unshift(selected)
	return reordered
}

/** Whether changing the selection moves a chip, so the change should be animated. */
export function shouldAnimateChipOrder<C extends Identifiable>(
	currentId: C['id'] | null,
	nextId: C['id'] | null,
	chips: C[]
): boolean {
	if (currentId === nextId) {
		return false
	}
	if (currentId != null) {
		return true
	}
	if (nextId == null) {
		return false
	}
	return chips.findIndex((chip) => chip.id === nextId) > 0
}
