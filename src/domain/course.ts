export type Level = 'A1' | 'A2' | 'B1' | 'B2' | 'C1'
export const levels: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1']
export type Topic = 'everyday' | 'travel' | 'work' | 'stories'

export interface Word {
  id: string
  text: string
  definition: string
  pt: string
  example: string
  level: Level
}

const entries: [string, string, string, string, Level][] = [
  [
    'order',
    'To ask for food or a drink in a café or restaurant.',
    'pedir',
    'Can I ___ a coffee, please?',
    'A1',
  ],
  [
    'table',
    'A piece of furniture with a flat top, used for meals or work.',
    'mesa',
    'There is a free ___ by the window.',
    'A1',
  ],
  [
    'ticket',
    'A piece of paper or digital pass that lets you travel or enter a place.',
    'passagem, ingresso',
    'I bought a ___ for the train.',
    'A1',
  ],
  [
    'early',
    'Before the expected or usual time.',
    'cedo',
    'We arrived ___ and found a quiet seat.',
    'A1',
  ],
  ['nearby', 'A short distance away from where you are.', 'perto', 'Is there a café ___?', 'A1'],
  [
    'share',
    'To let another person use or have part of something.',
    'compartilhar',
    'Would you like to ___ a slice of cake?',
    'A1',
  ],
  [
    'usual',
    'What normally happens or what you normally choose.',
    'de costume',
    'I asked for my ___ coffee.',
    'A2',
  ],
  [
    'receipt',
    'A written record that shows what you paid for.',
    'recibo',
    'Would you like a ___ with that?',
    'A2',
  ],
  [
    'counter',
    'The long surface where customers order or pay.',
    'balcão',
    'Please pay at the ___ before you leave.',
    'A2',
  ],
  [
    'queue',
    'A line of people waiting for something.',
    'fila',
    'We joined the ___ outside the bakery.',
    'A2',
  ],
  [
    'platform',
    'The raised area next to train tracks where passengers wait.',
    'plataforma',
    'The train leaves from ___ two.',
    'A2',
  ],
  [
    'delay',
    'A period of waiting when something happens later than planned.',
    'atraso',
    'There was a short ___ because of the rain.',
    'A2',
  ],
  [
    'change',
    'The money returned to you when you pay more than the price.',
    'troco',
    'You can keep the ___.',
    'A2',
  ],
  [
    'commute',
    'To travel regularly between home and work.',
    'fazer o trajeto ao trabalho',
    'I ___ by train three days a week.',
    'B1',
  ],
  [
    'deadline',
    'The latest time or date by which something must be finished.',
    'prazo',
    'Our ___ is Friday afternoon.',
    'B1',
  ],
  [
    'clarify',
    'To make a point or instruction easier to understand.',
    'esclarecer',
    'Could you ___ what you mean by that?',
    'B1',
  ],
  [
    'approach',
    'A way of dealing with a problem or task.',
    'abordagem',
    'We tried a different ___ when the first plan failed.',
    'B1',
  ],
  [
    'reliable',
    'Able to be trusted to do what is expected.',
    'confiável',
    'We need a ___ way to save our notes.',
    'B1',
  ],
  [
    'awkward',
    'Making people feel uncomfortable or embarrassed.',
    'constrangedor',
    'There was an ___ silence after the question.',
    'B1',
  ],
  [
    'trade-off',
    'A balance where gaining one advantage means giving up another.',
    'contrapartida',
    'There is a ___ between speed and cost.',
    'B2',
  ],
  [
    'nuance',
    'A small but meaningful difference in meaning, tone, or feeling.',
    'nuance',
    'She noticed a ___ in the way he said yes.',
    'B2',
  ],
  [
    'feasible',
    'Possible and practical to do under the circumstances.',
    'viável',
    'Is this plan ___ within our budget?',
    'B2',
  ],
  [
    'hesitate',
    'To pause because you are unsure what to do or say.',
    'hesitar',
    'People often ___ before asking a difficult question.',
    'B2',
  ],
  [
    'mitigate',
    'To reduce how harmful or serious something is.',
    'mitigar',
    'The team added checks to ___ the risk of errors.',
    'C1',
  ],
  [
    'tentative',
    'Suggested or arranged provisionally and still open to change.',
    'provisório',
    'We agreed on a ___ date for the meeting.',
    'C1',
  ],
  [
    'reconcile',
    'To make two different ideas, accounts, or demands compatible.',
    'conciliar',
    'How can we ___ these two versions of the story?',
    'C1',
  ],
]

