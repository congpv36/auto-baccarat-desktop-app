import { randomBytes } from 'crypto'

import { decompress } from 'fzstd'

const EVO_WS_SECRETS: Record<string, string> = {
  '1:3': '511c9990775eb81ae9a5d17dbf936afd6e8479e2886df9299270eeb4cb68ddae'
}

const FLAG_PLAIN = 0

export type EvoSocketCipher = {
  encode: (text: string) => Buffer
  decode: (data: Buffer) => string
}

export function isEvoWsEncryptionSupported(wsEncryption: string): boolean {
  return wsEncryption in EVO_WS_SECRETS
}

export function createEvoConnectionNonce(): string {
  return randomBytes(16).toString('base64')
}

function rc4Init(key: Buffer): Uint8Array {
  const state = new Uint8Array(256)
  for (let i = 0; i < 256; i++) state[i] = i
  let j = 0
  for (let i = 0; i < 256; i++) {
    j = (j + state[i] + key[i % key.length]) & 255
    const swap = state[i]
    state[i] = state[j]
    state[j] = swap
  }
  return state
}

function rc4Process(initialState: Uint8Array, input: Uint8Array): Buffer {
  const state = initialState.slice()
  const output = Buffer.alloc(input.length)
  let i = 0
  let j = 0
  for (let k = 0; k < input.length; k++) {
    i = (i + 1) & 255
    j = (j + state[i]) & 255
    const swap = state[i]
    state[i] = state[j]
    state[j] = swap
    output[k] = input[k] ^ state[(state[i] + state[j]) & 255]
  }
  return output
}

export function createEvoSocketCipher(
  wsEncryption: string,
  instance: string,
  nonce: string
): EvoSocketCipher {
  const secret = EVO_WS_SECRETS[wsEncryption]
  if (!secret) throw new Error(`Unsupported Evolution ws_encryption ${wsEncryption}`)

  const header = Buffer.from(wsEncryption.split(':').map(Number))
  const state = rc4Init(Buffer.from(`${secret}:${instance}:${nonce}`, 'utf8'))

  return {
    encode(text: string): Buffer {
      const plain = Buffer.concat([Buffer.from([FLAG_PLAIN]), Buffer.from(text, 'utf8')])
      return Buffer.concat([header, rc4Process(state, plain)])
    },
    decode(data: Buffer): string {
      const plain = rc4Process(state, data.subarray(header.length))
      const body = plain.subarray(1)
      if (plain[0] === FLAG_PLAIN) return body.toString('utf8')
      return Buffer.from(decompress(body)).toString('utf8')
    }
  }
}
