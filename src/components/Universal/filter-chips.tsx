import { selectionAsync } from 'expo-haptics'
import type React from 'react'
import { useEffect, useRef } from 'react'
import {
	LayoutAnimation,
	Platform,
	Pressable,
	ScrollView,
	Text
} from 'react-native'
import {
	moveSelectedToFront,
	shouldAnimateChipOrder
} from '@/utils/filter-chips-utils'

const chipOrderLayoutAnimation = {
	duration: 250,
	update: {
		type: LayoutAnimation.Types.easeInEaseOut
	}
} as const

export interface FilterChip<T> {
	id: T
	label: string
}

interface FilterChipsProps<T> {
	chips: FilterChip<T>[]
	selectedId: T | null
	onSelect: (id: T | null) => void
	allLabel: string
	onChipLongPress?: (id: T) => void
	/** Rendered after the last chip. */
	trailing?: React.ReactNode
}

/**
 * Horizontally scrolling single-select filter. The selected chip moves to the
 * front; pressing it again selects "all" (`null`).
 */
export default function FilterChips<T extends string | number>({
	chips,
	selectedId,
	onSelect,
	allLabel,
	onChipLongPress,
	trailing
}: FilterChipsProps<T>): React.JSX.Element {
	const didLongPressRef = useRef(false)
	const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null)
	const skipScrollRef = useRef(true)

	const onFilterPress = (id: T | null): void => {
		const nextId = id === selectedId ? null : id
		if (nextId === selectedId) {
			return
		}
		if (shouldAnimateChipOrder(selectedId, nextId, chips)) {
			LayoutAnimation.configureNext(chipOrderLayoutAnimation)
		}
		onSelect(nextId)
		if (Platform.OS === 'ios') {
			void selectionAsync()
		}
	}

	useEffect(() => {
		if (skipScrollRef.current) {
			skipScrollRef.current = false
			return
		}
		scrollRef.current?.scrollTo({ x: 0, animated: true })
	}, [selectedId])

	const renderChip = (
		id: T | null,
		label: string,
		onLongPress?: () => void
	): React.JSX.Element => {
		const isSelected = selectedId === id
		return (
			<Pressable
				key={id ?? 'all'}
				className={`bg-card border-hairline border-border rounded-infinite px-4 py-2.5 mr-2 ${
					isSelected ? 'bg-primary border-primary' : ''
				}`}
				accessibilityRole="button"
				accessibilityState={{ selected: isSelected }}
				onPressIn={() => {
					didLongPressRef.current = false
				}}
				onLongPress={
					onLongPress == null
						? undefined
						: () => {
								didLongPressRef.current = true
								onLongPress()
							}
				}
				delayLongPress={250}
				onPress={() => {
					if (didLongPressRef.current) {
						didLongPressRef.current = false
						return
					}
					onFilterPress(id)
				}}
			>
				<Text
					className={`text-sm font-semibold ${
						isSelected ? 'text-background' : 'text-text'
					}`}
				>
					{label}
				</Text>
			</Pressable>
		)
	}

	return (
		<ScrollView
			ref={scrollRef}
			horizontal
			nestedScrollEnabled
			showsHorizontalScrollIndicator={false}
			contentContainerClassName="items-center pr-3 py-0.5"
		>
			{renderChip(null, allLabel)}
			{moveSelectedToFront(chips, selectedId).map((chip) =>
				renderChip(
					chip.id,
					chip.label,
					onChipLongPress == null
						? undefined
						: () => {
								onChipLongPress(chip.id)
							}
				)
			)}
			{trailing}
		</ScrollView>
	)
}
