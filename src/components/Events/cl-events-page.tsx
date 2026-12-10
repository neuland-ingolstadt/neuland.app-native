import { FlashList } from '@shopify/flash-list'
import { type UseQueryResult, useQuery } from '@tanstack/react-query'
import { type Href, router } from 'expo-router'
import type React from 'react'
import { memo, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native'
import ErrorView from '@/components/Error/error-view'
import CLEventRow from '@/components/Rows/event-row'
import FilterChips from '@/components/Universal/filter-chips'
import LoadingIndicator from '@/components/Universal/loading-indicator'
import { useRefreshByUser } from '@/hooks'
import {
	CAMPUS_LIFE_PUBLIC_ORGANIZER_KIND_STUDENT_ASSOCIATION,
	type CampusLifeEvent,
	type CampusLifeOrganizer,
	type CampusLifePublicOrganizerKind
} from '@/types/campus-life'
import { networkError } from '@/utils/api-utils'
import {
	campusLifeOrganiserParams,
	isThiDepartmentOrganizerKind
} from '@/utils/campus-life-utils'
import { loadCampusLifeOrganizers, QUERY_KEYS } from '@/utils/events-utils'
import { ServiceStatus } from '@/utils/gatus-status'
import { EmptyEventsAnimation } from './empty-events-animation'

const MemoizedEventRow = memo(CLEventRow)

interface ClEventsPageProps {
	clEventsResult: UseQueryResult<CampusLifeEvent[], Error>
	organizerKind?: CampusLifePublicOrganizerKind
	clubsListRoute?: Href
}

export default function ClEventsPage({
	clEventsResult,
	organizerKind = CAMPUS_LIFE_PUBLIC_ORGANIZER_KIND_STUDENT_ASSOCIATION,
	clubsListRoute
}: ClEventsPageProps): React.JSX.Element {
	const { t } = useTranslation('common')
	const isThiDepartment = isThiDepartmentOrganizerKind(organizerKind)
	const i18nPage = isThiDepartment ? 'thiEvents' : 'clEvents'
	const organizersSection = isThiDepartment ? 'departments' : 'clubs'
	const [selectedOrganizerId, setSelectedOrganizerId] = useState<number | null>(
		null
	)

	const organizersQuery = useQuery({
		queryKey: [QUERY_KEYS.CAMPUS_LIFE_ORGANIZERS, organizerKind],
		queryFn: () => loadCampusLifeOrganizers(organizerKind),
		staleTime: 1000 * 60 * 30,
		gcTime: 1000 * 60 * 60 * 24
	})

	const featuredOrganizers = useMemo<CampusLifeOrganizer[]>(() => {
		if (organizersQuery.data == null) {
			return []
		}
		return organizersQuery.data.slice(0, 8)
	}, [organizersQuery.data])

	const remainingOrganizersCount = useMemo(() => {
		if (organizersQuery.data == null) {
			return 0
		}
		return Math.max(0, organizersQuery.data.length - 8)
	}, [organizersQuery.data])

	const filteredEvents = useMemo(() => {
		const events = clEventsResult.data ?? []
		if (selectedOrganizerId == null) {
			return events
		}
		return events.filter((event) => event.host.id === selectedOrganizerId)
	}, [clEventsResult.data, selectedOrganizerId])

	const selectedOrganizerName = useMemo(() => {
		if (selectedOrganizerId == null || organizersQuery.data == null) {
			return null
		}
		return (
			organizersQuery.data.find(
				(organizer) => organizer.id === selectedOrganizerId
			)?.name ?? null
		)
	}, [organizersQuery.data, selectedOrganizerId])

	const {
		isRefetchingByUser: isRefetchingByUserClEvents,
		refetchByUser: refetchByUserClEvents
	} = useRefreshByUser(clEventsResult.refetch)

	const renderItem = ({ item }: { item: CampusLifeEvent }) => (
		<View className="mb-2">
			<MemoizedEventRow event={item} organizerKind={organizerKind} />
		</View>
	)

	return (
		<View style={styles.container}>
			{clEventsResult.isLoading ? (
				<LoadingIndicator />
			) : clEventsResult.isError ? (
				<ErrorView
					title={clEventsResult.error?.message ?? t('error.title')}
					statusServices={ServiceStatus.CampusLife}
					onButtonPress={() => {
						void refetchByUserClEvents()
					}}
				/>
			) : clEventsResult.isPaused && !clEventsResult.isSuccess ? (
				<ErrorView
					title={networkError}
					statusServices={ServiceStatus.CampusLife}
				/>
			) : (
				<View style={styles.contentContainer}>
					{clEventsResult.data != null ? (
						<FlashList
							data={filteredEvents}
							renderItem={renderItem}
							keyExtractor={(item) => item.id}
							contentContainerStyle={styles.flashListContainer}
							showsVerticalScrollIndicator={false}
							scrollEventThrottle={16}
							refreshControl={
								<RefreshControl
									refreshing={isRefetchingByUserClEvents}
									onRefresh={() => {
										void refetchByUserClEvents()
									}}
								/>
							}
							ListHeaderComponent={
								<View style={styles.listHeaderContainer}>
									{organizersQuery.isLoading ? (
										<View className="items-start">
											<LoadingIndicator />
										</View>
									) : featuredOrganizers.length > 0 ? (
										<View className="gap-3">
											<View className="flex-row items-center justify-between">
												<Text className="text-text text-lg font-semibold">
													{t(
														`pages.${i18nPage}.${organizersSection}.title` as 'pages.clEvents.clubs.title'
													)}
												</Text>
												{clubsListRoute != null && (
													<Pressable
														onPress={() => {
															router.push(clubsListRoute)
														}}
													>
														<Text className="text-primary text-sm font-semibold">
															{t(
																`pages.${i18nPage}.${organizersSection}.viewAll` as 'pages.clEvents.clubs.viewAll'
															)}
														</Text>
													</Pressable>
												)}
											</View>
											<FilterChips
												chips={featuredOrganizers.map((organizer) => ({
													id: organizer.id,
													label: organizer.name
												}))}
												selectedId={selectedOrganizerId}
												onSelect={setSelectedOrganizerId}
												allLabel={t(
													`pages.${i18nPage}.${organizersSection}.filterAll` as 'pages.clEvents.clubs.filterAll'
												)}
												onChipLongPress={(organizerId) => {
													router.push({
														pathname: '/events/organiser/[id]',
														params: campusLifeOrganiserParams(
															organizerId,
															organizerKind
														)
													})
												}}
												trailing={
													clubsListRoute != null &&
													remainingOrganizersCount > 0 && (
														<Pressable
															className="bg-primary border-hairline border-primary rounded-infinite px-4 py-2.5"
															onPress={() => {
																router.push(clubsListRoute)
															}}
														>
															<Text className="text-background text-sm font-semibold">
																+{remainingOrganizersCount}{' '}
																{t(
																	`pages.${i18nPage}.${organizersSection}.${organizersSection}` as 'pages.clEvents.clubs.clubs'
																)}
															</Text>
														</Pressable>
													)
												}
											/>
										</View>
									) : null}
									<Text className="text-text text-[19px] font-semibold pb-2">
										{selectedOrganizerName ??
											t(
												`pages.${i18nPage}.events.subtitle` as 'pages.clEvents.events.subtitle'
											)}
									</Text>
								</View>
							}
							ListEmptyComponent={
								<EmptyEventsAnimation
									title={t(
										`pages.${i18nPage}.events.noEvents.title` as 'pages.clEvents.events.noEvents.title'
									)}
									subtitle={
										selectedOrganizerName == null
											? t(
													`pages.${i18nPage}.events.noEvents.subtitle` as 'pages.clEvents.events.noEvents.subtitle'
												)
											: isThiDepartment
												? t(
														'pages.thiEvents.events.noEvents.filteredSubtitle',
														{
															organizerName: selectedOrganizerName
														}
													)
												: t('pages.clEvents.events.noEvents.filteredSubtitle', {
														clubName: selectedOrganizerName
													})
									}
								/>
							}
						/>
					) : (
						<EmptyEventsAnimation
							title={t(
								`pages.${i18nPage}.events.noEvents.title` as 'pages.clEvents.events.noEvents.title'
							)}
							subtitle={t(
								`pages.${i18nPage}.events.noEvents.subtitle` as 'pages.clEvents.events.noEvents.subtitle'
							)}
						/>
					)}
				</View>
			)}
		</View>
	)
}

const PAGE_MARGIN = 12
const BOTTOM_SAFE_AREA = 90

const styles = StyleSheet.create({
	container: {
		flex: 1,
		paddingHorizontal: PAGE_MARGIN
	},
	contentContainer: {
		backgroundColor: 'transparent',
		flex: 1,
		width: '100%'
	},
	flashListContainer: {
		paddingBottom: BOTTOM_SAFE_AREA
	},
	listHeaderContainer: {
		gap: 24,
		marginBottom: 8,
		marginHorizontal: -PAGE_MARGIN,
		paddingHorizontal: PAGE_MARGIN
	}
})
