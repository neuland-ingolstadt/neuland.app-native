import { trackEvent } from '@aptabase/react-native'
import type { Feature, FeatureCollection } from 'geojson'
import type React from 'react'
import { memo, use, useCallback, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Platform, SectionList, Text } from 'react-native'
import Divider from '@/components/Universal/divider'
import { MapContext } from '@/contexts/map'
import { usePreferencesStore } from '@/hooks/usePreferencesStore'
import { useSessionStore } from '@/hooks/useSessionStore'
import type { SearchResult, SelectMapElement } from '@/types/map'
import { createFuzzySearch } from '@/utils/search-utils'
import ResultRow from './search-result-row'

interface SearchResultsProps {
	allRooms: FeatureCollection
	selectMapElement: SelectMapElement
	searchQuery: string
	onClearSearch: () => void
}

const SearchResults = ({
	allRooms,
	selectMapElement,
	searchQuery,
	onClearSearch
}: SearchResultsProps): React.JSX.Element => {
	const { t, i18n } = useTranslation('common')
	const { searchHistory, updateSearchHistory } = use(MapContext)
	const unlockedAppIcons = usePreferencesStore(
		(state) => state.unlockedAppIcons
	)
	const addUnlockedAppIcon = usePreferencesStore(
		(state) => state.addUnlockedAppIcon
	)
	const analyticsInitialized = useSessionStore(
		(state) => state.analyticsInitialized
	)
	useEffect(() => {
		if (
			searchQuery.toLocaleLowerCase() === 'neuland' &&
			Platform.OS === 'ios'
		) {
			if (unlockedAppIcons.includes('retro')) {
				return
			}
			Alert.alert(
				t('pages.map.easterEgg.title'),

				t('pages.map.easterEgg.message'),
				[
					{
						text: t('pages.map.easterEgg.confirm'),
						style: 'cancel'
					}
				],
				{ cancelable: false }
			)
			if (analyticsInitialized) {
				trackEvent('EasterEgg', { easterEgg: 'mapSearchNeuland' })
			}

			addUnlockedAppIcon('retro')
		}
	}, [
		addUnlockedAppIcon,
		analyticsInitialized,
		searchQuery,
		t,
		unlockedAppIcons
	])

	const searchRooms = useMemo(
		() =>
			createFuzzySearch<Feature>(
				allRooms.features,
				[
					{
						name: 'raum',
						get: (feature) => feature.properties?.Raum as string | undefined
					},
					{
						name: 'funktion_de',
						get: (feature) =>
							feature.properties?.Funktion_de as string | undefined
					},
					{
						name: 'funktion_en',
						get: (feature) =>
							feature.properties?.Funktion_en as string | undefined
					},
					{
						name: 'gebaeude',
						get: (feature) => feature.properties?.Gebaeude as string | undefined
					}
				],
				{ threshold: 0.4 }
			),
		[allRooms.features]
	)

	const [searchResultsExact, searchResultsFuzzy] = useMemo(() => {
		const matches = searchRooms(searchQuery)
		if (matches == null) {
			return [[], []]
		}

		const roomResults = matches.map((feature) => {
			const room = feature.properties?.Raum as string | undefined
			const subtitle =
				i18n.language === 'de'
					? (feature.properties?.Funktion_de as string | undefined)
					: (feature.properties?.Funktion_en as string | undefined)
			return {
				title: room as string,
				subtitle: subtitle as string,
				isExactMatch: Boolean(
					room?.toUpperCase().includes(searchQuery.toUpperCase())
				),
				item: feature
			}
		})

		const exactMatches = roomResults.filter((result) => result.isExactMatch)
		const fuzzyMatches = roomResults.filter((result) => !result.isExactMatch)

		return [exactMatches, fuzzyMatches]
	}, [searchRooms, searchQuery, i18n.language])

	const addToSearchHistory = useCallback(
		(newHistory: SearchResult): void => {
			const newSearchHistory = searchHistory.filter(
				(history) => history.title !== newHistory.title
			)

			newSearchHistory.unshift(newHistory)

			if (newSearchHistory.length > 5) {
				newSearchHistory.length = 5
			}

			updateSearchHistory(newSearchHistory)
		},
		[searchHistory, updateSearchHistory]
	)

	const renderItem = useCallback(
		({ item }: { item: SearchResult }): React.JSX.Element => (
			<ResultRow
				result={item}
				selectMapElement={selectMapElement}
				updateSearchHistory={addToSearchHistory}
				onClearSearch={onClearSearch}
			/>
		),
		[addToSearchHistory, onClearSearch, selectMapElement]
	)

	const renderSectionHeader = useCallback(
		({ section }: { section: { title: string; data: SearchResult[] } }) => (
			<Text className="text-text text-xl font-medium mb-0.5 pt-2 text-left">
				{section.title}
			</Text>
		),
		[]
	)

	const itemSeparator = useCallback(() => <Divider paddingLeft={50} />, [])

	const sectionListProps = useMemo(
		() => ({
			windowSize: 5,
			maxToRenderPerBatch: 10,
			updateCellsBatchingPeriod: 50,
			removeClippedSubviews: true,
			initialNumToRender: 10
		}),
		[]
	)

	return searchResultsExact.length > 0 || searchResultsFuzzy.length > 0 ? (
		<SectionList
			contentContainerClassName="pb-bottom-safe"
			keyboardShouldPersistTaps="always"
			sections={[
				...(searchResultsExact.length > 0
					? [
							{
								title: t('pages.map.search.results'),
								data: searchResultsExact
							}
						]
					: []),
				...(searchResultsFuzzy.length > 0
					? [
							{
								title: t('pages.map.search.fuzzy'),
								data: searchResultsFuzzy
							}
						]
					: [])
			]}
			keyExtractor={(item, index) => `${item.title}${index}`}
			renderItem={renderItem}
			extraData={onClearSearch}
			ItemSeparatorComponent={itemSeparator}
			stickySectionHeadersEnabled={false}
			renderSectionHeader={renderSectionHeader}
			{...sectionListProps}
		/>
	) : (
		<Text className="text-text text-base py-[30px] text-center">
			{t('pages.map.search.noResults')}
		</Text>
	)
}

export default memo(SearchResults)
