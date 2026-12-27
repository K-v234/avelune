/** expo-file-system needs file:// URIs, while expo-sqlite reports plain filesystem paths. */
export function toFileUri(path: string): string {
  if (path.startsWith('file://')) return path;
  return 'file://' + path.split('/').map(part => encodeURIComponent(part)).join('/');
}
