import type { components } from '@neuland-ingolstadt/backend-core-api'
import Fuse, { type FuseOptionKeyObject } from 'fuse.js'
import type { LanguageKey } from '@/localization/i18n'

export type CampusEnum = components['schemas']['CampusEnum']
export type Sports = components['schemas']['Sports']
export type SportsCategoryEnum = components['schemas']['SportsCategoryEnum']
export type WeekdayEnum = components['schemas']['WeekdayEnum']

/** `ß` does not decompose under NFD; map it so `fussball` matches "Fußball". */
export function normalizeSportsSearchText(value: string): string {
	return value.replaceAll(/ß/giu, 'ss')
}

const SPORTS_SEARCH_KEY_NAMES = [
	'contents.de.title',
	'contents.en.title',
	'location'
] as const

const SPORTS_SEARCH_KEYS: FuseOptionKeyObject<Sports>[] = [
	{
		name: 'contents.de.title',
		getFn: (sport) => normalizeSportsSearchText(sport.contents.de?.title ?? '')
	},
	{
		name: 'contents.en.title',
		getFn: (sport) => normalizeSportsSearchText(sport.contents.en?.title ?? '')
	},
	{
		name: 'location',
		getFn: (sport) => normalizeSportsSearchText(sport.location)
	}
]

const WEEKDAY_ORDER: WeekdayEnum[] = [
	'MONDAY',
	'TUESDAY',
	'WEDNESDAY',
	'THURSDAY',
	'FRIDAY',
	'SATURDAY',
	'SUNDAY'
]

/** UI campus labels used by filters / user preference storage. */
export const SPORTS_CAMPUS_LABELS = ['Ingolstadt', 'Neuburg'] as const
export type SportsCampusLabel = (typeof SPORTS_CAMPUS_LABELS)[number]

export const CAMPUS_LABEL_TO_ENUM: Record<SportsCampusLabel, CampusEnum> = {
	Ingolstadt: 'INGOLSTADT',
	Neuburg: 'NEUBURG'
}

export const CAMPUS_ENUM_TO_LABEL: Record<CampusEnum, SportsCampusLabel> = {
	INGOLSTADT: 'Ingolstadt',
	NEUBURG: 'Neuburg'
}

export function weekdaySortIndex(weekday: WeekdayEnum): number {
	return WEEKDAY_ORDER.indexOf(weekday)
}

export function sportsLocalizedTitle(
	sport: Sports,
	language: LanguageKey
): string {
	return sport.contents[language]?.title ?? sport.contents.en.title
}

export function sportsLocalizedDescription(
	sport: Sports,
	language: LanguageKey
): string {
	return (
		sport.contents[language]?.description ?? sport.contents.en.description ?? ''
	)
}

export function hasSportsDescription(sport: Sports): boolean {
	return (
		(sport.contents.de.description ?? '') !== '' ||
		(sport.contents.en.description ?? '') !== ''
	)
}

/**
 * Fuzzy search over sports titles (de + en) and location.
 * Every word must match; each word may hit a different field.
 * Returns matches ordered by relevance, or `null` when there is nothing to search.
 */
export function createSportsSearch(
	sports: Sports[]
): (query: string) => Sports[] | null {
	const fuse = new Fuse(sports, {
		keys: SPORTS_SEARCH_KEYS,
		threshold: 0.3,
		ignoreDiacritics: true,
		ignoreLocation: true
	})

	return (query) => {
		const terms = normalizeSportsSearchText(query)
			.trim()
			.split(/\s+/)
			.filter((term) => term !== '')
		if (terms.length === 0) {
			return null
		}

		return fuse
			.search({
				$and: terms.map((term) => ({
					$or: SPORTS_SEARCH_KEY_NAMES.map((key) => ({ [key]: term }))
				}))
			})
			.map((result) => result.item)
	}
}
