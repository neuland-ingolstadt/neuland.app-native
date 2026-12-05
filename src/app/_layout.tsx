import CrashView from '@/components/Error/crash-view'
import ScreenErrorBoundary from '@/components/Error/screen-error-boundary'
import Provider from '@/components/provider'
import { Splash } from '@/components/splash'
import { useAppIntentsHandler } from '@/hooks/useAppIntentsHandler'
import { usePreferencesStore } from '@/hooks/usePreferencesStore'
import { usePresentationMode } from '@/hooks/usePresentationMode'
import { useTransparentHeaderStyle } from '@/hooks/useTransparentHeader'
import { useUniversalLinkHandler } from '@/hooks/useUniversalLinkHandler'
import i18n from '@/localization/i18n'
import { getPlatformHeaderButtons } from '@/utils/header-buttons'
import '@/global.css'
import { getLocales } from 'expo-localization'
import { useQuickActionRouting } from 'expo-quick-actions/router'
import { Stack } from 'expo-router'
import Head from 'expo-router/head'
import * as ScreenOrientation from 'expo-screen-orientation'
import * as WebBrowser from 'expo-web-browser'
import type React from 'react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AppState, LogBox, Platform } from 'react-native'
import DeviceInfo from 'react-native-device-info'
import { configureReanimatedLogger } from 'react-native-reanimated'
import { useCSSVariable } from 'uniwind'
import { toColor } from '@/utils/uniwind-utils'

WebBrowser.maybeCompleteAuthSession()

configureReanimatedLogger({
	strict: false
})

export const unstable_settings = {
	// Ensure any route can link back to `/`
	anchor: 'index',
	// Keep headers / tabs mounted when a child screen throws.
	screenErrorBoundary: ScreenErrorBoundary
}
// Ignore common React Native warnings
LogBox.ignoreLogs([
	/VirtualizedLists should never be nested inside plain ScrollViews/, // avoid nested list warnings
	/Invalid prop `isParentDetached` supplied to .*React\.Fragment/ // ignore isParentDetached fragment prop warning
])

export const ErrorBoundary = CrashView

