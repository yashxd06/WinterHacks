export function manualLabel(category: string | null | undefined, title: string) {
  const label = category === 'reading' ? 'Reading'
    : category === 'entertainment' ? 'Movie'
    : category === 'other' ? 'Other'
    : category ? category.charAt(0).toUpperCase() + category.slice(1).replaceAll('_', ' ') : 'Activity'
  return `${label}: ${title}`
}
