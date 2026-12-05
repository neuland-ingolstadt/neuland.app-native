import type { UseQueryResult } from '@tanstack/react-query'
import { selectionAsync } from 'expo-haptics'
import { useNavigation } from 'expo-router'
import type React from 'react'
import { use, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
	Animated,
	Platform,
	Pressable,
	RefreshControl,
	ScrollView,
	Text,
	View
} from 'react-native'
import { useCSSVariable } from 'uniwind'
import { UserKindContext } from '@/components/contexts'
import ErrorView from '@/components/Error/error-view'
import SportsRow from '@/components/Rows/sports-row'
import Collapsible from '@/components/Universal/collapsible'
import PlatformIcon from '@/components/Universal/icon'
import LoadingIndicator from '@/components/Universal/loading-indicator'
import { useRefreshByUser } from '@/hooks'
import type {
	Sports,
	SportsCampusLabel,
	WeekdayEnum
} from '@/types/university-sports'
import {
	CAMPUS_LABEL_TO_ENUM,
	createSportsSearch,
	SPORTS_CAMPUS_LABELS
} from '@/types/university-sports'
import { networkError } from '@/utils/api-utils'
import type { GroupedSportsEvents } from '@/utils/events-utils'
import { ServiceStatus } from '@/utils/gatus-status'
import { toColor } from '@/utils/uniwind-utils'
import { EmptyEventsAnimation } from './empty-events-animation'

interface SportsWeekdayProps {
	title: Lowercase<WeekdayEnum>
	data: Sports[]
	forceExpanded: boolean
}

function SportsWeekday({
	title,
	data,
	forceExpanded
}: SportsWeekdayProps): React.JSX.Element {
	const { t } = useTranslation('common')
	const [collapsed, setCollapsed] = useState(false)
	const isCollapsed = collapsed && !forceExpanded

	return (
		<View className="mb-2.5">
			<Pressable
				onPress={() => {
					setCollapsed(!collapsed)
				}}
				style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}
				hitSlop={{ top: 6, bottom: 6 }}
			>
				<View className="flex-row items-center justify-between pb-2.5">
					<Text className="text-text text-base font-semibold pt-2.5">
						{t(`dates.weekdays.${title}`)}
					</Text>
					<PlatformIcon
						ios={{
							name: isCollapsed ? 'chevron.down' : 'chevron.up',
							size: 13,
							weight: 'semibold'
						}}
						android={{
							name: isCollapsed ? 'expand_more' : 'expand_less',
							size: 20
						}}
						web={{
							name: isCollapsed ? 'ChevronDown' : 'ChevronUp',
							size: 20
						}}
						style={{ alignSelf: 'flex-end', marginRight: 4 }}
					/>
				</View>
			</Pressable>
			<Collapsible collapsed={isCollapsed}>
				<View className="rounded-md overflow-hidden">
					{data.map((event) => (
						<View key={event.id} className="mb-2">
							<SportsRow event={event} />
						</View>
					))}
				</View>
			</Collapsible>
		</View>
	)
}

interface EventListProps {
	data: GroupedSportsEvents
	forceExpanded: boolean
}

function EventList({ data, forceExpanded }: EventListProps): React.JSX.Element {
	return (
		<View>
			{data.map((section) => (
				<SportsWeekday
					title={section.title.toLowerCase() as Lowercase<WeekdayEnum>}
					data={section.data}
					forceExpanded={forceExpanded}
					key={section.title}
				/>
			))}
		</View>
	)
}

interface LocationButtonProps {
	location: SportsCampusLabel
	selected: boolean
	onSelect: (location: SportsCampusLabel) => void
}

function LocationButton({
	location,
	selected,
	onSelect
}: LocationButtonProps): React.JSX.Element {
	return (
		<Pressable
			className="items-center bg-card border-hairline border-border rounded-md justify-center p-2 px-4"
			onPress={() => {
				onSelect(location)
				if (Platform.OS === 'ios') {
					void selectionAsync()
				}
			}}
		>
			<View className="items-center relative">
				<Text className="text-transparent font-semibold">{location}</Text>
				<Text
					className={`absolute top-0 left-0 right-0 text-center ${
						selected ? 'text-primary font-semibold' : 'text-text'
					}`}
				>
					{location}
				</Text>
			</View>
		</Pressable>
	)
}

