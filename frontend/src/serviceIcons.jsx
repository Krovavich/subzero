// Иконки популярных сервисов (SVG)
export const serviceIcons = {
  // Стриминг видео
  'netflix': {
    name: 'Netflix',
    icon: (
      <svg viewBox="0 0 24 24" className="w-8 h-8" fill="#E50914">
        <path d="M5.398 0v.006c3.097 8.556 5.371 14.818 8.292 22.815 2.344.058 4.85.146 8.31.24V24c-3.688-.102-7.244-.242-10.83-.32L5.398 0zm8.402 0v14.97l2.8 7.66h2.8V0h-5.6z"/>
      </svg>
    )
  },
  'youtube': {
    name: 'YouTube',
    icon: (
      <svg viewBox="0 0 24 24" className="w-8 h-8" fill="#FF0000">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
      </svg>
    )
  },
  'kinopoisk': {
    name: 'КиноПоиск',
    icon: (
      <svg viewBox="0 0 24 24" className="w-8 h-8" fill="#FF6600">
        <circle cx="12" cy="12" r="10" fill="#FF6600"/>
        <text x="12" y="16" textAnchor="middle" fill="white" fontSize="8" fontWeight="bold">KP</text>
      </svg>
    )
  },
  'ivi': {
    name: 'IVI',
    icon: (
      <svg viewBox="0 0 24 24" className="w-8 h-8" fill="#00AEEF">
        <rect width="24" height="24" rx="4" fill="#00AEEF"/>
        <text x="12" y="16" textAnchor="middle" fill="white" fontSize="7" fontWeight="bold">ivi</text>
      </svg>
    )
  },
  'okko': {
    name: 'Okko',
    icon: (
      <svg viewBox="0 0 24 24" className="w-8 h-8" fill="#6B21A8">
        <rect width="24" height="24" rx="4" fill="#6B21A8"/>
        <text x="12" y="16" textAnchor="middle" fill="white" fontSize="6" fontWeight="bold">OKKO</text>
      </svg>
    )
  },
  
  // Музыка
  'spotify': {
    name: 'Spotify',
    icon: (
      <svg viewBox="0 0 24 24" className="w-8 h-8" fill="#1DB954">
        <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>
      </svg>
    )
  },
  'yandex_music': {
    name: 'Яндекс Музыка',
    icon: (
      <svg viewBox="0 0 24 24" className="w-8 h-8" fill="#FFCC00">
        <circle cx="12" cy="12" r="10" fill="#FFCC00"/>
        <text x="12" y="16" textAnchor="middle" fill="black" fontSize="8" fontWeight="bold">ЯМ</text>
      </svg>
    )
  },
  'apple_music': {
    name: 'Apple Music',
    icon: (
      <svg viewBox="0 0 24 24" className="w-8 h-8" fill="#FA243C">
        <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.178 16.456c-.378.568-.996.732-1.564.354-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02z"/>
      </svg>
    )
  },
  
  // Софт и облака
  'adobe': {
    name: 'Adobe',
    icon: (
      <svg viewBox="0 0 24 24" className="w-8 h-8" fill="#FF0000">
        <path d="M0 0h24v24H0z" fill="none"/>
        <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="#FF0000" strokeWidth="2" fill="none"/>
      </svg>
    )
  },
  'microsoft': {
    name: 'Microsoft 365',
    icon: (
      <svg viewBox="0 0 24 24" className="w-8 h-8">
        <rect x="2" y="2" width="9" height="9" fill="#F25022"/>
        <rect x="13" y="2" width="9" height="9" fill="#7FBA00"/>
        <rect x="2" y="13" width="9" height="9" fill="#00A4EF"/>
        <rect x="13" y="13" width="9" height="9" fill="#FFB900"/>
      </svg>
    )
  },
  'dropbox': {
    name: 'Dropbox',
    icon: (
      <svg viewBox="0 0 24 24" className="w-8 h-8" fill="#0061FE">
        <path d="M6 5.5L12 9.29l6-3.79L12 1.71 6 5.5zM18 13.29l-6 3.79-6-3.79L0 17l12 7.29L24 17l-6-3.71z"/>
      </svg>
    )
  },
  'google_drive': {
    name: 'Google Drive',
    icon: (
      <svg viewBox="0 0 24 24" className="w-8 h-8">
        <path d="M7.71 3.5L1.15 15l6.56 11.5 6.56-11.5L7.71 3.5z" fill="#FFC107"/>
        <path d="M16.29 3.5L9.73 15l6.56 11.5L22.85 15 16.29 3.5z" fill="#4CAF50"/>
        <path d="M12 20.5l-6.56-11.5L12 3.5l6.56 5.5L12 20.5z" fill="#2196F3"/>
      </svg>
    )
  },
  
  // Еда и доставка
  'yandex_edu': {
    name: 'Яндекс Еда',
    icon: (
      <svg viewBox="0 0 24 24" className="w-8 h-8" fill="#FFCC00">
        <circle cx="12" cy="12" r="10" fill="#FFCC00"/>
        <text x="12" y="16" textAnchor="middle" fill="black" fontSize="7" fontWeight="bold">ЕДА</text>
      </svg>
    )
  },
  'delivery_club': {
    name: 'Delivery Club',
    icon: (
      <svg viewBox="0 0 24 24" className="w-8 h-8" fill="#00A651">
        <rect width="24" height="24" rx="4" fill="#00A651"/>
        <text x="12" y="16" textAnchor="middle" fill="white" fontSize="5" fontWeight="bold">DC</text>
      </svg>
    )
  },
  
  // Другое
  'other': {
    name: 'Другое',
    icon: (
      <svg viewBox="0 0 24 24" className="w-8 h-8" fill="#64748b">
        <rect width="24" height="24" rx="4" fill="#64748b"/>
        <text x="12" y="16" textAnchor="middle" fill="white" fontSize="10" fontWeight="bold">?</text>
      </svg>
    )
  }
};

