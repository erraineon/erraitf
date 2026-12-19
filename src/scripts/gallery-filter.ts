export type FilterQueryEntry = {
  searchText: string;
  filterFields: Record<string, string[]>;
};

// Return 2 for exact matches, 1 for prefix matches, or 0 for no match
export function matchFilterQuery(
  entry: FilterQueryEntry,
  query: string,
): 0 | 1 | 2 {
  const queryTerms = query.toLowerCase().trim().split(/\s+/u).filter(Boolean);
  const searchTokens =
    entry.searchText.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [];
  const caseInsensitiveFilterFields = Object.entries(entry.filterFields).map(
    ([name, values]) => ({
      name: name.toLowerCase(),
      values: values.map((value) => value.toLowerCase()),
    }),
  );
  let allTermsExact = true;

  for (const queryTerm of queryTerms) {
    const separatorIndex = queryTerm.indexOf(":");
    const field =
      separatorIndex === -1
        ? undefined
        : caseInsensitiveFilterFields.find(
            (x) => x.name === queryTerm.slice(0, separatorIndex),
          );
    if (field) {
      const searchValue = queryTerm.slice(separatorIndex + 1);
      // A search like type: without a value will return 0
      if (!searchValue || !field.values.includes(searchValue)) return 0;
    } else {
      const candidates = [
        ...searchTokens,
        ...caseInsensitiveFilterFields.flatMap((field) => field.values),
      ];
      if (candidates.includes(queryTerm)) continue;
      if (!candidates.some((candidate) => candidate.startsWith(queryTerm)))
        return 0;
      allTermsExact = false;
    }
  }
  return allTermsExact ? 2 : 1;
}