export default function ClSportsPage({
	sportsResult
}: {
	sportsResult: UseQueryResult<GroupedSportsEvents, Error>
}): React.JSX.Element {
	const { userCampus } = use(UserKindContext)
	const navigation = useNavigation()
	const textColor = toColor(useCSSVariable('--color-text'))
	const [selectedLocation, setSelectedLocation] =
		useState<SportsCampusLabel>('Ingolstadt')
	const [localSearch, setLocalSearch] = useState('')

	useEffect(() => {
		if (
			userCampus != null &&
			(SPORTS_CAMPUS_LABELS as readonly string[]).includes(userCampus)
		) {
			setSelectedLocation(userCampus as SportsCampusLabel)
		}
	}, [userCampus])

	const { t } = useTranslation('common')

	useLayoutEffect(() => {
		// Native search bar only — web uses a JS polyfill that tints text with headerTintColor.
		if (Platform.OS === 'web') {
			return
		}

		navigation.setOptions({
			headerSearchBarOptions: {
				placeholder: t('navigation.sports.search', {
					ns: 'navigation'
				}),
				...Platform.select({
					android: {
						headerIconColor: textColor,
						hintTextColor: textColor,
						textColor
					}
				}),
				shouldShowHintSearchIcon: false,
				hideWhenScrolling: false,
				hideNavigationBar: false,
				onChangeText: (event: { nativeEvent: { text: string } }) => {
					setLocalSearch(event.nativeEvent.text)
				}
			}
		})
	}, [navigation, t, textColor])

	const campusSports = useMemo(() => {
		if (sportsResult.data == null) {
			return []
		}
		const selectedCampus = CAMPUS_LABEL_TO_ENUM[selectedLocation]
		return sportsResult.data.flatMap((section) =>
			section.data.filter((event) => event.campus === selectedCampus)
		)
	}, [sportsResult.data, selectedLocation])

	const searchSports = useMemo(
		() => createSportsSearch(campusSports),
		[campusSports]
	)

	const sportsEvents = useMemo(() => {
		if (sportsResult.data == null) {
			return []
		}

		const matches = searchSports(localSearch)
		const matchedIds =
			matches == null ? null : new Set(matches.map((event) => event.id))
		const selectedCampus = CAMPUS_LABEL_TO_ENUM[selectedLocation]

		return sportsResult.data
			.map((section) => ({
				...section,
				data: section.data.filter(
					(event) =>
						event.campus === selectedCampus &&
						(matchedIds == null || matchedIds.has(event.id))
				)
			}))
			.filter((section) => section.data.length > 0)
	}, [sportsResult.data, selectedLocation, searchSports, localSearch])

	const {
		isRefetchingByUser: isRefetchingByUserSports,
		refetchByUser: refetchByUserSports
	} = useRefreshByUser(sportsResult.refetch)
	const scrollY = new Animated.Value(0)

	const hasSearchQuery = localSearch.trim() !== ''
	const showEmptyResults =
		sportsResult.data != null && sportsEvents.length === 0

	return (
		<ScrollView
			contentContainerClassName="self-center justify-center pt-3 pb-bottom-safe px-page w-full"
			contentInsetAdjustmentBehavior="automatic"
			onScroll={Animated.event(
				[
					{
						nativeEvent: {
							contentOffset: { y: scrollY }
						}
					}
				],
				{ useNativeDriver: false }
			)}
			showsVerticalScrollIndicator={false}
			scrollEventThrottle={16}
			refreshControl={
				<RefreshControl
					refreshing={isRefetchingByUserSports}
					onRefresh={() => {
						void refetchByUserSports()
					}}
				/>
			}
		>
			{sportsResult.isLoading ? (
				<LoadingIndicator />
			) : sportsResult.isError ? (
				<ErrorView
					title={sportsResult.error?.message ?? t('error.title')}
					onButtonPress={() => {
						void refetchByUserSports()
					}}
				/>
			) : sportsResult.isPaused && !sportsResult.isSuccess ? (
				<ErrorView
					title={networkError}
					statusServices={ServiceStatus.CampusLife}
				/>
			) : (
				<View>
					<Text className="text-text text-base font-semibold">
						{t('labels.campus')}
					</Text>
					<View className="flex-row items-center gap-2 pb-1 pt-2">
						{SPORTS_CAMPUS_LABELS.map((location) => (
							<LocationButton
								location={location}
								key={location}
								selected={selectedLocation === location}
								onSelect={setSelectedLocation}
							/>
						))}
					</View>
					<View className="rounded-md">
						{showEmptyResults ? (
							<EmptyEventsAnimation
								title={
									hasSearchQuery
										? t('pages.clEvents.sports.noResults.title')
										: t('pages.clEvents.sports.noEvents.title')
								}
								subtitle={
									hasSearchQuery
										? t('pages.clEvents.sports.noResults.subtitle')
										: t('pages.clEvents.sports.noEvents.subtitle')
								}
							/>
						) : (
							<EventList data={sportsEvents} forceExpanded={hasSearchQuery} />
						)}
					</View>
				</View>
			)}
		</ScrollView>
	)
}
