import Fuse from 'fuse.js'
import type { Lecturers, Organisation } from '@/types/thi-api'
import type { NormalizedLecturer } from '@/types/utils'

/** Lecturer directory data changes rarely; pull-to-refresh still forces a refetch. */
export const LECTURER_STALE_TIME_MS = 1000 * 60 * 60 * 12 // 12 hours
export const LECTURER_GC_TIME_MS = 1000 * 60 * 60 * 24 * 7 // 7 days

const LECTURER_SEARCH_KEYS = ['name', 'vorname', 'tel_dienst', 'raum']

/** Titles that also count without a period, as in "Prof Müller". */
const STANDALONE_TITLES = new Set([
	'prof',
	'professor',
	'professorin',
	'dr',
	'doktor'
])

/**
 * Parts of abbreviated titles as written at THI, such as "Dr.-Ing.",
 * "Dipl.-Kfm." or "Dr. rer. nat.". They only count as a title with a period or
 * inside a hyphenated title, so that names such as "Phil" stay searchable.
 */
const TITLE_ABBREVIATIONS = new Set([
	...STANDALONE_TITLES,
	'des',
	'dipl',
	'doz',
	'habil',
	'inf',
	'ing',
	'jur',
	'kfm',
	'math',
	'med',
	'nat',
	'oec',
	'phil',
	'phys',
	'pol',
	'priv',
	'publ',
	'rer',
	'techn',
	'univ',
	'wirt'
])

/** Degrees such as "M.Sc." or "Ph.D.", compared without periods. */
const DEGREES = new Set([
	'ba',
	'beng',
	'bsc',
	'llm',
	'ma',
	'meng',
	'msc',
	'phd'
])

/** Degrees that are no names, so they also count without a period. */
const DEGREES_WITHOUT_PERIOD = new Set(['bsc', 'llm', 'msc', 'phd'])

/** "Dr. h. c." consists of single letters, which elsewhere are initials. */
const HONORARY_DOCTORATE = /(^|[\s,.])h\.\s*c\.(?=[\s,]|$)/giu

/** A word with an optional period, so "Dr.Müller" becomes "Dr." and "Müller". */
const QUERY_WORD = /[^\s,.]+\.?/gu

const WORD_CHARACTER = /[\p{L}\p{N}]/u

export interface LecturerLink {
	name: string
	lecturer?: NormalizedLecturer
}

export function parseLecturerIds(
	rawIds: string | number | null | undefined
): string[] {
	if (rawIds == null) return []
	const normalized = String(rawIds).trim()
	if (normalized === '') return []
	return normalized
		.split(/,\s*/)
		.map((id) => id.trim())
		.filter(Boolean)
}

function findLecturerById(
	id: string,
	...sources: NormalizedLecturer[][]
): NormalizedLecturer | undefined {
	for (const lecturers of sources) {
		const match = lecturers.find((lecturer) => lecturer.id === id)
		if (match != null) return match
	}
	return undefined
}

function parseTimetableLecturerLabel(label: string): {
	lastName: string
	firstInitial?: string
} {
	const trimmed = label.trim()
	const match = trimmed.match(/^(.+?),\s*([A-Za-zÄÖÜäöüß])\.$/)
	if (match != null) {
		return {
			lastName: match[1].trim(),
			firstInitial: match[2]
		}
	}
	return { lastName: trimmed }
}

function findLecturerByTimetableLabel(
	label: string,
	...sources: NormalizedLecturer[][]
): NormalizedLecturer | undefined {
	const { lastName, firstInitial } = parseTimetableLecturerLabel(label)

	for (const lecturers of sources) {
		const sameLastName = lecturers.filter(
			(lecturer) =>
				lecturer.name.localeCompare(lastName, 'de', { sensitivity: 'base' }) ===
				0
		)

		if (sameLastName.length === 0) continue

		if (firstInitial != null) {
			const withMatchingInitial = sameLastName.filter((lecturer) => {
				const vorname = lecturer.vorname?.trim()
				return (
					vorname != null &&
					vorname.length > 0 &&
					vorname.charAt(0).toLocaleUpperCase('de') ===
						firstInitial.toLocaleUpperCase('de')
				)
			})
			// Require the initial to match — never fall back to a unique last
			// name alone (e.g. "Müller, K." must not link to Müller, Hans).
			if (withMatchingInitial.length === 1) return withMatchingInitial[0]
			continue
		}

		if (sameLastName.length === 1) return sameLastName[0]
	}

	return undefined
}

function findLecturerForTimetableEntry(
	entry: { name: string; id?: string },
	...sources: NormalizedLecturer[][]
): NormalizedLecturer | undefined {
	if (entry.id != null) {
		const byId = findLecturerById(entry.id, ...sources)
		if (byId != null) return byId
	}
	return findLecturerByTimetableLabel(entry.name, ...sources)
}

function pairLecturerNamesAndIds(
	lecturerNames: string | null | undefined,
	lecturerIds: string[]
): { name: string; id?: string }[] {
	if (lecturerNames == null) return []
	const trimmedName = lecturerNames.trim()
	if (trimmedName === '') return []

	// THI formats names as "Lastname, F." — only split on commas that follow a
	// period so "Meier, M., Müller, K." stays two labels, not four.
	const names = trimmedName
		.split(/(?<=\.),\s*/)
		.map((name) => name.trim())
		.filter(Boolean)

	if (names.length === 1) {
		return [{ name: names[0], id: lecturerIds[0] }]
	}

	return names.map((name, index) => ({
		name,
		id: lecturerIds[index]
	}))
}