function RootLayout(): React.JSX.Element {
	const { t } = useTranslation(['navigation', 'common'])
	const isTablet = DeviceInfo.isTablet()
	const savedLanguage = usePreferencesStore((state) => state.language)
	const presentationMode = usePresentationMode()
	const smallSheetPresentationMode = usePresentationMode(true)
	const transparentHeaderStyle = useTransparentHeaderStyle()

	useQuickActionRouting()
	useUniversalLinkHandler()
	useAppIntentsHandler()

	useEffect(() => {
		if (Platform.OS === 'web') {
			return
		}

		if (isTablet) {
			void ScreenOrientation.unlockAsync()
			return
		}

		void ScreenOrientation.lockAsync(
			ScreenOrientation.OrientationLock.PORTRAIT_UP
		)
	}, [isTablet])

	useEffect(() => {
		const loadLanguage = async (): Promise<void> => {
			if (
				savedLanguage !== null &&
				((Platform.OS === 'android' && Platform.Version < 33) ||
					Platform.OS === 'web')
			) {
				await i18n.changeLanguage(savedLanguage)
			}
		}

		void loadLanguage()
	}, [])

	useEffect(() => {
		const changeLanguage = async (): Promise<void> => {
			const locale = getLocales()[0]
			const language = locale.languageCode
			if (language === 'de' || language === 'en')
				await i18n.changeLanguage(language)
		}

		const handleAppStateChange = (nextAppState: string): void => {
			if (nextAppState === 'active') {
				void changeLanguage()
			}
		}

		const subscription = AppState.addEventListener(
			'change',
			handleAppStateChange
		)

		return () => {
			subscription.remove()
		}
	}, [])
	const backgroundColor = String(
		toColor(useCSSVariable('--color-background')) ?? '#f2f2f2'
	)
	const cardColor = String(toColor(useCSSVariable('--color-card')) ?? '#ffffff')
	const textColor = String(toColor(useCSSVariable('--color-text')) ?? '#1c1c30')
	const primaryColor = String(
		toColor(useCSSVariable('--color-primary')) ?? '#007aff'
	)

	const [isReady, setIsReady] = useState(false)
	useEffect(() => {
		setIsReady(true)
	}, [])

	return (
		<Splash isReady={isReady}>
			<Head>
				<title>Neuland Next</title>
				<meta
					name="description"
					content={t('meta.appDescription', { ns: 'common' })}
				/>
				<meta
					property="og:description"
					content={t('meta.appDescription', { ns: 'common' })}
				/>
				<meta property="expo:handoff" content="true" />
				<meta property="expo:spotlight" content="true" />
			</Head>
			<Stack
				screenOptions={{
					contentStyle: { backgroundColor },
					headerStyle: { backgroundColor: cardColor },
					headerTintColor: primaryColor,
					headerTitleStyle: { color: textColor }
				}}
			>
				<Stack.Screen
					name="(tabs)"
					options={{
						title: t('navigation.home'),
						headerShown: false,
						animation: 'none',
						gestureEnabled: false
					}}
				/>
				<Stack.Screen
					name="index"
					options={{
						title: t('navigation.home'),
						headerShown: false,
						animation: 'none',
						gestureEnabled: false
					}}
				/>

				<Stack.Screen
					name="(screens)/login"
					options={{
						title: t('navigation.loginScreen'),
						animation: 'none',
						gestureEnabled: false,
						headerShown: false,
						headerBackVisible: false,
						headerBackButtonMenuEnabled: false
					}}
				/>
				<Stack.Screen
					name="(screens)/changelog"
					options={{
						title: t('navigation.changelog'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/food-preferences"
					options={{
						title: t('navigation.preferences'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/food-flags"
					options={{
						title: t('navigation.flags'),
						...transparentHeaderStyle,
						...Platform.select({ ios: { presentation: 'modal' } })
					}}
				/>
				<Stack.Screen
					name="(screens)/food-allergens"
					options={{
						title: t('navigation.allergens'),
						...transparentHeaderStyle,
						...Platform.select({ ios: { presentation: 'modal' } })
					}}
				/>
				<Stack.Screen
					name="(screens)/food/[id]"
					options={{
						title: t('navigation.details'),
						...Platform.select({
							ios: {
								...presentationMode
							}
						}),
						...getPlatformHeaderButtons({
							onShare: () => {
								/* do nothing yet */
							}
						})
					}}
				/>
				<Stack.Screen
					name="(screens)/lecture"
					options={{
						title: t('navigation.details'),
						...Platform.select({
							ios: {
								...presentationMode
							}
						}),
						...getPlatformHeaderButtons({
							onShare: () => {
								/* do nothing yet */
							}
						})
					}}
				/>
				<Stack.Screen
					name="(screens)/webview"
					options={{
						title: t('navigation.details'),
						...Platform.select({
							ios: {
								presentation: 'modal'
							}
						})
					}}
				/>
				<Stack.Screen
					name="(screens)/theme"
					options={{
						title: t('navigation.theme'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/timetable-preferences"
					options={{
						title: t('navigation.timetablePreferences'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/app-icon"
					options={{
						title: t('navigation.appIcon'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/profile"
					options={{
						title: t('navigation.profile'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/about"
					options={{
						title: t('navigation.about'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/version"
					options={{
						title: t('navigation.version'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/legal"
					options={{
						title: t('navigation.legal'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/licenses"
					options={{
						title: t('navigation.licenses.title'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/license"
					options={{
						title: t('navigation.license'),
						...Platform.select({
							ios: {
								presentation: 'modal'
							}
						})
					}}
				/>
				<Stack.Screen
					name="(screens)/dashboard"
					options={{
						title: t('navigation.dashboardScreen'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/grades"
					options={{
						title: t('navigation.grades.title'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/room-search"
					options={{
						title: t('navigation.advancedSearch'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/cl-events"
					options={{
						title: t('navigation.clEvents'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/thi-events"
					options={{
						title: t('navigation.thiEvents'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/sports"
					options={{
						title: t('navigation.sports.title'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/member/index"
					options={{
						title: t('navigation.neulandMember'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/member/office-toggle"
					options={{
						headerShown: false
					}}
				/>
				<Stack.Screen
					name="(screens)/calendar"
					options={{
						title: t('navigation.calendar'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/exam"
					options={{
						title: t('navigation.examDetails'),
						...Platform.select({
							ios: {
								...presentationMode,
								...getPlatformHeaderButtons({
									noShare: true
								})
							}
						})
					}}
				/>
				<Stack.Screen
					name="(screens)/links"
					options={{
						title: t('navigation.quicklinks'),
						...Platform.select({
							ios: {
								...smallSheetPresentationMode,
								...getPlatformHeaderButtons({
									noShare: true
								})
							}
						})
					}}
				/>
				<Stack.Screen
					name="(screens)/dots"
					options={{
						title: t('navigation.dots'),
						...Platform.select({
							ios: {
								...smallSheetPresentationMode,
								...getPlatformHeaderButtons({
									noShare: true
								})
							}
						})
					}}
				/>
				<Stack.Screen
					name="(screens)/lecturers"
					options={{
						title: t('navigation.lecturers.title'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/lecturer"
					options={{
						title: t('navigation.lecturer'),
						...Platform.select({
							ios: {
								...presentationMode
							}
						}),
						...getPlatformHeaderButtons({})
					}}
				/>
				<Stack.Screen
					name="(screens)/library"
					options={{
						title: t('navigation.libraryCode'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/news"
					options={{
						title: t('navigation.news'),
						...transparentHeaderStyle
					}}
				/>
				<Stack.Screen
					name="(screens)/onboarding"
					options={{
						headerShown: false,
						animation: 'none',
						gestureEnabled: false
					}}
				/>

				<Stack.Screen
					name="(screens)/whatsnew"
					options={{
						headerShown: false,
						gestureEnabled: false,
						animation: 'fade_from_bottom'
					}}
				/>

				<Stack.Screen
					name="(screens)/room-report"
					options={{
						title: t('navigation.roomReport'),
						...Platform.select({
							ios: {
								presentation: 'modal'
							}
						})
					}}
				/>
				<Stack.Screen
					name="(screens)/feedback"
					options={{
						title: t('navigation.feedback'),
						...Platform.select({
							ios: {
								presentation: 'modal'
							}
						})
					}}
				/>
				<Stack.Screen
					name="(screens)/events/cl/[id]"
					options={{
						title: t('navigation.eventDetails'),
						...Platform.select({
							ios: {
								...presentationMode
							}
						}),
						...getPlatformHeaderButtons({
							onShare: () => {
								/* do nothing yet */
							}
						})
					}}
				/>
				<Stack.Screen
					name="(screens)/cl-clubs"
					options={{
						title: t('common:pages.clEvents.clubs.title')
					}}
				/>
				<Stack.Screen
					name="(screens)/thi-departments"
					options={{
						title: t('common:pages.thiEvents.departments.title')
					}}
				/>
				<Stack.Screen
					name="(screens)/events/organiser/[id]"
					options={{
						title: t('navigation.organiser'),
						...Platform.select({
							ios: {
								...presentationMode
							}
						}),
						...getPlatformHeaderButtons({ noShare: true })
					}}
				/>
				<Stack.Screen
					name="(screens)/events/sports/[id]"
					options={{
						title: t('navigation.eventDetails'),
						...Platform.select({
							ios: {
								...presentationMode
							}
						}),
						...getPlatformHeaderButtons({
							onShare: () => {
								/* do nothing yet */
							}
						})
					}}
				/>
			</Stack>
		</Splash>
	)
}

const ProviderComponent = (): React.JSX.Element => {
	return (
		<Provider>
			<RootLayout />
		</Provider>
	)
}

export default ProviderComponent
