import { useNavigation } from 'expo-router'
import type React from 'react'
import { use, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { useCSSVariable } from 'uniwind'
import { UserKindContext } from '@/components/contexts'
import ErrorView from '@/components/Error/error-view'
import PagerView from '@/components/Layout/pager-view'
import LecturerList from '@/components/Lecturers/lecturer-list'
import LecturerSearchSectionList from '@/components/Lecturers/lecturer-search-section-list'
import { lecturersStyles as styles } from '@/components/Lecturers/lecturers-styles'
import FilterChips from '@/components/Universal/filter-chips'
import ToggleRow from '@/components/Universal/toggle-row'
import { USER_GUEST } from '@/data/constants'
import { useLecturersData } from '@/hooks/useLecturersData'
import { guestError } from '@/utils/api-utils'
import { toColor } from '@/utils/uniwind-utils'

export default function LecturersScreen(): React.JSX.Element {
	const { userKind = USER_GUEST } = use(UserKindContext)
	const navigation = useNavigation()
	const [selectedPage, setSelectedPage] = useState(0)
	const textColor = toColor(useCSSVariable('--color-text'))
	const { t } = useTranslation(['common', 'api'])
	const pagerViewRef = useRef<PagerView>(null)
	const [localSearch, setLocalSearch] = useState('')
	const [isSearchBarFocused, setLocalSearchBarFocused] = useState(false)

	const {
		allLecturersResult,
		personalLecturersResult,
		facultyData,
		displaysProfessors,
		organisations,
		selectedOrganisation,
		selectOrganisation,
		filteredLecturers,
		sections
	} = useLecturersData(localSearch)

	function setPage(page: number): void {
		pagerViewRef.current?.setPage(page)
	}

	useLayoutEffect(() => {
		navigation.setOptions({
			headerSearchBarOptions: {
				placeholder: t('navigation.lecturers.search', {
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
					const text = event.nativeEvent.text
					setLocalSearch(text)
				},
				onFocus: () => {
					setLocalSearchBarFocused(true)
				},
				onClose: () => {
					setLocalSearchBarFocused(false)
				},
				onCancelButtonPress: () => {
					setLocalSearchBarFocused(false)
				}
			}
		})
	}, [navigation, t, textColor])

	return (
		<SafeAreaProvider>
			<SafeAreaView
				testID="lecturers-screen"
				style={styles.page}
				edges={['top']}
			>
				{userKind === USER_GUEST ? (
					<ErrorView title={guestError} />
				) : !isSearchBarFocused ? (
					<View style={styles.searchContainer}>
						<View style={styles.viewHorizontal}>
							<ToggleRow
								items={[
									t('pages.lecturers.personal'),
									displaysProfessors
										? t('pages.lecturers.professors')
										: t('pages.lecturers.faculty')
								]}
								selectedElement={selectedPage}
								setSelectedElement={setPage}
							/>
						</View>
						<PagerView
							style={styles.page}
							initialPage={selectedPage}
							onPageSelected={(e: { nativeEvent: { position: number } }) => {
								setSelectedPage(e.nativeEvent.position)
							}}
							ref={pagerViewRef}
						>
							<View key="personal" style={styles.page} collapsable={false}>
								<LecturerList
									queryResult={personalLecturersResult}
									lecturers={personalLecturersResult.data}
									variant="personal"
								/>
							</View>
							<View key="faculty" style={styles.page} collapsable={false}>
								<LecturerList
									queryResult={allLecturersResult}
									lecturers={facultyData}
									variant="faculty"
									header={
										<View className="mb-3">
											<FilterChips
												chips={organisations.map((organisation) => ({
													id: organisation,
													label: t(
														`lecturerOrganizationsShort.${organisation}`,
														{ ns: 'api', defaultValue: organisation }
													)
												}))}
												selectedId={selectedOrganisation}
												onSelect={selectOrganisation}
												allLabel={t('pages.lecturers.filterAll')}
											/>
										</View>
									}
								/>
							</View>
						</PagerView>
					</View>
				) : (
					<LecturerSearchSectionList
						queryResult={allLecturersResult}
						filteredLecturersCount={filteredLecturers.length}
						sections={sections}
					/>
				)}
			</SafeAreaView>
		</SafeAreaProvider>
	)
}
