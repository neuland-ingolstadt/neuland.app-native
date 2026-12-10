import { trackEvent } from '@aptabase/react-native'
import { useQuery } from '@tanstack/react-query'
import {
	Stack,
	useFocusEffect,
	useLocalSearchParams,
	useNavigation
} from 'expo-router'
import { HeaderTitle } from 'expo-router/react-navigation'
import type React from 'react'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Linking, Platform, Share, Text, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { useCSSVariable } from 'uniwind'
import ErrorView from '@/components/Error/error-view'
import { EventErrorView } from '@/components/Error/event-error-view'
import FormList from '@/components/Universal/form-list'
import type { LucideIcon } from '@/components/Universal/icon'
import LoadingIndicator from '@/components/Universal/loading-indicator'
import { useSheetDetailScroll } from '@/hooks/useSheetDetailScroll'
import type { LanguageKey } from '@/localization/i18n'
import type { FormListSections } from '@/types/components'
import type { MaterialIcon } from '@/types/material-icons'
import type { Sports, WeekdayEnum } from '@/types/university-sports'
import {
	CAMPUS_ENUM_TO_LABEL,
	hasSportsDescription,
	sportsLocalizedDescription,
	sportsLocalizedTitle
} from '@/types/university-sports'
import { formatFriendlyTimeRange } from '@/utils/date-utils'
import { loadUniversitySportsEvents, QUERY_KEYS } from '@/utils/events-utils'
import { ServiceStatus } from '@/utils/gatus-status'
import { getPlatformHeaderButtons } from '@/utils/header-buttons'
import { pressLink as pressLinkUtil } from '@/utils/linking'
import { copyToClipboard } from '@/utils/ui-utils'
import { toColor } from '@/utils/uniwind-utils'

