import { createSchedule } from './scheduler'
import type { MemoryCard } from './types'

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let value = ''
  let quoted = false
  let closedQuote = false

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    const next = text[i + 1]
    if (quoted) {
      if (char === '"' && next === '"') {
        value += '"'
        i += 1
      } else if (char === '"') { quoted = false; closedQuote = true }
      else value += char
      continue
    }
    if (closedQuote && char !== ',' && char !== '\r' && char !== '\n') {
      throw new Error('CSVの引用符の後に不正な文字があります。')
    }
    if (char === '"') {
      if (value.length > 0 || closedQuote) throw new Error('CSVの引用符が正しくありません。')
      quoted = true
    } else if (char === ',') {
      row.push(value)
      value = ''
      closedQuote = false
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && next === '\n') i += 1
      row.push(value)
      rows.push(row)
      row = []
      value = ''
      closedQuote = false
    } else value += char
  }

  if (quoted) throw new Error('CSVの引用符が閉じられていません。')
  if (value.length > 0 || row.length > 0 || closedQuote) {
    row.push(value)
    rows.push(row)
  }
  return rows
}

function csvCell(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

export function importCardsFromCsv(text: string): MemoryCard[] {
  const rows = parseCsvRows(text.replace(/^\uFEFF/, ''))
  if (rows.length === 0) return []

  let start = 0
  const first = rows[0]?.map((value) => value.trim().toLowerCase()) ?? []
  // A genuine card may itself be the English word 'question' or Japanese '問題'.
  if (['question', '問題', '問題文'].includes(first[0] ?? '') &&
      ['correct_answer', 'correct answer', '正解', '正答', '正解答', '答え'].includes(first[1] ?? '')) start = 1

  const now = Date.now()
  return rows.slice(start).flatMap((row): MemoryCard[] => {
    const question = (row[0] ?? '').trim()
    const correctAnswer = (row[1] ?? '').trim()
    const wrongAnswer1 = (row[2] ?? '').trim()
    const wrongAnswer2 = (row[3] ?? '').trim()
    const choices = [correctAnswer, wrongAnswer1, wrongAnswer2]
    if (!question || choices.some((choice) => !choice) || new Set(choices).size !== choices.length) return []

    const tags = (row[4] ?? '').split(/[,|;]/).map((tag) => tag.trim()).filter(Boolean)
    const deck = (row[5] ?? '').trim() || 'CSV'
    const note = (row[6] ?? '').trim()

    return [{
      id: crypto.randomUUID(),
      question,
      correctAnswer,
      distractors: [wrongAnswer1, wrongAnswer2],
      note,
      deck,
      tags: [...new Set(tags)],
      source: 'manual',
      createdAt: now,
      updatedAt: now,
      archived: false,
      suspended: false,
      marked: false,
      fsrs: createSchedule(new Date(now)),
    }]
  })
}

export function exportCardsToCsv(cards: MemoryCard[]): string {
  const header = ['question', 'correct_answer', 'wrong_answer1', 'wrong_answer2', 'tags', 'deck', 'note']
  const lines = [header.map(csvCell).join(',')]
  cards.filter((card) => !card.archived).forEach((card) => {
    lines.push([
      card.question,
      card.correctAnswer,
      card.distractors[0],
      card.distractors[1],
      card.tags.join('|'),
      card.deck,
      card.note,
    ].map(csvCell).join(','))
  })
  return `\uFEFF${lines.join('\r\n')}`
}