export const words: Word[] = entries.map(([text, definition, pt, example, level]) => ({
  id: text,
  text,
  definition,
  pt,
  example,
  level,
}))

export interface Lesson {
  id: string
  level: Level
  topic: Topic
  title: string
  titlePt: string
  summary: string
  summaryPt: string
  minutes: number
  passage: string[]
  question: string
  options: [string, string, string]
  answer: number
  explanation: string
  vocabulary: string[]
}

export const lessons: Lesson[] = [
  {
    id: 'corner-cafe',
    level: 'A2',
    topic: 'everyday',
    title: 'At the corner café',
    titlePt: 'No café da esquina',
    summary: 'Order a coffee, make small talk, and sound a little more at home.',
    summaryPt: 'Peça um café, puxe conversa e sinta-se um pouco mais à vontade.',
    minutes: 6,
    passage: [
      'On her first Monday in London, Nina stopped at a small café on the corner. A man at the counter smiled and asked, “The usual?” Nina looked behind her. He was talking to the woman in the queue.',
      'When it was Nina’s turn, she said, “Could I have a flat white, please?” The man asked if she wanted it to go. “I’ll have it here,” she said. She paid, took her receipt, and found a table by the window.',
      'The next Monday, he saw Nina in the queue and smiled. “A flat white?” he asked. It wasn’t her usual yet, but it was a good start.',
    ],
    question: 'What does Nina mean when she says “I’ll have it here”?',
    options: [
      'She wants to drink her coffee in the café.',
      'She wants to take her coffee outside.',
      'She is waiting to order another drink.',
    ],
    answer: 0,
    explanation:
      '“Have it here” means you will stay in the café. “To go” means you will take it with you.',
    vocabulary: ['usual', 'receipt', 'counter', 'queue'],
  },
  {
    id: 'train-ticket',
    level: 'A1',
    topic: 'travel',
    title: 'A ticket to Brighton',
    titlePt: 'Uma passagem para Brighton',
    summary: 'Buy a ticket and find out when your train leaves.',
    summaryPt: 'Compre uma passagem e descubra quando o trem parte.',
    minutes: 4,
    passage: [
      'Luis arrives at the station early. He goes to the ticket desk. “One ticket to Brighton, please,” he says. “A return?” the woman asks. “Yes, please. I’m coming back tonight.”',
      'The woman gives him two tickets. “The next train leaves at ten.” Luis has twenty minutes, so he buys a sandwich at a shop nearby.',
    ],
    question: 'Why does Luis buy a return ticket?',
    options: [
      'He wants to leave before ten.',
      'He plans to come back the same day.',
      'He needs to buy a sandwich.',
    ],
    answer: 1,
    explanation: 'A return ticket includes the trip back. Luis says he is coming back tonight.',
    vocabulary: ['ticket', 'early', 'nearby'],
  },
  {
    id: 'team-update',
    level: 'B1',
    topic: 'work',
    title: 'The Friday update',
    titlePt: 'A atualização de sexta',
    summary: 'Clarify a deadline without making a meeting awkward.',
    summaryPt: 'Esclareça um prazo sem deixar a reunião desconfortável.',
    minutes: 7,
    passage: [
      'In the Friday meeting, Maya said she would finish the draft “by next week”. Dan wrote down Monday. Priya wrote down Friday. Neither of them said anything until the meeting was nearly over.',
      '“Can I check one detail?” Priya asked. “When you say next week, do you mean we can read the draft on Monday or by the end of the week?” Maya smiled. “Good question. I meant Thursday afternoon. I’ll put that in the notes.”',
      'The team adopted Priya’s approach. Whenever a deadline sounded vague, they named the day and time before moving on.',
    ],
    question: 'What change does the team make after this meeting?',
    options: [
      'It moves its regular meeting to Thursday.',
      'It asks Maya to finish every draft sooner.',
      'It confirms a specific day and time for deadlines.',
    ],
    answer: 2,
    explanation:
      'They name the day and time whenever a deadline is vague. This gives everyone the same expectation.',
    vocabulary: ['deadline', 'clarify', 'approach', 'awkward'],
  },
  {
    id: 'night-train',
    level: 'B2',
    topic: 'stories',
    title: 'The last train home',
    titlePt: 'O último trem para casa',
    summary: 'Read between the lines when two plans fall through.',
    summaryPt: 'Leia nas entrelinhas quando dois planos dão errado.',
    minutes: 8,
    passage: [
      'By the time the delay appeared on the board, Sal and I had already spent an hour on the platform. A taxi was feasible if we split the fare. Staying meant another hour in the cold, with no guarantee the last train would run.',
      '“I don’t mind waiting,” Sal said. His eyes had barely left the taxi rank. It was a small nuance, but I knew him well enough to hear it.',
      '“Let’s go,” I said. He didn’t hesitate. We both pretended I was the one who had run out of patience.',
    ],
    question: 'Why does the narrator suggest leaving?',
    options: [
      'They notice that Sal would rather leave.',
      'They know the train has been cancelled.',
      'They want to wait somewhere closer to the platform.',
    ],
    answer: 0,
    explanation:
      'Sal says he is willing to wait, but keeps looking at the taxi rank. The narrator reads his behavior as an indirect preference.',
    vocabulary: ['delay', 'feasible', 'nuance', 'hesitate'],
  },
  {
    id: 'tentative-plan',
    level: 'C1',
    topic: 'work',
    title: 'A date in pencil',
    titlePt: 'Uma data provisória',
    summary: 'Read a project update that balances certainty with candor.',
    summaryPt: 'Leia uma atualização que equilibra certeza e franqueza.',
    minutes: 8,
    passage: [
      'The project lead called June a tentative date. The board recorded it as a commitment. When she read the minutes, she knew the discrepancy would be harder to reconcile once the announcement went public.',
      'She circulated a short revision. June remained feasible if the supplier delivered in May. Otherwise, she proposed a smaller launch to mitigate the delay. She asked the board to approve both paths at its next meeting.',
      'Her revision moved the conversation away from whether June was possible and toward which promise the team could responsibly make.',
    ],
    question: 'What does the project lead ask the board to do?',
    options: [
      'Announce a firm date without conditions.',
      'Approve a primary plan and a fallback.',
      'Require the supplier to guarantee delivery in May.',
    ],
    answer: 1,
    explanation:
      'She sets a condition for the June launch and proposes a smaller launch if the condition fails.',
    vocabulary: ['tentative', 'reconcile', 'mitigate', 'feasible'],
  },
]

