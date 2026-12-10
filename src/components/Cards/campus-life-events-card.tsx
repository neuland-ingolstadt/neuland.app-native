import { useQuery } from '@tanstack/react-query'
import { type RelativePathString, router } from 'expo-router'
import type React from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, Pressable, Text, View } from 'react-native'
import { useCSSVariable } from 'uniwind'
import ServiceErrorText from '@/components/Error/service-error-text'
import EventItem from '@/components/Universal/event-item'
import type { LanguageKey } from '@/localization/i18n'
import type {
	CampusLifeEvent,
	CampusLifePublicOrganizerKind
} from '@/types/campus-life'
import {
	CAMPUS_LIFE_EVENT_DETAIL_PATH,
	campusLifeEventDetailParams
} from '@/utils/campus-life-utils'
import { loadCampusLifeEvents, QUERY_KEYS } from '@/utils/events-utils'
import { ServiceStatus } from '@/utils/gatus-status'
import { toColor } from '@/utils/uniwind-utils'
import BaseCard from './base-card'

interface CampusLifeEventsCardProps {
	title: 'events' | 'thiEvents'
	organizerKind: CampusLifePublicOrganizerKind
	listRoute: RelativePathString
}

export default function CampusLifeEventsCard({
	title,
	organizerKind,
	listRoute
}: CampusLifeEventsCardProps): React.JSX.Element {
	const primaryColor = String(toColor(useCSSVariable('--color-primary')) ?? '')
	const { i18n } = useTranslation('navigation')
	const { t } = useTranslation('common')
	const {
		data: events = [],
		isSuccess,
		isError
	} = useQuery<CampusLifeEvent[]>({
		queryKey: [QUERY_KEYS.CAMPUS_LIFE_EVENTS, organizerKind],
		queryFn: () => loadCampusLifeEvents({ organizerKind }),
		staleTime: 1000 * 60 * 5,
		gcTime: 1000 * 60 * 60 * 24
	})

	const handleEventItemPress = (id: string) => {
		const detailParams = campusLifeEventDetailParams(id, organizerKind)

		if (Platform.OS !== 'ios') {
			router.navigate({
				pathname: CAMPUS_LIFE_EVENT_DETAIL_PATH,
				params: detailParams
			})
			return
		}

		router.navigate({
			pathname: listRoute,
			params: {
				openEvent: 'true',
				...detailParams
			}
		})
	}

	const noData = (
		<Text className="mt-2.5 text-text text-base font-medium">
			{t('error.noEvents')}
		</Text>
	)

	const hasNoDataError = isError && events.length === 0

	return (
		<BaseCard
			title={title}
			onPressRoute={listRoute}
			hasInteractiveContent
			noDataComponent={
				hasNoDataError ? (
					<ServiceErrorText service={ServiceStatus.CampusLife} />
				) : (
					noData
				)
			}
			noDataPredicate={() =>
				hasNoDataError || (isSuccess && events.length === 0)
			}
		>
			{events.length > 0 && (
				<View className="mt-2.5 gap-3 border-border">
					{events.slice(0, 2).map((event) => (
						<Pressable
							key={event.id}
							onPress={() => handleEventItemPress(event.id)}
						>
							<EventItem
								title={event.titles[i18n.language as LanguageKey] ?? ''}
								subtitle={event.host.name ?? ''}
								startDateTime={
									event.startDateTime
										? new Date(event.startDateTime)
										: undefined
								}
								location={event.location ?? undefined}
								subtitleTranslationKey="cards.events.by"
								subtitleTranslationParams={{ name: event.host.name ?? '' }}
								color={primaryColor}
							/>
						</Pressable>
					))}
				</View>
			)}
		</BaseCard>
	)
}
