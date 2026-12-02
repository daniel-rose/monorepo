const sortedUnique = (values: Iterable<string>): string[] =>
  [...new Set(values)].sort()

export default sortedUnique
