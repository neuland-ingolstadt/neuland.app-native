import Fuse from 'fuse.js'

export interface SearchKey<T> {
	name: string
	get: (item: T) => string | null | undefined
}

export interface FuzzySearchOptions {
	/** Fuse score threshold. Defaults to `0.3`. */
	threshold?: number
	/**
	 * Custom tokenizer (e.g. lecturers strip academic titles).
	 * Receives the query after `ß → ss` normalization.
	 */
	getTerms?: (query: string) => string[]
}

/** `ß` does not decompose under NFD; map it so `fussball` matches "Fußball". */
export function normalizeSearchText(value: string): string {
	return value.replaceAll(/ß/giu, 'ss')
}

function defaultGetTerms(query: string): string[] {
	return query
		.trim()
		.split(/\s+/)
		.filter((term) => term !== '')
}

/**
 * Shared fuzzy search: diacritics-insensitive, location-agnostic, `ß → ss`,
 * and every term must match (each term may hit a different key).
 * Returns matches ordered by relevance, or `null` when there is nothing to search.
 */
export function createFuzzySearch<T>(
	items: T[],
	keys: SearchKey<T>[],
	options?: FuzzySearchOptions
): (query: string) => T[] | null {
	const fuse = new Fuse(items, {
		keys: keys.map((key) => ({
			name: key.name,
			getFn: (item: T) => normalizeSearchText(key.get(item) ?? '')
		})),
		threshold: options?.threshold ?? 0.3,
		ignoreDiacritics: true,
		ignoreLocation: true
	})

	const getTerms = options?.getTerms ?? defaultGetTerms

	return (query) => {
		const terms = getTerms(normalizeSearchText(query))
			.map((term) => normalizeSearchText(term).trim())
			.filter((term) => term !== '')
		if (terms.length === 0) {
			return null
		}

		return fuse
			.search({
				$and: terms.map((term) => ({
					$or: keys.map((key) => ({ [key.name]: term }))
				}))
			})
			.map((result) => result.item)
	}
}
