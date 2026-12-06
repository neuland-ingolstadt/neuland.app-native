import { describe, expect, it } from 'bun:test'
import { createFuzzySearch, normalizeSearchText } from '@/utils/search-utils'

interface Sample {
	id: string
	titleDe: string
	titleEn: string
	location: string
}

const samples: Sample[] = [
	{
		id: '1',
		titleDe: 'Fußball',
		titleEn: 'Soccer',
		location: 'TSV Sportpark'
	},
	{
		id: '2',
		titleDe: 'Mathematik für Informatiker 2',
		titleEn: 'Mathematics for Computer Scientists 2',
		location: 'Münchener Straße 15'
	},
	{
		id: '3',
		titleDe: 'Yoga',
		titleEn: 'Yoga',
		location: 'Gym'
	},
	{
		id: '4',
		titleDe: 'Grund- und Mittelschule an der Pestalozzistraße',
		titleEn: 'Primary and middle school on the Pestalozzistraße',
		location: 'Ingolstadt'
	}
]

describe('normalizeSearchText', () => {
	it('Should map ß to ss', () => {
		expect(normalizeSearchText('Fußball')).toBe('Fussball')
		expect(normalizeSearchText('Straße')).toBe('Strasse')
	})
})

describe('createFuzzySearch', () => {
	const search = createFuzzySearch(samples, [
		{ name: 'titleDe', get: (item) => item.titleDe },
		{ name: 'titleEn', get: (item) => item.titleEn },
		{ name: 'location', get: (item) => item.location }
	])
	const ids = (query: string) => search(query)?.map((item) => item.id) ?? []

	it('Should return null without a search term', () => {
		expect(search('')).toBeNull()
		expect(search('   ')).toBeNull()
	})

	it('Should require every term and allow matches across fields', () => {
		expect(ids('fußball tsv')).toEqual(['1'])
		expect(ids('informatik mathe')).toEqual(['2'])
		expect(ids('fußball yoga')).toEqual([])
	})

	it('Should ignore diacritics and map ß', () => {
		expect(ids('fussball')).toEqual(['1'])
		expect(ids('munchener')).toEqual(['2'])
		expect(ids('strasse')).toEqual(['4', '2'])
	})

	it('Should match regardless of character position', () => {
		// Far enough into the string that Fuse's location penalty would miss it.
		expect(ids('pestalozzi')).toEqual(['4'])
	})

	it('Should honor a custom getTerms tokenizer', () => {
		const titled = createFuzzySearch(
			samples,
			[{ name: 'titleDe', get: (item) => item.titleDe }],
			{
				getTerms: (query) =>
					query
						.split(/\s+/)
						.filter((term) => term !== '' && term.toLowerCase() !== 'prof')
			}
		)
		expect(titled('Prof Fußball')?.map((item) => item.id)).toEqual(['1'])
		expect(titled('Prof')).toBeNull()
	})

	it('Should honor a custom threshold', () => {
		const keys = [{ name: 'titleEn', get: (item: Sample) => item.titleEn }]
		const defaultSearch = createFuzzySearch(samples, keys)
		const strict = createFuzzySearch(samples, keys, { threshold: 0.1 })

		// One-letter typo: matches at default 0.3, rejected at 0.1.
		expect(defaultSearch('socer')?.map((item) => item.id)).toEqual(['1'])
		expect(strict('socer')).toEqual([])
	})
})
