import { trackEvent } from '@aptabase/react-native'
import type { components } from '@neuland-ingolstadt/backend-core-api'
import type React from 'react'
import { memo, use, useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
	Image,
	Linking,
	Platform,
	Pressable,
	Text,
	useWindowDimensions,
	View
} from 'react-native'
import Animated, {
	interpolate,
	useAnimatedStyle,
	useSharedValue,
	withSpring,
	withTiming
} from 'react-native-reanimated'
import { useCSSVariable } from 'uniwind'
import type { Announcement } from '@/api/neuland-core-api'
import { DashboardContext, UserKindContext } from '@/components/contexts'
import PlatformIcon from '@/components/Universal/icon'
import type { LanguageKey } from '@/localization/i18n'
import i18n from '@/localization/i18n'
import { toColor } from '@/utils/uniwind-utils'
import { getAnnouncementPlatform } from '@/utils/web-host'

type UserKindEnum = components['schemas']['UserKindEnum']

const ANNOUNCEMENT_STYLES = {
	INFO: {
		background: 'bg-primary-background',
		ios: { name: 'megaphone.fill', size: 15 },
		android: { name: 'campaign', size: 23, variant: 'outlined' },
		web: { name: 'Megaphone', size: 20 }
	},
	WARNING: {
		background: 'bg-warning/15',
		ios: { name: 'exclamationmark.triangle.fill', size: 15 },
		android: { name: 'warning', size: 23, variant: 'filled' },
		web: { name: 'TriangleAlert', size: 20 }
	},
	CRITICAL: {
		background: 'bg-notification/15',
		ios: { name: 'exclamationmark.octagon.fill', size: 16 },
		android: { name: 'error', size: 23, variant: 'filled' },
		web: { name: 'OctagonAlert', size: 20 }
	}
} as const

interface AnnouncementCardProps {
	data: Announcement[]
}

const AnnouncementCard = ({
	data
}: AnnouncementCardProps): React.JSX.Element | null => {
	const { hiddenAnnouncements, hideAnnouncement } = use(DashboardContext)
	const { t } = useTranslation('navigation')
	const { userKind = 'guest' } = use(UserKindContext)
	const labelColor = toColor(useCSSVariable('--color-label'))
	const warningColor = toColor(useCSSVariable('--color-warning'))
	const criticalColor = toColor(useCSSVariable('--color-notification'))
	const { width } = useWindowDimensions()
	const isLargeScreen = width > 768

	const scale = useSharedValue(1)
	const rotation = useSharedValue(0)

	const animatedIconStyle = useAnimatedStyle(() => {
		return {
			transform: [
				{ scale: scale.value },
				{ rotate: `${interpolate(rotation.value, [0, 1], [0, 3.5])}deg` }
			]
		}
	})

	const handlePressIn = () => {
		scale.value = withSpring(1.1, { damping: 10, stiffness: 100 })
		rotation.value = withTiming(1, { duration: 150 })
	}

	const handlePressOut = () => {
		scale.value = withSpring(1, { damping: 10, stiffness: 100 })
		rotation.value = withTiming(0, { duration: 150 })
	}

	const filterAnnouncements = useCallback(
		(announcements: Announcement[]): Announcement[] => {
			const platform = getAnnouncementPlatform()
			const now = Date.now()
			return announcements
				.filter(
					(announcement) =>
						announcement.platforms.includes(platform) &&
						announcement.userKinds.includes(
							userKind?.toUpperCase() as UserKindEnum
						) &&
						new Date(announcement.startDateTime).getTime() < now &&
						new Date(announcement.endDateTime).getTime() > now &&
						(announcement.dismissible === false ||
							!hiddenAnnouncements.includes(String(announcement.id)))
				)
				.sort((a, b) => a.priority - b.priority)
		},
		[hiddenAnnouncements, userKind]
	)

	const filteredAnnouncements = useMemo(
		() => filterAnnouncements(data),
		[data, filterAnnouncements]
	)

	const handlePressClose = useCallback(
		(id: number) => () => {
			const idKey = String(id)
			trackEvent('Announcement', { close: idKey })
			hideAnnouncement(idKey)
		},
		[hideAnnouncement]
	)

	const handlePressLink = useCallback(
		(url: string | null | undefined, id: number) => () => {
			if (url != null && url !== '') {
				trackEvent('Announcement', { link: String(id) })
				void Linking.openURL(url)
			}
		},
		[]
	)

	if (filteredAnnouncements.length === 0) {
		return null
	}

	const {
		id,
		contents,
		url,
		imageUrl,
		dismissible = true,
		icon = 'INFO'
	} = filteredAnnouncements[0]
	// Falls back for icons this app version does not know yet
	const iconStyle = ANNOUNCEMENT_STYLES[icon] ?? ANNOUNCEMENT_STYLES.INFO
	const iconColor = {
		INFO: undefined,
		WARNING: warningColor,
		CRITICAL: criticalColor
	}[icon]
	const language = i18n.language as LanguageKey
	const localized = contents[language] ?? contents.en

	return (
		<Pressable
			onPress={handlePressLink(url, id)}
			onPressIn={handlePressIn}
			onPressOut={handlePressOut}
			className="bg-card border-hairline border-border rounded-lg mx-page my-1.5 w-auto overflow-hidden"
		>
			<View className="p-card">
				<View className="items-center flex-row gap-2.5">
					<View
						className={`w-9 h-9 rounded-full justify-center items-center mr-1 ${iconStyle.background}`}
					>
						<Animated.View style={animatedIconStyle}>
							<PlatformIcon
								ios={iconStyle.ios}
								android={iconStyle.android}
								web={iconStyle.web}
								style={iconColor ? { color: iconColor } : undefined}
							/>
						</Animated.View>
					</View>
					<Text className="text-text flex-1 text-[17px] font-semibold android:pb-0.5">
						{localized?.title ?? ''}
					</Text>
					{dismissible && (
						<Pressable
							onPress={handlePressClose(id)}
							hitSlop={10}
							className="w-8 h-8 items-center justify-center"
						>
							<PlatformIcon
								ios={{ name: 'xmark', size: 14 }}
								android={{ name: 'close', size: 24 }}
								web={{ name: 'X', size: 20 }}
								style={{ color: labelColor, opacity: 0.7 }}
							/>
						</Pressable>
					)}
				</View>
				<View
					className={`gap-card items-start ${isLargeScreen ? 'flex-row' : 'flex-col'}`}
				>
					<Text className="text-text text-[15px] mt-3 flex-1">
						{localized?.description ?? ''}
					</Text>
					{imageUrl && (
						<Image
							source={{ uri: imageUrl }}
							className={`w-full self-center rounded-md max-w-[450px] h-[130px] ${isLargeScreen ? 'w-[450px] mt-0 flex-1' : ''}`}
							style={
								Platform.OS === 'web'
									? { resizeMode: 'cover' }
									: { objectFit: 'cover' }
							}
						/>
					)}
				</View>
				{url != null && url !== '' && (
					<Text className="text-label text-xs mt-3 text-right">
						{t('cards.announcements.readMore')}
					</Text>
				)}
			</View>
		</Pressable>
	)
}

export default memo(AnnouncementCard)
