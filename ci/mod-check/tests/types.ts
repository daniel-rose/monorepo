export type TempDir = {
  path: string
  // writes content (JSON unless a string) to a path relative to the folder
  write: (file: string, content: unknown) => void
  remove: () => void
}
