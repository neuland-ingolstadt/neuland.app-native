import { describe, expect, it } from 'bun:test'
import {
	createLecturerSearch,
	findFacultyOrganisation,
	getLecturerOrganisations,
	getLecturerSearchTerms,
	normalizeLecturers,
	parseLecturerIds,
	resolveLecturerLinks
} from '../lecturers-utils'

const lecturer = (
	overrides: Record<string, unknown> = {}
): Record<string, unknown> => ({
	name: 'Mustermann',
	vorname: 'Max',
	tel_dienst: '0841 / 9348 - 100',
	raum: 'G 123',
	...overrides
})

describe('lecturers-utils', () => {
	it('parseLecturerIds - Should parse single and multiple ids', () => {
		expect(parseLecturerIds('abc123')).toEqual(['abc123'])
		expect(parseLecturerIds('id1, id2')).toEqual(['id1', 'id2'])
		expect(parseLecturerIds(12345)).toEqual(['12345'])
		expect(parseLecturerIds(null)).toEqual([])
		expect(parseLecturerIds('')).toEqual([])
		expect(parseLecturerIds('  ')).toEqual([])
	})

	it('resolveLecturerLinks - Should keep THI lastname and initial as one label', () => {
		const lecturers = [
			{ id: '1337', name: 'Georges', vorname: 'Marie' }
		] as never

		expect(resolveLecturerLinks('Georges, M.', ['76229'], lecturers)).toEqual([
			{ name: 'Georges, M.', lecturer: lecturers[0] }
		])
	})

	it('resolveLecturerLinks - Should pair multiple THI-format lecturers by index', () => {
		const lecturers = [
			{ id: 'id1', name: 'Meier', vorname: 'Max' },
			{ id: 'id2', name: 'Müller', vorname: 'Klaus' }
		] as never

		expect(
			resolveLecturerLinks('Meier, M., Müller, K.', ['id1', 'id2'], lecturers)
		).toEqual([
			{ name: 'Meier, M.', lecturer: lecturers[0] },
			{ name: 'Müller, K.', lecturer: lecturers[1] }
		])
	})

	it('resolveLecturerLinks - Should match by last name and initial', () => {
		const lecturers = [
			{ id: '1', name: 'Georges', vorname: 'Marie' },
			{ id: '2', name: 'Georges', vorname: 'Anna' }
		] as never

		expect(
			resolveLecturerLinks('Georges, M.', [], lecturers)[0]?.lecturer?.id
		).toBe('1')
		expect(
			resolveLecturerLinks('Georges, X.', [], lecturers)[0]?.lecturer
		).toBeUndefined()
	})

	it('resolveLecturerLinks - Should not fall back to unique last name when initial mismatches', () => {
		const lecturers = [
			{ id: '9', name: 'Georges', vorname: 'Alexandra' }
		] as never

		expect(
			resolveLecturerLinks('Georges, M.', [], lecturers)[0]?.lecturer
		).toBeUndefined()
	})

	it('resolveLecturerLinks - Should search fallback sources in order', () => {
		const primary = [{ id: 'a', name: 'Alpha', vorname: 'A' }] as never
		const fallback = [{ id: 'b', name: 'Beta', vorname: 'B' }] as never

		expect(
			resolveLecturerLinks('Beta', ['b'], primary, fallback)[0]?.lecturer?.name
		).toBe('Beta')
	})

	it('resolveLecturerLinks - Should match plain last names without THI initial format', () => {
		const lecturers = [{ id: '1', name: 'Muster', vorname: 'Max' }] as never

		expect(resolveLecturerLinks('Muster', [], lecturers)[0]?.lecturer?.id).toBe(
			'1'
		)
	})

	it('resolveLecturerLinks - Should resolve lecturer by id when name does not match', () => {
		const lecturers = [{ id: 'abc', name: 'Smith', vorname: 'John' }] as never

		expect(
			resolveLecturerLinks('Unknown Name', ['abc'], lecturers)[0]?.lecturer?.id
		).toBe('abc')
	})

	it('normalizeLecturers - Should remove dummy entries without first name', () => {
		const entries = [
			lecturer(),
			lecturer({
				name: 'Dummy',
				vorname: null,
				tel_dienst: '0841 / 9348 - 200'
			})
		] as never

		const result = normalizeLecturers(entries)
		expect(result).toHaveLength(1)
		expect(result[0].name).toBe('Mustermann')
	})

	it('normalizeLecturers - Should trim and normalize THI phone numbers', () => {
		const entries = [lecturer({ tel_dienst: '  0841 / 9348 - 100  ' })] as never

		const result = normalizeLecturers(entries)
		expect(result[0].tel_dienst).toBe('+49 841 9348100')
	})

	it('normalizeLecturers - Should strip (0) from international-style numbers', () => {
		const entries = [lecturer({ tel_dienst: '+49 (0) 841 9348 100' })] as never

		expect(normalizeLecturers(entries)[0].tel_dienst).toBe('+49 841 9348100')
	})

	it('normalizeLecturers - Should expand suffix-only and 9348-prefixed numbers', () => {
		expect(
			normalizeLecturers([lecturer({ tel_dienst: '100' })] as never)[0]
				.tel_dienst
		).toBe('+49 841 9348100')
		expect(
			normalizeLecturers([lecturer({ tel_dienst: '-1234' })] as never)[0]
				.tel_dienst
		).toBe('+49 841 93481234')
		expect(
			normalizeLecturers([lecturer({ tel_dienst: '9348123' })] as never)[0]
				.tel_dienst
		).toBe('+49 841 9348123')
	})

	it('normalizeLecturers - Should fix bare 49 country codes and spaced 0841 prefixes', () => {
		expect(
			normalizeLecturers([
				lecturer({ tel_dienst: '49 841 9348100' })
			] as never)[0].tel_dienst
		).toBe('+49 841 9348100')
		expect(
			normalizeLecturers([
				lecturer({ tel_dienst: '0 841 9348100' })
			] as never)[0].tel_dienst
		).toBe('+49 841 9348100')
		expect(
			normalizeLecturers([
				lecturer({ tel_dienst: '+ 49 841 9348100' })
			] as never)[0].tel_dienst
		).toBe('+49 841 9348100')
	})

	it('normalizeLecturers - Should collapse separators between digits and slashes', () => {
		expect(
			normalizeLecturers([
				lecturer({ tel_dienst: '0841-9348/100' })
			] as never)[0].tel_dienst
		).toBe('+49 841 9348100')
		expect(
			normalizeLecturers([
				lecturer({ tel_dienst: '0841(9348)100' })
			] as never)[0].tel_dienst
		).toBe('+49 841 9348100')
	})

	it('normalizeLecturers - Should normalize room_short across spacing variants', () => {
		expect(
			normalizeLecturers([lecturer({ raum: 'G 123 (Bureau)' })] as never)[0]
				.room_short
		).toBe('G123')
		expect(
			normalizeLecturers([lecturer({ raum: 'G123' })] as never)[0].room_short
		).toBe('G123')
		expect(
			normalizeLecturers([lecturer({ raum: 'G   12' })] as never)[0].room_short
		).toBe('G12')
	})

	it('normalizeLecturers - Should fall back to empty room_short when raum is missing', () => {
		expect(
			normalizeLecturers([lecturer({ raum: null })] as never)[0].room_short
		).toBe('')
		expect(
			normalizeLecturers([lecturer({ raum: undefined })] as never)[0].room_short
		).toBe('')
		expect(
			normalizeLecturers([lecturer({ raum: 'Büro' })] as never)[0].room_short
		).toBe('')
	})

	it('normalizeLecturers - Should sort normalized lecturers by last name', () => {
		const entries = [
			lecturer({
				name: 'Zeta',
				vorname: 'Zoe',
				tel_dienst: '0841 / 9348 - 200'
			}),
			lecturer({
				name: 'Alpha',
				vorname: 'Anna',
				tel_dienst: '0841 / 9348 - 100'
			})
		] as never

		const result = normalizeLecturers(entries)
		expect(result.map((entry) => entry.name)).toEqual(['Alpha', 'Zeta'])
	})
})