// Функция для получения иконки по ключу
export function getServiceIcon(key) {
  if (!key) return serviceIcons['other'];
  
  const lowerKey = key.toLowerCase();
  
  // Прямое совпадение
  if (serviceIcons[lowerKey]) return serviceIcons[lowerKey];
  
  // Поиск по частичному совпадению названия
  for (const [iconKey, iconData] of Object.entries(serviceIcons)) {
    if (lowerKey.includes(iconKey) || iconKey.includes(lowerKey)) {
      return iconData;
    }
  }
  
  // Специальные случаи для русских названий
  if (lowerKey.includes('кинопоиск') || lowerKey.includes('кино')) return serviceIcons['kinopoisk'];
  if (lowerKey.includes('нетфликс') || lowerKey.includes('netflix')) return serviceIcons['netflix'];
  if (lowerKey.includes('spotify') || lowerKey.includes('спотифай')) return serviceIcons['spotify'];
  if (lowerKey.includes('youtube') || lowerKey.includes('ютуб')) return serviceIcons['youtube'];
  if (lowerKey.includes('яндекс') && lowerKey.includes('музык')) return serviceIcons['yandex_music'];
  if (lowerKey.includes('яндекс') && lowerKey.includes('ед')) return serviceIcons['yandex_edu'];
  if (lowerKey.includes('ivi') || lowerKey.includes('иви')) return serviceIcons['ivi'];
  if (lowerKey.includes('okko') || lowerKey.includes('окко')) return serviceIcons['okko'];
  if (lowerKey.includes('apple') || lowerKey.includes('эпл')) return serviceIcons['apple_music'];
  if (lowerKey.includes('adobe') || lowerKey.includes('адоб')) return serviceIcons['adobe'];
  if (lowerKey.includes('microsoft') || lowerKey.includes('майкрософт')) return serviceIcons['microsoft'];
  if (lowerKey.includes('dropbox') || lowerKey.includes('дропбокс')) return serviceIcons['dropbox'];
  if (lowerKey.includes('google') || lowerKey.includes('гугл')) return serviceIcons['google_drive'];
  if (lowerKey.includes('delivery') || lowerKey.includes('деливери')) return serviceIcons['delivery_club'];
  
  return serviceIcons['other'];
}
  return serviceIcons[key] || serviceIcons['other'];
}