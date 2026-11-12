interface FollowUp {
  question: string
  options: readonly [string, string, string]
  answer: number
  explanation: string
  prompt: { en: string; pt: string }
  model: string
}

export const lessonPractice: Record<string, FollowUp> = {
  'corner-cafe': {
    question: 'You want tea and you need to leave. What could you say at the counter?',
    options: [
      'The usual, please. I’ll have it here.',
      'Could I have a tea to go, please?',
      'Could I have the receipt before I order?',
    ],
    answer: 1,
    explanation:
      '“Could I have …?” is a polite way to order. Add “to go” when you are taking it with you.',
    prompt: {
      en: 'Order a drink and say whether you’ll stay. Add a detail, such as what kind of milk you’d like.',
      pt: 'Peça uma bebida e diga se vai ficar. Acrescente um detalhe, como o tipo de leite que você prefere.',
    },
    model: 'Could I have a tea to go, please? With a little milk, if possible.',
  },
  'train-ticket': {
    question: 'You want to travel to Brighton today and return on Sunday. What should you ask for?',
    options: [
      'A single to Brighton today, please.',
      'Two sandwiches for the next train, please.',
      'A return to Brighton, coming back on Sunday, please.',
    ],
    answer: 2,
    explanation:
      'Ask for a return when you also need a journey back. Saying the return day gives the clerk the detail they need.',
    prompt: {
      en: 'Ask for a ticket to a place you want to visit. Say when you want to come back.',
      pt: 'Peça uma passagem para um lugar que você quer visitar. Diga quando quer voltar.',
    },
    model: 'A return to Oxford, please. I’d like to come back on Sunday.',
  },
  'team-update': {
    question: 'A colleague says the draft will be ready “soon.” Which reply clarifies the deadline?',
    options: [
      'Could you give us a day and time for the draft?',
      'Could you make the draft a little shorter?',
      'I’ll assume you mean first thing tomorrow.',
    ],
    answer: 0,
    explanation:
      'Ask for the missing detail directly. “Could you …?” keeps the request polite and leaves the answer open.',
    prompt: {
      en: 'A colleague promises an update “later.” Ask a polite follow-up and explain why you need an exact time.',
      pt: 'Um colega promete uma atualização “mais tarde”. Faça uma pergunta educada e explique por que precisa de um horário exato.',
    },
    model:
      'Could you confirm when we’ll get the update? I need to include it in the notes before our four o’clock call.',
  },
  'night-train': {
    question:
      'A friend says “We can wait” while repeatedly checking a rideshare app. How could you test your interpretation?',
    options: [
      'You clearly don’t want to wait here.',
      'Would you rather get a ride? I’m happy to split it.',
      'I know they’ve cancelled the train.',
    ],
    answer: 1,
    explanation:
      'Their behavior is a clue to their preference. An open question checks it and gives them room to disagree.',
    prompt: {
      en: 'Describe something a friend said and one clue that changed how you understood it. Then ask how they really feel.',
      pt: 'Descreva algo que um amigo disse e um sinal que mudou sua interpretação. Depois pergunte como ele realmente se sente.',
    },
    model: 'You said we could wait, but you keep checking the taxi app. Would you rather leave now?',
  },
  'tentative-plan': {
    question:
      'Which wording gives the board a date without promising an outcome that depends on the supplier?',
    options: [
      'We guarantee a June launch if the board approves.',
      'We are announcing a smaller launch in June regardless of delivery.',
      'We are targeting June, subject to delivery in May. If delivery slips, we’ll start with a smaller launch.',
    ],
    answer: 2,
    explanation:
      '“Subject to” states the condition. The second sentence explains the fallback in concrete terms.',
    prompt: {
      en: 'Give a tentative deadline for one of your own plans. State what it depends on and what you’ll do if it slips.',
      pt: 'Dê um prazo provisório para um dos seus planos. Diga de que ele depende e o que fará se houver atraso.',
    },
    model:
      'We’re targeting June, subject to delivery in May. If that slips, we’ll open a smaller pilot first.',
  },
}