describe('lecturer search', () => {
	const lecturers = [
		{
			id: '1',
			name: 'Müller',
			vorname: 'Klaus',
			tel_dienst: '+49 841 93481111',
			raum: 'G123'
		},
		{
			id: '2',
			name: 'Mustermann',
			vorname: 'Max',
			tel_dienst: '+49 841 93482222',
			raum: 'A001'
		},
		{
			id: '3',
			name: 'Beispiel',
			vorname: 'Klaus',
			tel_dienst: '',
			raum: null
		},
		{
			id: '4',
			name: 'Ünlü',
			vorname: 'Ömer',
			tel_dienst: '',
			raum: ''
		}
	] as never
	const search = createLecturerSearch(lecturers)
	const ids = (query: string) => search(query)?.map((lecturer) => lecturer.id)

	it('getLecturerSearchTerms - Should split on spaces and commas', () => {
		expect(getLecturerSearchTerms('  Müller, Klaus ')).toEqual([
			'Müller',
			'Klaus'
		])
		expect(getLecturerSearchTerms('K. Müller')).toEqual(['K', 'Müller'])
	})

	it('getLecturerSearchTerms - Should drop punctuation around words', () => {
		expect(getLecturerSearchTerms('Müller?! "(Klaus)"')).toEqual([
			'Müller',
			'Klaus'
		])
		// iOS turns a double space into ". "
		expect(getLecturerSearchTerms('Klaus. ')).toEqual(['Klaus'])
		expect(getLecturerSearchTerms('Klaus Müller.')).toEqual(['Klaus', 'Müller'])
		expect(getLecturerSearchTerms('Müller .')).toEqual(['Müller'])
		expect(getLecturerSearchTerms('Müller - Klaus')).toEqual([
			'Müller',
			'Klaus'
		])
		expect(getLecturerSearchTerms('Müller-Lüdenscheid')).toEqual([
			'Müller-Lüdenscheid'
		])
		expect(getLecturerSearchTerms('+49 841')).toEqual(['+49', '841'])
	})

	it('getLecturerSearchTerms - Should drop academic titles', () => {
		expect(
			getLecturerSearchTerms('Prof. Dr.-Ing. Dr. rer. nat. (FH) Max')
		).toEqual(['Max'])
		expect(getLecturerSearchTerms('Professorin Dr Max')).toEqual(['Max'])
		expect(getLecturerSearchTerms('Prof. Dr.-Ing Max')).toEqual(['Max'])
		expect(getLecturerSearchTerms('Dipl.-Ing Max')).toEqual(['Max'])
		expect(getLecturerSearchTerms('Dipl-Ing Max')).toEqual(['Max'])
		expect(getLecturerSearchTerms('DIPL.-KFM. Max (Univ.)')).toEqual(['Max'])
		expect(getLecturerSearchTerms('Dr. phil. Max')).toEqual(['Max'])
	})

	it.each([
		'Professor Doktor',
		'Dipl.-Des.',
		'Priv.-Doz. Dr. habil.',
		'Dipl.-Inf.',
		'Dr. jur.',
		'Dipl.-Math.',
		'Dr. med.',
		'Dr. oec. publ.',
		'Dipl.-Phys.',
		'Dr. rer. pol.',
		'Dr. techn.',
		'Dipl.-Wirt.-Ing.',
		'B.A.',
		'B.Eng.',
		'B.Sc.',
		'LL.M.',
		'BSc',
		'LLM',
		'MSc',
		'PhD'
	])('getLecturerSearchTerms - Should drop the title "%s"', (title) => {
		expect(getLecturerSearchTerms(`${title} Max`)).toEqual(['Max'])
	})

	it('getLecturerSearchTerms - Should drop degrees', () => {
		expect(getLecturerSearchTerms('M.Sc. Max')).toEqual(['Max'])
		expect(getLecturerSearchTerms('MSc Max PH.D.')).toEqual(['Max'])
		expect(getLecturerSearchTerms('M.A. Max')).toEqual(['Max'])
		expect(getLecturerSearchTerms('M.Eng. Max')).toEqual(['Max'])
		expect(getLecturerSearchTerms('Ma Max')).toEqual(['Ma', 'Max'])
		expect(getLecturerSearchTerms('Ma. Meng Meng.')).toEqual([
			'Ma',
			'Meng',
			'Meng'
		])
	})

	it('getLecturerSearchTerms - Should split titles written without a space', () => {
		expect(getLecturerSearchTerms('Dr.Müller')).toEqual(['Müller'])
		expect(getLecturerSearchTerms('Prof.Dr.-Ing.Müller')).toEqual(['Müller'])
	})

	it('getLecturerSearchTerms - Should drop an honorary doctorate but keep initials', () => {
		expect(getLecturerSearchTerms('Prof. Dr. h. c. Müller')).toEqual(['Müller'])
		expect(getLecturerSearchTerms('Dr. h.c. Müller')).toEqual(['Müller'])
		expect(getLecturerSearchTerms('Müller Dr. h.c.')).toEqual(['Müller'])
		expect(getLecturerSearchTerms('H. C. Müller')).toEqual(['Müller'])
		expect(getLecturerSearchTerms('H. Müller')).toEqual(['H', 'Müller'])
	})

	it('getLecturerSearchTerms - Should keep names that look like title parts', () => {
		expect(getLecturerSearchTerms('Drexler Phil Ing-Marie')).toEqual([
			'Drexler',
			'Phil',
			'Ing-Marie'
		])
	})

	it('createLecturerSearch - Should match first and last name in any order', () => {
		expect(ids('Klaus Müller')).toEqual(['1'])
		expect(ids('Müller Klaus')).toEqual(['1'])
		expect(ids('Prof. Dr. Müller')?.[0]).toBe('1')
	})

	it('createLecturerSearch - Should handle titles and punctuation', () => {
		expect(ids('Müller.')?.[0]).toBe('1')
		expect(ids('Dr.Müller')?.[0]).toBe('1')
		expect(ids('Klaus Müller.')).toEqual(['1'])
		expect(ids('Prof. Dr. h. c. Müller')?.[0]).toBe('1')
		expect(ids('Dipl.-Ing Müller')?.[0]).toBe('1')
	})

	it('createLecturerSearch - Should require every word to match', () => {
		expect(ids('Max Müller')).toEqual([])
	})

	it('createLecturerSearch - Should ignore diacritics', () => {
		expect(ids('Muller')?.[0]).toBe('1')
		expect(ids('Omer Unlu')).toEqual(['4'])
	})

	it('createLecturerSearch - Should find rooms', () => {
		expect(ids('G123')?.[0]).toBe('1')
	})

	it('createLecturerSearch - Should return null without a search term', () => {
		expect(search('')).toBeNull()
		expect(search('   ')).toBeNull()
		expect(search('Prof. Dr.')).toBeNull()
	})
})