export default function SportsEventDetail(): React.JSX.Element {
	const textColor = toColor(useCSSVariable('--color-text'))
	const primaryColor = toColor(useCSSVariable('--color-primary'))
	const warningColor = toColor(useCSSVariable('--color-warning'))
	const successColor = toColor(useCSSVariable('--color-success'))
	const { id } = useLocalSearchParams<{ id: string }>()
	const { t, i18n } = useTranslation('common')
	const language = i18n.language as LanguageKey

	const {
		data: queryData,
		isLoading,
		error
	} = useQuery({
		queryKey: [QUERY_KEYS.UNIVERSITY_SPORTS],
		queryFn: loadUniversitySportsEvents,
		staleTime: 1000 * 60 * 5, // 5 minutes
		gcTime: 1000 * 60 * 60 * 24 // 24 hours
	})

	const sportsEvent: Sports | null | undefined = queryData
		?.flatMap((group) => group.data)
		.find((event) => String(event.id) === id)

	const { scrollHandler, headerStyle, contentInsetAdjustmentBehavior } =
		useSheetDetailScroll()
	const navigation = useNavigation()
	useFocusEffect(
		useCallback(() => {
			if (sportsEvent == null) {
				return
			}
			navigation.setOptions({
				...getPlatformHeaderButtons({
					onShare: async () => {
						trackEvent('Share', {
							type: 'sportsEvent'
						})
						const message = t('pages.event.shareSports', {
							title: sportsLocalizedTitle(sportsEvent, language),
							weekday: t(
								`dates.weekdays.${
									sportsEvent.weekday.toLowerCase() as Lowercase<WeekdayEnum>
								}`
							),
							time: formatFriendlyTimeRange(
								sportsEvent.startTime,
								sportsEvent.endTime
							),
							link: `https://web.neuland.app/events/sports/${id}`
						})
						if (Platform.OS === 'web') {
							await copyToClipboard(message)
							return
						}

						await Share.share({
							message
						})
					}
				})
			})
		}, [navigation, sportsEvent, t, language, id])
	)

	if (isLoading || (!queryData && !error)) {
		// Keep the scroll view mounted so UIKit can attach native scroll edges.
		return (
			<Animated.ScrollView
				testID="sports-event-detail-screen"
				contentContainerClassName="flex-1 justify-center items-center"
				contentInsetAdjustmentBehavior={contentInsetAdjustmentBehavior}
			>
				<LoadingIndicator />
			</Animated.ScrollView>
		)
	}

	if (error && sportsEvent == null) {
		return (
			<ErrorView
				title={error.message}
				statusServices={ServiceStatus.CampusLife}
			/>
		)
	}

	if (sportsEvent == null) {
		return <EventErrorView eventType="sports" />
	}

	const isDescriptionAvailable = hasSportsDescription(sportsEvent)
	const isEmailAvailable = !((sportsEvent.email ?? '') === '')
	const isInvitationLinkAvailable =
		sportsEvent.invitationLink != null && sportsEvent.invitationLink !== ''

	const pressLink = (url: string | null | undefined) => {
		pressLinkUtil(url, `sportsEvent-${id}`)
	}

	const sections: FormListSections[] = [
		{
			header: t('labels.details'),
			items: [
				{
					title: t('pages.event.weekday'),
					value: t(
						`dates.weekdays.${
							sportsEvent.weekday.toLowerCase() as Lowercase<WeekdayEnum>
						}`
					)
				},
				{
					title: t('pages.event.time'),
					value: formatFriendlyTimeRange(
						sportsEvent.startTime,
						sportsEvent.endTime
					)
				},
				{
					title: t('labels.campus'),
					value: CAMPUS_ENUM_TO_LABEL[sportsEvent.campus]
				},
				{
					title: t('pages.event.location'),
					value: sportsEvent.location
				}
			]
		},
		...(isDescriptionAvailable
			? [
					{
						header: t('pages.event.description'),
						item: sportsLocalizedDescription(sportsEvent, language)
					}
				]
			: []),
		{
			header: t('pages.event.contact'),
			items: [
				{
					title: t('pages.event.registration'),
					value: sportsEvent.requiresRegistration
						? t('pages.event.required')
						: t('pages.event.optional'),
					icon: sportsEvent.requiresRegistration
						? {
								ios: 'exclamationmark.triangle.fill',
								android: 'warning',
								web: 'TriangleAlert'
							}
						: {
								ios: 'checkmark.seal',
								android: 'new_releases',
								androidVariant: 'outlined',
								web: 'BadgeCheck'
							},
					iconColor: sportsEvent.requiresRegistration
						? warningColor
						: successColor
				},
				...(isEmailAvailable
					? [
							{
								title: t('pages.event.eMail'),
								value: sportsEvent.email ?? undefined,
								icon: {
									ios: 'envelope',
									android: 'mail' as MaterialIcon,
									web: 'Mail' as LucideIcon
								},
								onPress: () => {
									void Linking.openURL(`mailto:${sportsEvent.email}`)
								},
								textColor: primaryColor
							}
						]
					: []),
				...(isInvitationLinkAvailable
					? [
							{
								title: t('pages.event.invitationLink'),
								value: 'Link',
								icon: {
									ios: 'link',
									android: 'link' as MaterialIcon,
									web: 'Link' as LucideIcon
								},
								onPress: () => {
									pressLink(sportsEvent.invitationLink)
								},
								textColor: primaryColor
							}
						]
					: [])
			]
		}
	]

	const title = sportsLocalizedTitle(sportsEvent, language)
	return (
		<Animated.ScrollView
			testID="sports-event-detail-screen"
			className="px-page"
			contentContainerClassName="gap-3 pb-bottom-safe"
			contentInsetAdjustmentBehavior={contentInsetAdjustmentBehavior}
			onScroll={scrollHandler}
			scrollEventThrottle={16}
		>
			<Stack.Screen
				options={{
					headerTitle: (props) => (
						<View
							className="overflow-hidden"
							style={{
								marginBottom: Platform.OS === 'ios' ? -10 : 0,
								paddingRight: Platform.OS === 'ios' ? 0 : 50
							}}
						>
							<Animated.View style={headerStyle}>
								<HeaderTitle {...props} tintColor={String(textColor)}>
									{title}
								</HeaderTitle>
							</Animated.View>
						</View>
					)
				}}
			/>

			<View className="flex-row items-start pl-1.5 pb-1.5 justify-between">
				<Text
					className="text-text flex-1 text-2xl font-semibold pt-4 text-left"
					allowFontScaling={true}
					minimumFontScale={0.8}
					numberOfLines={2}
				>
					{title}
				</Text>
			</View>
			<View className="self-center pb-3 w-full">
				<FormList sections={sections} sheet />
			</View>
		</Animated.ScrollView>
	)
}
