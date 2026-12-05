import { FlashList } from '@shopify/flash-list'
import { selectionAsync } from 'expo-haptics'
import { useNavigation } from 'expo-router'
import type React from 'react'
import { useLayoutEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, Pressable, Text, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { useCSSVariable, useUniwind } from 'uniwind'
import PlatformIcon from '@/components/Universal/icon'
import allergenMap from '@/data/allergens.json'
import flapMap from '@/data/mensa-flags.json'
import { useFoodFilterStore } from '@/hooks/useFoodFilterStore'
import type { LanguageKey } from '@/localization/i18n'
import { lightTheme } from '@/styles/themes'
import { createFuzzySearch } from '@/utils/search-utils'
import { toColor } from '@/utils/uniwind-utils'

interface PickerItem {
	key: string
	title: string
	titleDe: string
	titleEn: string
}

interface ItemsPickerScreenProps {
	type: 'allergens' | 'flags'
}

const ItemsPickerScreen = ({
	type
}: ItemsPickerScreenProps): React.JSX.Element => {
	const data = type === 'allergens' ? allergenMap : flapMap
	const placeholderKey =
		type === 'allergens' ? 'allergensSearch' : 'flagsSearch'
	const { theme } = useUniwind()
	const isDark = theme === 'dark'
	const textColor = toColor(useCSSVariable('--color-text'))
	const primaryColor = toColor(useCSSVariable('--color-primary'))
	const { t, i18n } = useTranslation('food')
	const [searchQuery, setSearchQuery] = useState<string>('')

	const pickerItems = useMemo(
		() =>
			Object.entries(data)
				.filter(([key]) => key !== '_source')
				.map(([key, value]) => ({
					key,
					title: value[i18n.language as LanguageKey],
					titleDe: value.de,
					titleEn: value.en
				})),
		[data, i18n.language]
	)

	const searchItems = useMemo(
		() =>
			createFuzzySearch(pickerItems, [
				{ name: 'titleDe', get: (item) => item.titleDe },
				{ name: 'titleEn', get: (item) => item.titleEn }
			]),
		[pickerItems]
	)

	const filteredEntries = useMemo(() => {
		const matches = searchItems(searchQuery)
		const entries = matches ?? pickerItems
		return [...entries].sort((a, b) => a.title.localeCompare(b.title))
	}, [searchItems, searchQuery, pickerItems])

	const preferencesSelection = useFoodFilterStore(
		(state) => state.preferencesSelection
	)
	const toggleSelectedPreferences = useFoodFilterStore(
		(state) => state.toggleSelectedPreferences
	)
	const allergenSelection = useFoodFilterStore(
		(state) => state.allergenSelection
	)
	const toggleSelectedAllergens = useFoodFilterStore(
		(state) => state.toggleSelectedAllergens
	)

	const navigation = useNavigation()

	useLayoutEffect(() => {
		navigation.setOptions({
			headerSearchBarOptions: {
				placeholder: t(`navigation.${placeholderKey}`, {
					ns: 'navigation'
				}),
				textColor,
				...Platform.select({
					android: {
						headerIconColor: textColor,
						hintTextColor: textColor
					}
				}),
				shouldShowHintSearchIcon: false,
				hideWhenScrolling: false,
				onChangeText: (event: { nativeEvent: { text: string } }) => {
					setSearchQuery(event.nativeEvent.text)
				}
			}
		})
	}, [navigation, isDark, textColor, t, placeholderKey])

	const renderItem = ({ item }: { item: PickerItem }) => {
		const isSelected =
			type === 'allergens'
				? allergenSelection.includes(item.key)
				: preferencesSelection.includes(item.key)

		const toggleItem = () => {
			if (Platform.OS === 'ios') {
				void selectionAsync()
			}
			if (type === 'allergens') {
				toggleSelectedAllergens(item.key)
			} else {
				toggleSelectedPreferences(item.key)
			}
		}

		return (
			<Pressable
				testID={`${type}-option-${item.key}`}
				accessibilityRole="checkbox"
				accessibilityState={{ checked: isSelected }}
				className="bg-card rounded-2xl mb-2 min-h-[52px] px-4 py-3.5 flex-row items-center justify-between"
				onPress={toggleItem}
			>
				<Text className="text-text text-base flex-1 mr-2">{item.title}</Text>
				{isSelected && (
					<PlatformIcon
						ios={{
							name: 'checkmark.circle.fill',
							size: 18
						}}
						android={{
							name: 'check_circle',
							size: 21
						}}
						web={{
							name: 'Check',
							size: 18
						}}
						style={{ color: primaryColor }}
					/>
				)}
			</Pressable>
		)
	}

	if (filteredEntries.length > 0) {
		return (
			<FlashList
				testID={`${type}-picker`}
				data={filteredEntries}
				renderItem={renderItem}
				contentContainerStyle={{
					paddingHorizontal: lightTheme.margins.page,
					paddingTop: 10,
					paddingBottom: lightTheme.margins.bottomSafeArea
				}}
				showsVerticalScrollIndicator={false}
				scrollEventThrottle={16}
			/>
		)
	}
	return (
		<View className="flex-1 justify-center items-center px-page">
			<Text className="text-label text-base text-center">
				{t(type === 'allergens' ? 'empty.allergens' : 'empty.flags')}
			</Text>
		</View>
	)
}

const Screen = ({ type }: ItemsPickerScreenProps): React.JSX.Element => {
	return (
		<SafeAreaProvider>
			<SafeAreaView style={{ flex: 1 }} edges={['top']}>
				<ItemsPickerScreen type={type} />
			</SafeAreaView>
		</SafeAreaProvider>
	)
}

export default Screen
