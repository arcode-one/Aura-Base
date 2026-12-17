const photos =
  import.meta.env.MODE === 'offline'
    ? {}
    : import.meta.glob<string>('../assets/*.webp', { eager: true, query: '?url', import: 'default' })

export function image(file: string) {
  return photos['../assets/' + file + '.webp'] ?? 'assets/' + file + '.webp'
}