export function resolveLecturerLinks(
	lecturerNames: string | null | undefined,
	lecturerIds: string[],
	...sources: NormalizedLecturer[][]
): LecturerLink[] {
	return pairLecturerNamesAndIds(lecturerNames, lecturerIds).map((entry) => ({
		name: entry.name,
		lecturer: findLecturerForTimetableEntry(entry, ...sources)
	}))
}

/**
 * Normalizes lecturer data.
 * This removes invalid entries and converts phone numbers to a standardized format.
 * @param {object[]} entries
 * @returns {object[]}
 */
export function normalizeLecturers(entries: Lecturers[]): NormalizedLecturer[] {
	return entries
		.filter((x) => !(x.vorname == null)) // remove dummy entries
		.map((x) => ({
			...x,
			// try to reformat phone numbers to DIN 5008 International
			tel_dienst: x.tel_dienst
				.trim()
				.replace(/\(0\)/g, '') // remove (0) in +49 (0) 8441
				.replace(/(\d|\/|^)(\s|-|\/|\(|\))+(?=\d|\/)/g, '$1') // remove spaces, -, / and braces in numbers
				.replace(/^-?(\d{3,5})$/, '+49 841 9348$1') // add prefix for suffix-only numbers
				.replace(/^9348/, '+49 841 9348') // add missing +49 841 prefix to THI numbers
				.replace(/^49/, '+49') // fix international format
				.replace(/^((\+?\s*49)|0)\s*841\s*/, '+49 841 '),
			room_short: ((x.raum ?? '').match(/[A-Z]\s*\d+/g) ?? [''])[0].replace(
				/\s+/g,
				''
			)
		}))
		.sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Strips punctuation around a word but keeps the "+" of a phone number. A loop,
 * because a regex for the end backtracks on long runs of punctuation.
 */
function trimPunctuation(piece: string): string {
	const characters = Array.from(piece)
	let start = 0
	while (
		start < characters.length &&
		characters[start] !== '+' &&
		!WORD_CHARACTER.test(characters[start])
	) {
		start++
	}
	let end = characters.length
	while (end > start && !WORD_CHARACTER.test(characters[end - 1])) {
		end--
	}
	return characters.slice(start, end).join('')
}

function isDegree(word: string): boolean {
	const letters = word.toLocaleLowerCase('de').replaceAll('.', '')
	return (
		DEGREES.has(letters) &&
		// a period inside, as "Ma" and "Meng" are also names
		(DEGREES_WITHOUT_PERIOD.has(letters) || word.slice(0, -1).includes('.'))
	)
}

function isAcademicTitle(piece: string, word: string): boolean {
	if (/^\(.+\)$/.test(piece)) return true // "(FH)"

	const parts = word.toLocaleLowerCase('de').split('-')
	if (!parts.every((part) => TITLE_ABBREVIATIONS.has(part))) return false

	return (
		piece.endsWith('.') ||
		piece.startsWith('-') || // "-Ing" of "Dipl.-Ing"
		parts.length > 1 ||
		STANDALONE_TITLES.has(parts[0])
	)
}

/**
 * Splits a search query into the words to look for. Academic titles are dropped
 * because they are not part of any searched field, and so is punctuation.
 */
export function getLecturerSearchTerms(query: string): string[] {
	const terms: string[] = []
	for (const token of query
		.replace(HONORARY_DOCTORATE, '$1 ')
		.split(/[\s,]+/)) {
		if (isDegree(token)) continue
		for (const piece of token.match(QUERY_WORD) ?? []) {
			const word = trimPunctuation(piece)
			if (word !== '' && !isAcademicTitle(piece, word)) {
				terms.push(word)
			}
		}
	}
	return terms
}

/**
 * Creates a fuzzy search over the lecturers. Every word of a query has to match,
 * but each one may match a different field, so "Vorname Nachname" works.
 * The search returns matches ordered by relevance, or `null` if the query
 * contains nothing to search for.
 */
export function createLecturerSearch(
	lecturers: NormalizedLecturer[]
): (query: string) => NormalizedLecturer[] | null {
	const fuse = new Fuse(lecturers, {
		keys: LECTURER_SEARCH_KEYS,
		threshold: 0.3,
		ignoreDiacritics: true
	})

	return (query) => {
		const terms = getLecturerSearchTerms(query)
		if (terms.length === 0) return null

		return fuse
			.search({
				$and: terms.map((term) => ({
					$or: LECTURER_SEARCH_KEYS.map((key) => ({ [key]: term }))
				}))
			})
			.map((result) => result.item)
	}
}

/** Organisations occurring in the list, the one with the most entries first. */
export function getLecturerOrganisations(
	lecturers: NormalizedLecturer[]
): Organisation[] {
	const counts = new Map<Organisation, number>()
	for (const { organisation } of lecturers) {
		if (!organisation) continue
		counts.set(organisation, (counts.get(organisation) ?? 0) + 1)
	}

	return [...counts.keys()].sort(
		(a, b) =>
			(counts.get(b) ?? 0) - (counts.get(a) ?? 0) || a.localeCompare(b, 'de')
	)
}

/** The organisation belonging to a faculty name from `course-short-names.json`. */
export function findFacultyOrganisation(
	organisations: Organisation[],
	faculty: string
): Organisation | null {
	return (
		organisations.find((organisation) => organisation.includes(faculty)) ?? null
	)
}
