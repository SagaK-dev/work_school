import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
const stub='data:text/javascript,export function createSchedule(){return {}}';
const code=stripTypeScriptTypes(await readFile(new URL('../src/csv.ts',import.meta.url),'utf8'),{mode:'transform'}).replace("'./scheduler'",JSON.stringify(stub));
const {importCardsFromCsv,exportCardsToCsv}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
test('real first question is retained and canonical header omitted',()=>{
  const cards=importCardsFromCsv('question,質問,回答,例\rnext,正解,不正解1,不正解2');
  assert.equal(cards.length,2);assert.equal(cards[0].question,'question');
  assert.equal(importCardsFromCsv('question,correct_answer,wrong_answer1,wrong_answer2\n'+ 'foo,A,B,C').length,1);
});
test('quoted fields, CRLF and multiline data round trip',()=>{
  const cards=importCardsFromCsv('question,correct_answer,wrong_answer1,wrong_answer2\r\n"foo,bar","A""B",C,D\r\n"line1\nline2",A,B,C');
  assert.equal(cards.length,2);assert.equal(cards[0].correctAnswer,'A"B');assert.equal(cards[1].question,'line1\nline2');
  const restored=importCardsFromCsv(exportCardsToCsv(cards));assert.deepEqual(restored.map(c=>[c.question,c.correctAnswer]),cards.map(c=>[c.question,c.correctAnswer]));
});
test('malformed quoting is not silently accepted',()=>{
  assert.throws(()=>importCardsFromCsv('ab"cd",A,B,C'));
  assert.throws(()=>importCardsFromCsv('"abc"x,A,B,C'));
});
