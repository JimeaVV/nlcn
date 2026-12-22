// The app's own set: 1.75 stroke, square ends, shapes taken from slices,
// bowls and weight plates.

const icon = (d: string, size = 22) =>
  function Icon() {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="miter" aria-hidden="true">
        <path d={d} />
      </svg>
    )
  }

export const TodayIcon = icon('M5 3v18M19 3v18M5 9h14M5 14h14M5 18h14')
export const FoodIcon = icon('M3 10h18c0 5-3 8-6 9H9c-3-1-6-4-6-9ZM9 21h6M9 6c0-2 2-1 2-3M14 7c0-2 2-1 2-3')
export const WorkoutIcon = icon('M1 12h4M19 12h4M5 5v14M8 7v10M16 7v10M19 5v14M8 12h8')
export const ProfileIcon = icon('M12 3l4 2v4l-4 3-4-3V5zM4 21v-3l4-3h8l4 3v3')
export const SettingsIcon = icon('M3 7h9M17 7h4M12 4v6M3 17h4M12 17h9M12 14v6')
export const ScanIcon = icon('M2 12h20M5 9c1-4 4-6 7-6s6 2 7 6M5 15c1 4 4 6 7 6s6-2 7-6', 26)
export const PlusIcon = icon('M12 4v16M4 12h16')
export const MinusIcon = icon('M4 12h16')
export const CloseIcon = icon('M5 5l14 14M19 5L5 19')
export const CheckIcon = icon('M4 12l6 6L20 6')
export const DeleteIcon = icon('M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15')
export const EditIcon = icon('M4 20l1-5L16 4l4 4L9 19zM13 7l4 4')
export const SearchIcon = icon('M4 10a6 6 0 1012 0 6 6 0 10-12 0M15 15l6 6')
export const BackIcon = icon('M14 5l-7 7 7 7')
export const NextIcon = icon('M10 5l7 7-7 7')
export const DownIcon = icon('M5 9l7 7 7-7')
export const InfoIcon = icon('M12 3a9 9 0 100 18 9 9 0 000-18M12 11v6M12 7v1.6')
export const StarIcon = icon('M12 3l2.6 6 6.4.6-4.900 4.200 1.500 6.400L12 16.800 6.400 20.200l1.500-6.400L3 9.600 9.400 9z')
export const StarFilledIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2.500l2.900 6.400 7 .7-5.300 4.600 1.600 6.900L12 17.500l-6.200 3.600 1.600-6.900-5.300-4.600 7-.7z" />
  </svg>
)
export const TimerIcon = icon('M12 6a7.500 7.500 0 100 15 7.500 7.500 0 000-15M12 10v4l3 2M9 3h6')
export const PhotoIcon = icon('M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M15 9h1.500')
export const TorchIcon = icon('M13 2L5 13h6l-1 9 9-12h-6z')
export const CopyIcon = icon('M8 8h12v13H8zM16 8V3H4v13h4')
