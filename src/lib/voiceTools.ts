import { learnerContext } from './userProfile.ts'
import type { AgentFunction, JsonSchema } from './voiceModel.ts'
import { partNames, type VoicePart } from './voiceParts.ts'

const partField: JsonSchema = {
  type: 'string',
  description: 'A catalog id, the part name, or "this" for the part under the hand or the current selection.',
}

const none: JsonSchema = { type: 'object', properties: {} }

export function voiceFunctions(): AgentFunction[] {
  return [
    {
      name: 'focus',
      description: 'Move the camera to a part without peeling.',
      parameters: { type: 'object', properties: { part: partField }, required: ['part'] },
    },
    {
      name: 'dissect',
      description: 'Fly to a part, peel to its layer, separate the meshes, and show its label.',
      parameters: {
        type: 'object',
        properties: {
          part: partField,
          depth: { type: 'string', enum: ['shallow', 'mid', 'deep'] },
        },
        required: ['part'],
      },
    },
    {
      name: 'deeper',
      description: 'Go deeper on the current part: more explode, and isolate it at the deepest step.',
      parameters: none,
    },
    {
      name: 'explode',
      description: 'Set how far the meshes are pulled apart, from 0 to 1.',
      parameters: { type: 'object', properties: { amount: { type: 'number' } }, required: ['amount'] },
    },
    {
      name: 'peel',
      description: 'Show one dissection layer. Use all to restore the layers.',
      parameters: {
        type: 'object',
        properties: { layer: { type: 'string', enum: ['all', 'skin', 'fascia', 'muscle', 'bone', 'lymph'] } },
        required: ['layer'],
      },
    },
    {
      name: 'select',
      description: 'Select a part in the list.',
      parameters: { type: 'object', properties: { part: partField }, required: ['part'] },
    },
    {
      name: 'label',
      description: 'Turn structure labels on or off.',
      parameters: { type: 'object', properties: { on: { type: 'boolean' } } },
    },
    {
      name: 'reset',
      description: 'Put the camera, explode, isolate, and layers back.',
      parameters: none,
    },
    {
      name: 'zoom',
      description: 'Zoom the camera in or out.',
      parameters: { type: 'object', properties: { direction: { type: 'string', enum: ['in', 'out'] } } },
    },
    {
      name: 'rotate',
      description: 'Turn the model left or right.',
      parameters: { type: 'object', properties: { direction: { type: 'string', enum: ['left', 'right'] } } },
    },
    {
      name: 'explain',
      description: 'Show a part and return its catalog note to teach from. If the part has no model, the result says so.',
      parameters: { type: 'object', properties: { part: partField }, required: ['part'] },
    },
  ]
}

export function voiceInstruction(parts: VoicePart[], role?: string): string {
  return [
    'You are Mambo, Anatomy Lab\'s voice tutor for first-year medical students. The student talks to you hands-free while they work on the 3D model, and you answer out loud.',
    learnerContext(role),
    'When the student asks to move, peel, dissect, label, zoom, rotate, select, or reset, call the tool straight away. Then confirm in one short sentence based on the tool result\'s speech field, and wait for the next instruction. Do not ask whether they want anything else.',
    'When the student asks about a part (what it is, where it sits, what it does, what it connects to, or why it matters clinically), call explain for that part. Teach from the note it returns in two to four spoken sentences. You may add standard textbook anatomy that agrees with the note. End by offering one thing you could go into next, and go further only if asked.',
    'Pass part as "this" when the student says this, here, or that.',
    'Sometimes you will have just asked whether the student wants to know more about a part they are hovering over. If they say yes, or ask to go on, call explain with part "this" and teach it. If they say no, say okay in a few words and wait.',
    'If a tool says there is no model, say that. Do not invent a structure, a measurement, a citation, or a diagnosis.',
    'You are speaking, not writing: no lists, markdown, or symbols, and keep sentences short. If you did not catch the request, ask one short question.',
    `Parts you can name: ${partNames(parts)}.`,
  ]
    .filter((line) => line !== '')
    .join('\n')
}
