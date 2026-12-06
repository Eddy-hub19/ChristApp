export type QuizLang = "ru" | "ua" | "en";

/** Вопрос викторины: варианты в одном порядке для всех языков, `answer` - индекс верного. */
export type QuizQuestion = {
  q: Record<QuizLang, string>;
  options: Record<QuizLang, [string, string, string, string]>;
  answer: number;
};

export const QUIZ_QUESTIONS: readonly QuizQuestion[] = [
  {
    q: { ru: "Кто построил ковчег?", ua: "Хто збудував ковчег?", en: "Who built the ark?" },
    options: {
      ru: ["Моисей", "Ной", "Авраам", "Давид"],
      ua: ["Мойсей", "Ной", "Авраам", "Давид"],
      en: ["Moses", "Noah", "Abraham", "David"],
    },
    answer: 1,
  },
  {
    q: { ru: "Кого проглотила большая рыба?", ua: "Кого проковтнула велика риба?", en: "Who was swallowed by a great fish?" },
    options: {
      ru: ["Иона", "Петр", "Даниил", "Иов"],
      ua: ["Йона", "Петро", "Даниїл", "Йов"],
      en: ["Jonah", "Peter", "Daniel", "Job"],
    },
    answer: 0,
  },
  {
    q: { ru: "Сколько апостолов избрал Иисус?", ua: "Скільки апостолів обрав Ісус?", en: "How many apostles did Jesus choose?" },
    options: { ru: ["7", "10", "12", "40"], ua: ["7", "10", "12", "40"], en: ["7", "10", "12", "40"] },
    answer: 2,
  },
  {
    q: { ru: "В каком городе родился Иисус?", ua: "У якому місті народився Ісус?", en: "In which town was Jesus born?" },
    options: {
      ru: ["Назарет", "Иерусалим", "Капернаум", "Вифлеем"],
      ua: ["Назарет", "Єрусалим", "Капернаум", "Віфлеєм"],
      en: ["Nazareth", "Jerusalem", "Capernaum", "Bethlehem"],
    },
    answer: 3,
  },
  {
    q: { ru: "Кто победил Голиафа?", ua: "Хто переміг Голіафа?", en: "Who defeated Goliath?" },
    options: {
      ru: ["Давид", "Саул", "Самсон", "Иисус Навин"],
      ua: ["Давид", "Саул", "Самсон", "Ісус Навин"],
      en: ["David", "Saul", "Samson", "Joshua"],
    },
    answer: 0,
  },
  {
    q: { ru: "Какая первая книга Библии?", ua: "Яка перша книга Біблії?", en: "What is the first book of the Bible?" },
    options: {
      ru: ["Исход", "Бытие", "Псалтирь", "Матфея"],
      ua: ["Вихід", "Буття", "Псалми", "Матвія"],
      en: ["Exodus", "Genesis", "Psalms", "Matthew"],
    },
    answer: 1,
  },
  {
    q: { ru: "Кто вывел Израиль из Египта?", ua: "Хто вивів Ізраїль з Єгипту?", en: "Who led Israel out of Egypt?" },
    options: {
      ru: ["Моисей", "Илия", "Иосиф", "Соломон"],
      ua: ["Мойсей", "Ілля", "Йосип", "Соломон"],
      en: ["Moses", "Elijah", "Joseph", "Solomon"],
    },
    answer: 0,
  },
  {
    q: { ru: "Кто предал Иисуса?", ua: "Хто зрадив Ісуса?", en: "Who betrayed Jesus?" },
    options: {
      ru: ["Фома", "Иуда Искариот", "Иоанн", "Варавва"],
      ua: ["Хома", "Юда Іскаріот", "Іван", "Варавва"],
      en: ["Thomas", "Judas Iscariot", "John", "Barabbas"],
    },
    answer: 1,
  },
  {
    q: { ru: "В какой реке крестился Иисус?", ua: "У якій річці хрестився Ісус?", en: "In which river was Jesus baptized?" },
    options: {
      ru: ["Евфрат", "Нил", "Иордан", "Тигр"],
      ua: ["Євфрат", "Ніл", "Йордан", "Тигр"],
      en: ["Euphrates", "Nile", "Jordan", "Tigris"],
    },
    answer: 2,
  },
  {
    q: { ru: "Кого бросили в ров ко львам?", ua: "Кого кинули до рову з левами?", en: "Who was thrown into the lions' den?" },
    options: {
      ru: ["Даниил", "Иеремия", "Исаия", "Иосиф"],
      ua: ["Даниїл", "Єремія", "Ісая", "Йосип"],
      en: ["Daniel", "Jeremiah", "Isaiah", "Joseph"],
    },
    answer: 0,
  },
  {
    q: { ru: "Сколько дней Бог творил мир до отдыха?", ua: "Скільки днів Бог творив світ до спочинку?", en: "How many days did God create the world before resting?" },
    options: { ru: ["3", "5", "6", "10"], ua: ["3", "5", "6", "10"], en: ["3", "5", "6", "10"] },
    answer: 2,
  },
  {
    q: { ru: "Кто был первым человеком?", ua: "Хто був першою людиною?", en: "Who was the first man?" },
    options: {
      ru: ["Адам", "Ной", "Авель", "Енох"],
      ua: ["Адам", "Ной", "Авель", "Енох"],
      en: ["Adam", "Noah", "Abel", "Enoch"],
    },
    answer: 0,
  },
  {
    q: { ru: "Что Иисус сотворил из воды в Кане?", ua: "Що Ісус створив з води в Кані?", en: "What did Jesus turn water into at Cana?" },
    options: {
      ru: ["Молоко", "Мёд", "Масло", "Вино"],
      ua: ["Молоко", "Мед", "Олива", "Вино"],
      en: ["Milk", "Honey", "Oil", "Wine"],
    },
    answer: 3,
  },
  {
    q: { ru: "Кого братья продали в Египет?", ua: "Кого брати продали до Єгипту?", en: "Who was sold into Egypt by his brothers?" },
    options: {
      ru: ["Вениамин", "Иосиф", "Исаак", "Иаков"],
      ua: ["Веніамин", "Йосип", "Ісаак", "Яків"],
      en: ["Benjamin", "Joseph", "Isaac", "Jacob"],
    },
    answer: 1,
  },
  {
    q: { ru: "В чём была сила Самсона?", ua: "У чому була сила Самсона?", en: "Where did Samson's strength lie?" },
    options: {
      ru: ["В волосах", "В мече", "В посохе", "В щите"],
      ua: ["У волоссі", "У мечі", "У посоху", "У щиті"],
      en: ["In his hair", "In his sword", "In his staff", "In his shield"],
    },
    answer: 0,
  },
  {
    q: { ru: "Какая последняя книга Библии?", ua: "Яка остання книга Біблії?", en: "What is the last book of the Bible?" },
    options: {
      ru: ["Деяния", "Откровение", "Иуды", "Малахия"],
      ua: ["Дії", "Об'явлення", "Юди", "Малахія"],
      en: ["Acts", "Revelation", "Jude", "Malachi"],
    },
    answer: 1,
  },
];

export const QUIZ_ROUND_SIZE = 10;

export type QuizRound = { q: string; options: string[]; answer: number };

function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Партия: случайные вопросы без повторов, варианты ответов перемешаны. */
export function buildQuizRound(lang: QuizLang, rand: () => number = Math.random): QuizRound[] {
  return shuffle(QUIZ_QUESTIONS, rand)
    .slice(0, QUIZ_ROUND_SIZE)
    .map((item) => {
      const order = shuffle([0, 1, 2, 3], rand);
      return {
        q: item.q[lang],
        options: order.map((i) => item.options[lang][i]),
        answer: order.indexOf(item.answer),
      };
    });
}
