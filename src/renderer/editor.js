// ── State ──────────────────────────────────────────────────────────────────
const state = {
  tabs: [],
  activeTab: null,
  tabCounter: 0,
  editor: null,
  monaco: null
}

// ── Monaco setup ──────────────────────────────────────────────────────────
require.config({
  paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.45.0/min/vs' }
})

require(['vs/editor/editor.main'], (monaco) => {
  state.monaco = monaco
  registerFluxLanguage(monaco)
  defineRuneTheme(monaco)
  initEditor(monaco)
  wireMenuEvents()
  wireUpdateEvents()
  openNewTab()
})

// ── Flux language definition ───────────────────────────────────────────────
function registerFluxLanguage(monaco) {
  monaco.languages.register({ id: 'flux', extensions: ['.flx'], aliases: ['Flux', 'flux'] })

  monaco.languages.setMonarchTokensProvider('flux', {
    keywords: [
      'mesh', 'bone', 'animate', 'frame', 'material', 'scene',
      'import', 'export', 'bind', 'easing', 'weights', 'constraint',
      'camera', 'light', 'group', 'shader', 'texture', 'uv'
    ],
    formats: ['gltf', 'glb', 'fbx', 'obj', 'usd', 'dae', 'stl', 'ply', 'blend'],
    easings: ['smooth', 'linear', 'bezier', 'elastic', 'bounce', 'step'],
    operators: ['←', '→', '=', '+', '-', '*', '/', ':'],
    tokenizer: {
      root: [
        // comments
        [/#.*$/, 'comment'],
        // strings
        [/"([^"\\]|\\.)*"/, 'string'],
        // numbers
        [/-?\d+(\.\d+)?/, 'number'],
        // parenthesised tuples like (0,1,0)
        [/\([\d.,\s-]+\)/, 'number'],
        // arrows
        [/←|→/, 'operator'],
        // keywords
        [/[a-zA-Z_]\w*/, {
          cases: {
            '@keywords': 'keyword',
            '@formats': 'type',
            '@easings': 'variable',
            '@default': 'identifier'
          }
        }],
        // punctuation
        [/[:,]/, 'delimiter'],
      ]
    }
  })

  monaco.languages.setLanguageConfiguration('flux', {
    comments: { lineComment: '#' },
    brackets: [['(', ')'], ['[', ']']],
    autoClosingPairs: [
      { open: '(', close: ')' },
      { open: '[', close: ']' },
      { open: '"', close: '"' }
    ],
    indentationRules: {
      increaseIndentPattern: /^\s*(mesh|bone|animate|material|scene|group|shader|bind)\s+".*".*$/,
      decreaseIndentPattern: /^\s*$/
    }
  })

  // Completion provider
  monaco.languages.registerCompletionItemProvider('flux', {
    provideCompletionItems: (model, position) => {
      const word = model.getWordUntilPosition(position)
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn
      }

      const snippets = [
        {
          label: 'mesh',
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: 'mesh "${1:name}"\n  vertices: auto\n  material: "${2:default}"',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation: 'Define a 3D mesh object',
          range
        },
        {
          label: 'bone',
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: 'bone "${1:name}" root=(${2:0,0,0}) tail=(${3:0,1,0})',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation: 'Define a bone in an armature',
          range
        },
        {
          label: 'animate',
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: 'animate "${1:name}"\n  frame 0:  ${2:bone}.rotation = (0,0,0)\n  frame ${3:24}: ${2:bone}.rotation = (0,${4:45},0)\n  easing: smooth',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation: 'Define an animation block',
          range
        },
        {
          label: 'material',
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: 'material "${1:name}"\n  color: (${2:1,1,1})\n  roughness: ${3:0.5}\n  metallic: ${4:0.0}',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation: 'Define a PBR material',
          range
        },
        {
          label: 'scene',
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: 'scene "${1:name}"\n  ',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation: 'Define a scene container',
          range
        },
        {
          label: 'import',
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: 'import ${1|obj,gltf,fbx,usd|} ← "${2:path/to/file}"',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation: 'Import a 3D file',
          range
        },
        {
          label: 'export',
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: 'export ${1|gltf,fbx,obj,usd|} → "${2:output/file}"',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation: 'Export the scene to a file',
          range
        },
        {
          label: 'bind',
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: 'bind mesh="${1:meshName}" armature="${2:armatureName}"\n  weights: auto',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation: 'Bind a mesh to an armature',
          range
        },
        {
          label: 'camera',
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: 'camera "${1:main}"\n  position: (${2:0,5,10})\n  target: (0,0,0)\n  fov: ${3:60}',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation: 'Define a camera',
          range
        },
        {
          label: 'light',
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: 'light "${1:sun}" type=${2|directional,point,spot|}\n  position: (${3:5,10,5})\n  color: (1,1,1)\n  intensity: ${4:1.0}',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation: 'Define a light source',
          range
        }
      ]

      return { suggestions: snippets }
    }
  })
}