export function recommendedLesson(level: Level, topics: Topic[], completed: Set<string>): Lesson {
  const available = lessons.filter((lesson) => !completed.has(lesson.id))
  const candidates = available.length ? available : lessons
  const rank = (lesson: Lesson) =>
    Math.abs(levels.indexOf(level) - levels.indexOf(lesson.level)) * 2 +
    Number(!topics.includes(lesson.topic))
  return [...candidates].sort((a, b) => rank(a) - rank(b))[0]
}

export const wordById = new Map(words.map((word) => [word.id, word]))

export const soundPairs = [
  {
    id: 'ship-sheep',
    options: ['ship', 'sheep'],
    note: 'Listen for the short vowel in “ship” and the longer, higher vowel in “sheep”.',
    notePt: 'Ouça a vogal curta de “ship” e a vogal mais longa e alta de “sheep”.',
  },
  {
    id: 'full-fool',
    options: ['full', 'fool'],
    note: 'In many English accents, “full” has a shorter and more relaxed vowel than “fool”.',
    notePt: 'Em muitos sotaques do inglês, “full” tem uma vogal mais curta e relaxada que “fool”.',
  },
  {
    id: 'live-leave',
    options: ['live', 'leave'],
    note: 'The verb “live” sounds like the vowel in “ship”. “Leave” sounds like the vowel in “sheep”.',
    notePt: 'O verbo “live” tem a vogal de “ship”. “Leave” tem a vogal de “sheep”.',
  },
] as const
