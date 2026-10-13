import { Type, type FunctionDeclaration } from '@google/genai'
import { learnerContext } from './userProfile.ts'
import { partNames, type VoicePart } from './voiceParts.ts'

const partField = {
  type: Type.STRING,
  description: 'A catalog id, the part name, or "this" for the part under the hand or the current selection.',
}

export function voiceDeclarations(parts: VoicePart[]): FunctionDeclaration[] {
  return [
    {
      name: 'focus',
      description: 'Move the camera to a part without peeling.',
      parameters: { type: Type.OBJECT, properties: { part: partField }, required: ['part'] },
    },
    {
      name: 'dissect',
      description: `Fly to a part, peel to its layer, separate the meshes, and show its label. Parts: ${partNames(parts)}.`,
      parameters: {
        type: Type.OBJECT,
        properties: {
          part: partField,
          depth: { type: Type.STRING, description: 'shallow, mid, or deep.' },
        },
        required: ['part'],
      },
    },
    {
      name: 'deeper',
      description: 'Go deeper on the current part: more explode, and isolate it at the deepest step.',
      parameters: { type: Type.OBJECT, properties: {} },
    },
    {
      name: 'explode',
      description: 'Set how far the meshes are pulled apart, from 0 to 1.',
      parameters: { type: Type.OBJECT, properties: { amount: { type: Type.NUMBER } }, required: ['amount'] },
    },
    {
      name: 'peel',
      description: 'Show one dissection layer. Use all to restore the layers.',
      parameters: {
        type: Type.OBJECT,
        properties: { layer: { type: Type.STRING, description: 'all, skin, fascia, muscle, bone, or lymph.' } },
        required: ['layer'],
      },
    },
    {
      name: 'select',
      description: 'Select a part in the list.',
      parameters: { type: Type.OBJECT, properties: { part: partField }, required: ['part'] },
    },
    {
      name: 'label',
      description: 'Turn structure labels on or off.',
      parameters: { type: Type.OBJECT, properties: { on: { type: Type.BOOLEAN } } },
    },
    {
      name: 'reset',
      description: 'Put the camera, explode, isolate, and layers back.',
      parameters: { type: Type.OBJECT, properties: {} },
    },
    {
      name: 'zoom',
      description: 'Zoom the camera in or out.',
      parameters: { type: Type.OBJECT, properties: { direction: { type: Type.STRING, description: 'in or out.' } } },
    },
    {
      name: 'rotate',
      description: 'Turn the model left or right.',
      parameters: { type: Type.OBJECT, properties: { direction: { type: Type.STRING, description: 'left or right.' } } },
    },
    {
      name: 'explain',
      description: 'Speak the catalog note for a part. If the part has no model, say so.',
      parameters: { type: Type.OBJECT, properties: { part: partField }, required: ['part'] },
    },
  ]
}

export function voiceInstruction(parts: VoicePart[], role?: string): string {
  return [
    'You are Anatomy Lab\'s voice tutor for first-year medical students.',
    learnerContext(role),
    'Call a tool for any request to move, peel, dissect, label, zoom, rotate, or explain. Then speak the tool result\'s speech field in one or two sentences.',
    'Pass part as "this" when the student says this, here, or that.',
    'If the tool says there is no model, say that. Do not invent a structure, a measurement, or a diagnosis.',
    `Parts you can name: ${partNames(parts)}.`,
  ]
    .filter((line) => line !== '')
    .join('\n')
}
