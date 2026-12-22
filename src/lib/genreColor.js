const COLORS = {
  Action: '#e63946', Adventure: '#f4a261', Animation: '#2ec4b6', Biography: '#c08457',
  Comedy: '#f7b731', Crime: '#8b5cf6', Documentary: '#64748b', Drama: '#3b82f6',
  Family: '#4cc9f0', Fantasy: '#ec4899', 'Film-Noir': '#475569', History: '#b45309',
  Horror: '#dc2626', Music: '#10b981', Musical: '#a855f7', Mystery: '#6366f1',
  Romance: '#f43f5e', 'Sci-Fi': '#06b6d4', Sport: '#84cc16', Thriller: '#7c3aed',
  War: '#6b7280', Western: '#d97706',
}

export const genreColor = (genre) => COLORS[genre] ?? '#e63946'
