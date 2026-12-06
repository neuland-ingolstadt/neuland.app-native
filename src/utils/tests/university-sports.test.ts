import { describe, expect, it } from 'bun:test'
import type { Sports } from '@/types/university-sports'
import {
	createSportsSearch,
	hasSportsDescription,
	sportsLocalizedDescription,
	sportsLocalizedTitle,
	weekdaySortIndex
} from '@/types/university-sports'
import { normalizeSearchText } from '@/utils/search-utils'

const sport = (overrides?: {
	id?: number
	deTitle?: string
	enTitle?: string
	location?: string
	campus?: Sports['campus']
	deDescription?: string | null
	enDescription?: string | null
}): Sports => ({
	id: overrides?.id ?? 1,
	weekday: 'MONDAY',
	campus: overrides?.campus ?? 'INGOLSTADT',
	location: overrides?.location ?? 'Gym',
	startTime: '18:00:00Z',
	endTime: null,
	requiresRegistration: false,
	invitationLink: null,
	email: null,
	sportsCategory: 'OTHER',
	contents: {
		de: {
			title: overrides?.deTitle ?? 'Basketball DE',
			description:
				overrides?.deDescription === undefined
					? 'Beschreibung'
					: overrides.deDescription
		},
		en: {
			title: overrides?.enTitle ?? 'Basketball EN',
			description:
				overrides?.enDescription === undefined
					? 'Description'
					: overrides.enDescription
		}
	}
})

describe('university-sports', () => {
	it('weekdaySortIndex - Should return calendar order indexes', () => {
		expect(weekdaySortIndex('MONDAY')).toBe(0)
		expect(weekdaySortIndex('WEDNESDAY')).toBe(2)
		expect(weekdaySortIndex('SUNDAY')).toBe(6)
	})

	it('sportsLocalizedTitle - Should prefer the requested language and fall back to English', () => {
		expect(sportsLocalizedTitle(sport(), 'de')).toBe('Basketball DE')
		expect(sportsLocalizedTitle(sport(), 'en')).toBe('Basketball EN')
		expect(
			sportsLocalizedTitle(
				{
					...sport(),
					contents: {
						en: { title: 'Basketball EN', description: null }
					} as Sports['contents']
				},
				'de'
			)
		).toBe('Basketball EN')
	})

	it('sportsLocalizedDescription - Should prefer language, then English, then empty string', () => {
		expect(sportsLocalizedDescription(sport(), 'de')).toBe('Beschreibung')
		expect(
			sportsLocalizedDescription(sport({ deDescription: null }), 'de')
		).toBe('Description')
		expect(
			sportsLocalizedDescription(
				sport({ deDescription: null, enDescription: null }),
				'de'
			)
		).toBe('')
	})

	it('hasSportsDescription - Should detect non-empty descriptions in either language', () => {
		expect(hasSportsDescription(sport())).toBe(true)
		expect(
			hasSportsDescription(sport({ deDescription: null, enDescription: null }))
		).toBe(false)
		expect(
			hasSportsDescription(sport({ deDescription: '', enDescription: 'Hi' }))
		).toBe(true)
		expect(
			hasSportsDescription(sport({ deDescription: 'Hi', enDescription: null }))
		).toBe(true)
	})

	it('normalizeSearchText - Should map ß to ss for sports queries', () => {
		expect(normalizeSearchText('Fußball')).toBe('Fussball')
		expect(normalizeSearchText('Münchener Straße')).toBe('Münchener Strasse')
		expect(normalizeSearchText('ßẞ')).toBe('ssss')
	})
})

describe('createSportsSearch', () => {
	const football = sport({
		id: 1,
		deTitle: 'Fußball',
		enTitle: 'Soccer',
		location: 'TSV Sportpark'
	})
	const dance = sport({
		id: 2,
		deTitle: 'Tanz',
		enTitle: 'Dance',
		location: 'Münchener Straße 15'
	})
	const yoga = sport({
		id: 3,
		deTitle: 'Yoga',
		enTitle: 'Yoga',
		location: 'Gym',
		campus: 'NEUBURG'
	})
	const search = createSportsSearch([football, dance, yoga])
	const ids = (query: string) => search(query)?.map((item) => item.id) ?? []

	it('Should return null without a search term', () => {
		expect(search('')).toBeNull()
		expect(search('   ')).toBeNull()
	})

	it('Should match titles and locations', () => {
		expect(ids('basket')).toEqual([])
		expect(ids('Soccer')).toEqual([1])
		expect(ids('Tanz')).toEqual([2])
		expect(ids('Sportpark')).toEqual([1])
	})

	it('Should ignore diacritics in titles and locations', () => {
		expect(ids('munchener')).toEqual([2])
		expect(ids('strasse')).toEqual([2])
	})

	it('Should map ß so ascii queries find German titles and streets', () => {
		expect(ids('fussball')).toEqual([1])
		expect(ids('fußball')).toEqual([1])
		expect(ids('strasse')).toEqual([2])
	})

	it('Should require every word and allow terms across fields', () => {
		expect(ids('fußball tsv')).toEqual([1])
		expect(ids('fussball tsv')).toEqual([1])
		expect(ids('fußball yoga')).toEqual([])
	})

	it('Should match either language title', () => {
		expect(ids('Soccer')).toEqual([1])
		expect(ids('Fußball')).toEqual([1])
	})

	it('Should not match campus labels', () => {
		expect(ids('ingolstadt')).toEqual([])
		expect(ids('neuburg')).toEqual([])
		expect(ids('stadt')).toEqual([])
	})
})