// ── Rune dark theme ────────────────────────────────────────────────────────
function defineRuneTheme(monaco) {
  monaco.editor.defineTheme('rune-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'keyword',    foreground: '7c6af7', fontStyle: 'bold' },
      { token: 'string',     foreground: 'ce9178' },
      { token: 'number',     foreground: 'b5cea8' },
      { token: 'comment',    foreground: '4a4a4a', fontStyle: 'italic' },
      { token: 'type',       foreground: '4ec9b0' },
      { token: 'variable',   foreground: 'dcdcaa' },
      { token: 'operator',   foreground: 'c586c0' },
      { token: 'delimiter',  foreground: '888888' },
      { token: 'identifier', foreground: 'd4d4d4' }
    ],
    colors: {
      'editor.background':          '#0d0d0d',
      'editor.foreground':          '#d4d4d4',
      'editorLineNumber.foreground':'#3a3a3a',
      'editorLineNumber.activeForeground': '#7c6af7',
      'editor.selectionBackground': '#7c6af730',
      'editor.lineHighlightBackground': '#141414',
      'editorCursor.foreground':    '#7c6af7',
      'editor.findMatchBackground': '#7c6af750',
      'editorWidget.background':    '#141414',
      'editorWidget.border':        '#2a2a2a',
      'input.background':           '#1a1a1a',
      'input.border':               '#2a2a2a',
      'scrollbar.shadow':           '#00000000',
      'scrollbarSlider.background': '#2a2a2a80',
      'scrollbarSlider.hoverBackground': '#3a3a3a80',
    }
  })
}

// ── Editor instance ────────────────────────────────────────────────────────
function initEditor(monaco) {
  state.editor = monaco.editor.create(document.getElementById('monaco-editor'), {
    language: 'flux',
    theme: 'rune-dark',
    fontSize: 14,
    fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
    fontLigatures: true,
    lineHeight: 22,
    letterSpacing: 0.3,
    minimap: { enabled: true, scale: 1 },
    scrollBeyondLastLine: false,
    smoothScrolling: true,
    cursorBlinking: 'smooth',
    cursorSmoothCaretAnimation: 'on',
    renderWhitespace: 'selection',
    bracketPairColorization: { enabled: true },
    guides: { bracketPairs: true, indentation: true },
    suggest: { preview: true },
    quickSuggestions: { other: true, comments: false, strings: false },
    wordWrap: 'off',
    tabSize: 2,
    insertSpaces: true,
    formatOnPaste: true,
    padding: { top: 16, bottom: 16 },
    scrollbar: {
      verticalScrollbarSize: 6,
      horizontalScrollbarSize: 6
    }
  })

  // Update status bar position on cursor change
  state.editor.onDidChangeCursorPosition((e) => {
    document.getElementById('status-pos').textContent =
      `Ln ${e.position.lineNumber}, Col ${e.position.column}`
  })

  // Mark tab dirty on content change
  state.editor.onDidChangeModelContent(() => {
    if (state.activeTab) {
      state.activeTab.dirty = true
      renderTabs()
    }
  })

  // Resize editor when window resizes
  window.addEventListener('resize', () => state.editor.layout())
}

