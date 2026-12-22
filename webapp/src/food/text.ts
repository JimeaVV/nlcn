/**
 * Turns food names into comparable words: case, accents, regional names
 * (ngô/bắp, rán/chiên) and spellings (ca cao/cacao/cocoa) stop mattering.
 */

/** One word of a name: as written, and without its accents. */
export interface Word {
  exact: string
  plain: string
  /** How much the word says about which food it is. */
  weight: number
}

export const stripAccents = (text: string) =>
  /[^\0-\x7f]/.test(text)
    ? text.normalize('NFD').replace(/\p{M}+/gu, '').replaceAll('đ', 'd').replaceAll('Đ', 'D')
    : text

/** Lower-case letters and digits, one space between words, accents kept. */
export const tidy = (text: string) =>
  (text.normalize('NFC').toLowerCase().replaceAll(/['’]/g, '').match(/[\p{L}\p{N}]+/gu) ?? []).join(' ')

/** "left = right": any phrase on the left reads as the one on the right. */
const sameWords = `
ca cao, cocoa, cacao = cacao
sô cô la, socola, sô la, chocolate, choco, chocolat = sôcôla
cà phê, cafe, café, cf, caphe, coffee = càphê
yaourt, yogurt, yoghurt, da ua, ya ua, sữa chua = sữachua
lợn = heo
ngô = bắp
rán = chiên
nem rán = chả giò
cơm rang = cơm chiên
đậu phụ, đậu khuôn = đậu hũ
tào phớ, tàu phớ, tàu hủ = tàu hũ
mướp đắng = khổ qua
đậu phộng, lạc = đậuphộng
vừng = mè
dứa, khóm = thơm
hoa quả, trái cây = tráicây
súp lơ, bông cải = bôngcải
dưa chuột = dưa leo
ngao, nghêu = nghêu
mì tôm, mì ăn liền, mì gói, mỳ gói, mỳ tôm = mìgói
mỳ = mì
hủ tíu = hủ tiếu
đậu cô ve, đậu cove = đậu que
đỗ = đậu
đậu đũa = đậu que
roi = mận
quất = tắc
vằn thắn = hoành thánh
thịt băm, thịt bằm = thịt bằm
băm = bằm
cua ghẹ = ghẹ
kim chi, kimchee, kimchi = kimchi
sấu riêng = sầu riêng
khoai mì, sắn = khoaimì
củ sắn, củ đậu = củsắn
củ cải đỏ, củ dền = củdền
xì dầu, nước tương = nướctương
bánh mỳ = bánh mì
pa tê, patê = pate
phô mai, pho mát, phô mát, phomai = phômai
xúc xích = xúcxích
lạp xưởng, lạp xường = lạpxưởng
gỏi, nộm = gỏi
trân châu, boba, tapioca pearl, tapioca pearls = trânchâu
bubble tea, pearl milk tea = trânchâu milk tea
chanh dây, chanh leo = chanhdây
mãng cầu xiêm = mãng cầu
hồng xiêm = sapoche
óc chó = ócchó
việt quất = việtquất
nước ngọt = nướcngọt
soft drink, soft drinks, soda pop = nướcngọt
nước ép, juice = nướcép
smoothie, smoothies = sinhtố
sinh tố = sinhtố
milkshake, milkshakes, milk shake, shake = milkshake
chè xanh = trà xanh
hamburger = burger
hotdog = hot dog
doughnut, donut = donut
omelet, omelette = omelette
prawn, prawns, shrimp, shrimps = shrimp
scallion, scallions, spring onion, green onion = scallion
eggplant, aubergine = eggplant
ladyfinger, okra = okra
mince, minced, ground = minced
caramelised, caramelized = caramelized
savoury = savory
fertilised = fertilized
stir fried, stir fry, stirfried, sauteed, sautéed = stirfried
deep fried, pan fried, fried = fried
deep fry = fried
boiled, poached, simmered = boiled
roasted, roast, baked, grilled, barbecued, bbq, barbecue, broiled = grilled
french fries, fries = frenchfries
noodles = noodle
dumplings = dumpling
crisps = chips
candies, sweets = candy
cookies, biscuits = cookie
leaves = leaf
potatoes = potato
tomatoes = tomato
mangoes = mango
berries = berry
strawberries = strawberry
blueberries = blueberry
raspberries = raspberry
cherries = cherry
iced, ice, cold, chilled = iced
unsweetened, sugar free, sugarfree, sugar less, no sugar, without sugar, zero sugar, diet, zero = nosugar
không đường, ít đường = khôngđường
pickled, fermented = pickled
capsicum = pepper
coriander = cilantro
ketchup, catsup = ketchup
`

const phrases = new Map<string, string>()
/** The same for text typed without accents; unclear words are left alone. */
const plainPhrases = new Map<string, string>()
/**
 * Words that mean something else once the accents are gone: "lon" is a pig or
 * a can. They stay as typed, and the search also tries these readings.
 */
export const plainReadings = new Map([
  ['lon', 'heo'],
  ['ngo', 'bap'],
  ['lac', 'dauphong'],
  ['vung', 'me'],
  ['dua', 'thom'],
  ['ran', 'chien'],
  ['do', 'dau'],
  ['nom', 'goi'],
  ['roi', 'man'],
  ['khom', 'thom'],
  ['san', 'khoaimi'],
  ['my', 'mi'],
])
const unclearPlain = new Set([...plainReadings.keys(), 'goi', 'tra', 'bam'])
for (const line of sameWords.trim().split('\n')) {
  const [left, right] = line.split(' = ')
  for (const phrase of left!.split(', ')) {
    phrases.set(phrase, right!)
    const plain = stripAccents(phrase)
    if (plain !== phrase && !unclearPlain.has(plain) && !plainPhrases.has(plain)) plainPhrases.set(plain, right!)
  }
}
const longest = 3
/** Most words start no phrase, which saves trying three lengths on each. */
const starts = new Set([...phrases.keys(), ...plainPhrases.keys()].map((phrase) => phrase.split(' ')[0]!))

function replacePhrases(words: string[], table: Map<string, string>): string[] {
  const out: string[] = []
  for (let i = 0; i < words.length; ) {
    let size = starts.has(words[i]!) ? Math.min(longest, words.length - i) : 0
    for (; size > 0; size--) {
      const found = table.get(words.slice(i, i + size).join(' '))
      if (found !== undefined) {
        out.push(...found.split(' '))
        break
      }
    }
    if (size === 0) out.push(words[i]!)
    i += Math.max(1, size)
  }
  return out
}

/** Words that name the dishware, the portion or nothing in particular. */
const faint = new Set(
  (
    'món ly cốc tô bát đĩa dĩa chén hộp lon chai phần cái chiếc quả trái miếng lát ổ cây viên gói với và có của kiểu ' +
    'loại một nhà làm nấu chín việt nam truyền thống tươi ngon củ con nóng ' +
    'a an the of with and in on or style vietnamese vietnam cooked homemade traditional fresh glass cup bowl plate ' +
    'bottle can bottled canned slice sliced piece pieces plain regular hot served serving whole mixed food dish drink'
  ).split(' '),
)

const singular = (word: string) =>
  /^[a-z]{4,}s$/.test(word) && !/(ss|us|is|ies)$/.test(word) ? word.slice(0, -1) : word

const wordCache = new Map<string, Word[]>()

export function wordsOf(text: string): Word[] {
  const cached = wordCache.get(text)
  if (cached) return cached
  const clean = tidy(text)
  const raw = clean === '' ? [] : clean.split(' ')
  let words = replacePhrases(raw, phrases)
  if (stripAccents(clean) === clean) words = replacePhrases(words, plainPhrases)
  const result = words.map((word) => {
    const exact = singular(word)
    return { exact, plain: stripAccents(exact), weight: faint.has(exact) ? 0.2 : 1 }
  })
  if (wordCache.size > 5000) wordCache.clear()
  wordCache.set(text, result)
  return result
}

/** Whether the text carries Vietnamese accents, so that they can be compared. */
export const hasAccents = (text: string) => stripAccents(text) !== text
