import {
	type UseQueryResult,
	useQueries,
	useQuery
} from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { use, useMemo, useState } from 'react'
import API from '@/api/thi-authenticated-api'
import { NoSessionError } from '@/api/thi-session'
import { UserKindContext } from '@/components/contexts'
import { USER_GUEST, USER_STUDENT } from '@/data/constants'
import { Funktion, type Organisation } from '@/types/thi-api'
import type { NormalizedLecturer } from '@/types/utils'
import { extractFaculty, getPersonalData } from '@/utils/api-utils'
import {
	createLecturerSearch,
	findFacultyOrganisation,
	getLecturerOrganisations,
	LECTURER_GC_TIME_MS,
	LECTURER_STALE_TIME_MS,
	normalizeLecturers
} from '@/utils/lecturers-utils'

function generateSections(lecturers: NormalizedLecturer[] | undefined): {
	title: string
	data: NormalizedLecturer[]
}[] {
	const sections = [] as {
		title: string
		data: NormalizedLecturer[]
	}[]
	let currentLetter = ''

	if (lecturers) {
		for (const lecturer of lecturers) {
			const firstLetter = lecturer.name.charAt(0).toUpperCase()
			if (firstLetter !== currentLetter) {
				currentLetter = firstLetter
				sections.push({ title: currentLetter, data: [lecturer] })
			} else {
				sections[sections.length - 1].data.push(lecturer)
			}
		}
	}

	return sections
}

export function useLecturersData(localSearch: string): {
	allLecturersResult: UseQueryResult<NormalizedLecturer[], Error>
	personalLecturersResult: UseQueryResult<NormalizedLecturer[], Error>
	facultyData: NormalizedLecturer[]
	displaysProfessors: boolean
	organisations: Organisation[]
	selectedOrganisation: Organisation | null
	selectOrganisation: (organisation: Organisation | null) => void
	filteredLecturers: NormalizedLecturer[]
	sections: {
		title: string
		data: NormalizedLecturer[]
	}[]
} {
	const router = useRouter()
	const { userKind = USER_GUEST } = use(UserKindContext)
	// `undefined` until the user picks a chip, so the own faculty is preselected
	const [organisationChoice, setOrganisationChoice] = useState<
		Organisation | null | undefined
	>(undefined)

	const { data } = useQuery({
		queryKey: ['personalData'],
		queryFn: getPersonalData,
		staleTime: 1000 * 60 * 60 * 12, // 12 hours
		gcTime: 1000 * 60 * 60 * 24 * 60, // 60 days
		enabled: userKind === USER_STUDENT
	})

	const results = useQueries({
		queries: [
			{
				queryKey: ['allLecturers'],
				queryFn: async () => {
					const rawData = await API.getLecturers('a', 'z')
					const data = normalizeLecturers(rawData)
					return data
				},
				staleTime: LECTURER_STALE_TIME_MS,
				gcTime: LECTURER_GC_TIME_MS,
				retry(failureCount: number, error: Error) {
					if (error instanceof NoSessionError) {
						router.navigate('/login')
						return false
					}
					return failureCount < 2
				},
				enabled: userKind !== USER_GUEST
			},
			{
				queryKey: ['personalLecturers'],
				queryFn: async () => {
					const rawData = await API.getPersonalLecturers()
					const data = normalizeLecturers(rawData)
					return data
				},
				staleTime: LECTURER_STALE_TIME_MS,
				gcTime: LECTURER_GC_TIME_MS,
				retry(failureCount: number, error: Error) {
					if (error instanceof NoSessionError) {
						router.navigate('/login')
						return false
					}
					return failureCount < 2
				},
				enabled: userKind !== USER_GUEST
			}
		]
	})

	const allLecturersResult = results[0]
	const personalLecturersResult = results[1]

	const faculty = useMemo(() => {
		if (data !== null && data !== undefined) {
			return extractFaculty(data) ?? null
		}
		return null
	}, [data])

	const searchLecturers = useMemo(
		() => createLecturerSearch(allLecturersResult.data ?? []),
		[allLecturersResult.data]
	)

	const searchResults = useMemo(
		() => searchLecturers(localSearch),
		[searchLecturers, localSearch]
	)

	const filteredLecturers = searchResults ?? allLecturersResult.data ?? []

	const { tabData, organisations, displaysProfessors } = useMemo(() => {
		const allData = allLecturersResult.data ?? []
		const displaysProfessors = faculty === null
		const tabData = displaysProfessors
			? allData.filter((lecturer) => lecturer.funktion === Funktion.ProfessorIn)
			: allData

		return {
			tabData,
			organisations: getLecturerOrganisations(tabData),
			displaysProfessors
		}
	}, [faculty, allLecturersResult.data])

	const ownOrganisation =
		faculty === null ? null : findFacultyOrganisation(organisations, faculty)
	const selectedOrganisation =
		organisationChoice === undefined ||
		(organisationChoice !== null && !organisations.includes(organisationChoice))
			? ownOrganisation
			: organisationChoice

	const facultyData = useMemo(
		() =>
			selectedOrganisation === null
				? tabData
				: tabData.filter(
						(lecturer) => lecturer.organisation === selectedOrganisation
					),
		[tabData, selectedOrganisation]
	)

	// search results stay in relevance order, so they get no letter headers
	const sections = useMemo(
		() =>
			searchResults === null
				? generateSections(allLecturersResult.data)
				: [{ title: '', data: searchResults }],
		[searchResults, allLecturersResult.data]
	)

	return {
		allLecturersResult,
		personalLecturersResult,
		facultyData,
		displaysProfessors,
		organisations,
		selectedOrganisation,
		selectOrganisation: setOrganisationChoice,
		filteredLecturers,
		sections
	}
}
