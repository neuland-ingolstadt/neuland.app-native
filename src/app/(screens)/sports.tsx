import { useQuery } from '@tanstack/react-query'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import type React from 'react'
import { useCallback } from 'react'
import { View } from 'react-native'
import ClSportsPage from '@/components/Events/cl-sports-page'
import { loadUniversitySportsEvents, QUERY_KEYS } from '@/utils/events-utils'

export default function SportsScreen(): React.JSX.Element {
	const { openEvent, id } = useLocalSearchParams<{
		openEvent?: string
		id?: string
	}>()

	const sportsResult = useQuery({
		queryKey: [QUERY_KEYS.UNIVERSITY_SPORTS],
		queryFn: loadUniversitySportsEvents,
		staleTime: 1000 * 60 * 60,
		gcTime: 1000 * 60 * 60 * 24
	})

	useFocusEffect(
		useCallback(() => {
			if (openEvent === 'true' && id) {
				requestIdleCallback(() => {
					router.setParams({ openEvent: 'false' })
					router.navigate({
						pathname: '/events/sports/[id]',
						params: { id }
					})
				})
			}
		}, [openEvent, id])
	)

	return (
		<View testID="sports-screen" className="flex-1">
			<ClSportsPage sportsResult={sportsResult} />
		</View>
	)
}
