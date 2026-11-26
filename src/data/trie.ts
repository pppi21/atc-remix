import type { PredictionBranch, TrieNodeOrigin, WordTrie } from '../types/project'

export const ROOT_ID = 'root'

export function createWordTrie(): WordTrie {
  return {
    [ROOT_ID]: {
      id: ROOT_ID,
      parentId: null,
      word: '…by hand.',
      origin: 'root',
      children: {},
      predictions: [],
    },
  }
}

/**
 * Splits text into completed words (words followed by whitespace) and any
 * trailing in-progress word currently being typed.
 */
export function splitCommittedAndDraft(text: string): {
  committedWords: string[]
  draftWord: string
} {
  if (!text) return { committedWords: [], draftWord: '' }
  const endsWithSpace = /\s$/.test(text)
  const parts = text.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return { committedWords: [], draftWord: '' }
  if (endsWithSpace) return { committedWords: parts, draftWord: '' }
  const draftWord = parts.pop() ?? ''
  return { committedWords: parts, draftWord }
}

/**
 * Pure trie walk + insert:
 * - Existing (parent, word) edges are reused automatically (no duplicate paths).
 * - New words branch automatically from the exact divergence point.
 * - Returns the updated trie, active cursor node id, and any newly created node ids.
 */
export function syncWordsIntoTrie(
  trie: WordTrie,
  words: string[],
  defaultOrigin: Exclude<TrieNodeOrigin, 'root'>,
  nextId: () => string,
  originAtIndex?: (index: number) => Exclude<TrieNodeOrigin, 'root'>
): {
  trie: WordTrie
  cursorNodeId: string
  createdNodeIds: string[]
} {
  let nextTrie = trie
  let currId = ROOT_ID
  const createdNodeIds: string[] = []

  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    const curr = nextTrie[currId]
    const existingChildId = curr.children[word]

    if (existingChildId && nextTrie[existingChildId]) {
      currId = existingChildId
      continue
    }

    if (nextTrie === trie) {
      nextTrie = { ...trie }
    }

    const newId = nextId()
    const origin = originAtIndex ? originAtIndex(i) : defaultOrigin

    nextTrie[currId] = {
      ...nextTrie[currId],
      children: {
        ...nextTrie[currId].children,
        [word]: newId,
      },
    }
    nextTrie[newId] = {
      id: newId,
      parentId: currId,
      word,
      origin,
      children: {},
      predictions: [],
    }
    createdNodeIds.push(newId)
    currId = newId
  }

  return { trie: nextTrie, cursorNodeId: currId, createdNodeIds }
}

export function setNodePredictions(
  trie: WordTrie,
  nodeId: string,
  predictions: PredictionBranch[]
): WordTrie {
  const node = trie[nodeId]
  if (!node) return trie
  return {
    ...trie,
    [nodeId]: { ...node, predictions },
  }
}

export function getPathIds(trie: WordTrie, nodeId: string): string[] {
  const ids: string[] = []
  let curr: string | null = nodeId
  while (curr && trie[curr]) {
    ids.push(curr)
    curr = trie[curr].parentId
  }
  return ids.reverse()
}

export function getPathWords(trie: WordTrie, nodeId: string): string[] {
  return getPathIds(trie, nodeId)
    .slice(1)
    .map((id) => trie[id].word)
}

/**
 * Walks the raw composer text against the trie so the notepad mirror can color
 * each word purely from its trie node origin (zero separate offset tracking).
 */
export function tokenizeForNotepad(
  text: string,
  trie: WordTrie
): Array<{ text: string; origin: 'typed' | 'tab' | 'space' }> {
  const tokens = text.match(/\S+|\s+/g) ?? []
  const segments: Array<{ text: string; origin: 'typed' | 'tab' | 'space' }> = []
  let currId: string | null = ROOT_ID

  for (const tok of tokens) {
    if (/^\s+$/.test(tok)) {
      segments.push({ text: tok, origin: 'space' })
      continue
    }
    const nextId: string | undefined = currId ? trie[currId]?.children[tok] : undefined
    if (nextId && trie[nextId]) {
      currId = nextId
      segments.push({
        text: tok,
        origin: trie[nextId].origin === 'tab' ? 'tab' : 'typed',
      })
    } else {
      currId = null
      segments.push({ text: tok, origin: 'typed' })
    }
  }

  return segments
}