// ── Tab management ─────────────────────────────────────────────────────────
function openNewTab(filePath = null, content = '') {
  const id = ++state.tabCounter
  const name = filePath ? filePath.split('/').pop() : `untitled-${id}.flx`
  const model = state.monaco.editor.createModel(
    content || getNewFileTemplate(),
    'flux'
  )

  const tab = { id, name, filePath, model, dirty: !filePath }
  state.tabs.push(tab)
  activateTab(tab)
}

function activateTab(tab) {
  state.activeTab = tab
  state.editor.setModel(tab.model)

  const lang = tab.filePath?.endsWith('.flx') || !tab.filePath ? 'Flux' : 'Plain Text'
  document.getElementById('status-lang').textContent = lang

  renderTabs()
}

function closeTab(id) {
  const idx = state.tabs.findIndex(t => t.id === id)
  if (idx === -1) return
  state.tabs[idx].model.dispose()
  state.tabs.splice(idx, 1)

  if (state.tabs.length === 0) {
    openNewTab()
  } else {
    const next = state.tabs[Math.min(idx, state.tabs.length - 1)]
    activateTab(next)
  }
}

function renderTabs() {
  const list = document.getElementById('tabs-list')
  list.innerHTML = ''
  state.tabs.forEach(tab => {
    const el = document.createElement('div')
    el.className = 'tab' + (tab === state.activeTab ? ' active' : '')
    el.innerHTML = `
      <span class="tab-name">${tab.name}</span>
      ${tab.dirty ? '<span class="tab-dirty">●</span>' : ''}
      <button class="tab-close" data-id="${tab.id}">✕</button>
    `
    el.addEventListener('click', (e) => {
      if (!e.target.classList.contains('tab-close')) activateTab(tab)
    })
    el.querySelector('.tab-close').addEventListener('click', (e) => {
      e.stopPropagation()
      closeTab(tab.id)
    })
    list.appendChild(el)
  })
}

// ── Save logic ─────────────────────────────────────────────────────────────
async function saveCurrentTab(forceSaveAs = false) {
  if (!state.activeTab) return
  const content = state.editor.getValue()
  const path = forceSaveAs ? null : state.activeTab.filePath
  const savedPath = await window.rune.saveFile(path, content)
  if (savedPath) {
    state.activeTab.filePath = savedPath
    state.activeTab.name = savedPath.split('/').pop()
    state.activeTab.dirty = false
    renderTabs()
  }
}

// ── Menu events ────────────────────────────────────────────────────────────
function wireMenuEvents() {
  window.rune.onMenuNewFile(() => openNewTab())

  window.rune.onMenuOpenFile(({ path, content }) => {
    const existing = state.tabs.find(t => t.filePath === path)
    if (existing) { activateTab(existing); return }
    openNewTab(path, content)
  })

  window.rune.onMenuSave(() => saveCurrentTab(false))
  window.rune.onMenuSaveAs(() => saveCurrentTab(true))

  window.rune.onMenuShowDocs(() => {
    document.getElementById('docs-panel').classList.toggle('hidden')
  })

  document.getElementById('new-tab-btn').addEventListener('click', () => openNewTab())
}

// ── Update banner ──────────────────────────────────────────────────────────
function wireUpdateEvents() {
  window.rune.onUpdateReady(() => {
    document.getElementById('update-badge').classList.remove('hidden')
  })
  document.getElementById('install-update').addEventListener('click', () => {
    window.rune.installUpdate()
  })
}

// ── Default Flux template ──────────────────────────────────────────────────
function getNewFileTemplate() {
  return `# Welcome to Flux — the Rune scripting language
# Use this file to describe 3D scenes, animations, and more.

scene "my_scene"

mesh "cube"
  vertices: auto
  material: "default"

material "default"
  color: (0.8, 0.6, 1.0)
  roughness: 0.4
  metallic: 0.1

# Tip: Press Ctrl+Space for autocomplete
# Type mesh, bone, animate, import, export, etc.
`
}
