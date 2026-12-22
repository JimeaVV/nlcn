import { defineText } from '../../app/text'

/** The words of the exercise data; anything else is shown as it stands. */
export const names = defineText<Record<string, string>>({
  vi: {
    push: 'Push', pull: 'Pull', legs: 'Legs', core: 'Core',
    beginner: 'Mới bắt đầu', intermediate: 'Trung bình', pro: 'Nâng cao',
    abdominals: 'Cơ bụng', abductors: 'Cơ dạng hông', adductors: 'Cơ khép đùi', biceps: 'Tay trước', calves: 'Bắp chân',
    chest: 'Ngực', forearms: 'Cẳng tay', glutes: 'Mông', hamstrings: 'Đùi sau', lats: 'Cơ xô', 'lower back': 'Lưng dưới',
    'middle back': 'Lưng giữa', quadriceps: 'Đùi trước', shoulders: 'Vai', traps: 'Cơ cầu vai', triceps: 'Tay sau',
    barbell: 'Tạ đòn', 'body only': 'Không dụng cụ', cable: 'Máy cáp', dumbbell: 'Tạ đơn', 'e-z curl bar': 'Thanh EZ',
    kettlebells: 'Tạ ấm', machine: 'Máy tập', other: 'Dụng cụ khác',
    easy: 'Dễ', moderate: 'Vừa sức', hard: 'Khó', failure: 'Kiệt sức',
  },
  en: {
    push: 'Push', pull: 'Pull', legs: 'Legs', core: 'Core',
    beginner: 'Beginner', intermediate: 'Intermediate', pro: 'Pro',
    'body only': 'Body only', 'e-z curl bar': 'E-Z curl bar', 'lower back': 'Lower back', 'middle back': 'Middle back',
  },
}) // prettier-ignore

export const nameIn = (list: Record<string, string>, word: string) => list[word.trim().toLowerCase()] ?? word