describe('lecturer organisations', () => {
	const withOrganisation = (...organisations: (string | null)[]) =>
		organisations.map((organisation) => ({ organisation })) as never

	it('getLecturerOrganisations - Should order by size and skip empty values', () => {
		expect(
			getLecturerOrganisations(
				withOrganisation(
					'Sprachenzentrum',
					'Verwaltung',
					'Fakultät Maschinenbau',
					null,
					'',
					'Verwaltung',
					'Fakultät Informatik',
					'Fakultät Maschinenbau',
					'Verwaltung'
				)
			)
			// equal sizes in alphabetical order
		).toEqual([
			'Verwaltung',
			'Fakultät Maschinenbau',
			'Fakultät Informatik',
			'Sprachenzentrum'
		] as never)
	})

	it('findFacultyOrganisation - Should match faculty names against API values', () => {
		const organisations = [
			'THI Business School',
			'Fakultät Elektro- und Informationstechnik',
			'Fakultät Informatik',
			'THI Campus für Weiterbildung'
		] as never

		expect(findFacultyOrganisation(organisations, 'Informatik')).toBe(
			'Fakultät Informatik' as never
		)
		expect(findFacultyOrganisation(organisations, 'Business School')).toBe(
			'THI Business School' as never
		)
		expect(
			findFacultyOrganisation(organisations, 'Campus für Weiterbildung')
		).toBe('THI Campus für Weiterbildung' as never)
		expect(findFacultyOrganisation(organisations, 'Maschinenbau')).toBeNull()
	})
})
