<template>
  <div
    ref="container"
    class="monaco-host"
    @paste.capture="onClipboard"
    @copy.capture="onClipboard"
    @cut.capture="onClipboard"
    @drop.capture="onClipboard"
    @contextmenu.capture.prevent
  />
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/editor/editor.worker.js?worker';
import tsWorker from 'monaco-editor/language/typescript/ts.worker.js?worker';
import { toast } from '../../lib/store.js';

if (!self.MonacoEnvironment) {
  self.MonacoEnvironment = {
    getWorker(_id, label) {
      if (label === 'typescript' || label === 'javascript') return new tsWorker();
      return new editorWorker();
    },
  };
}

const props = defineProps({
  modelValue: { type: String, default: '' },
  language: { type: String, default: 'python' },
  editorTheme: { type: String, default: 'dark' },
  fontSize: { type: Number, default: 14 },
  disableClipboard: { type: Boolean, default: true },
});
const emit = defineEmits(['update:modelValue']);

const container = ref(null);
let instance = null;

function monacoThemeName(t) {
  return t === 'light' ? 'vs' : 'vs-dark';
}

function notifyBlocked() {
  toast('Copy and paste are disabled in the Code Arena editor.');
}

function onClipboard(e) {
  if (!props.disableClipboard) return;
  e.preventDefault();
  e.stopPropagation();
  notifyBlocked();
}

onMounted(() => {
  const styles = getComputedStyle(document.documentElement);
  const monoFont = styles.getPropertyValue('--mono').trim();
  instance = monaco.editor.create(container.value, {
    value: props.modelValue,
    language: props.language,
    theme: monacoThemeName(props.editorTheme),
    fontSize: props.fontSize,
    fontFamily: monoFont || undefined,
    lineNumbers: 'on',
    autoIndent: 'full',
    tabSize: 4,
    insertSpaces: true,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    automaticLayout: true,
    bracketPairColorization: { enabled: true },
    autoClosingBrackets: 'always',
    quickSuggestions: true,
    suggestOnTriggerCharacters: true,
    contextmenu: !props.disableClipboard,
    dropIntoEditor: { enabled: !props.disableClipboard },
    padding: { top: 12, bottom: 12 },
  });

  instance.onKeyDown((e) => {
    if (!props.disableClipboard) return;
    const mod = e.ctrlKey || e.metaKey;
    const isClipboardCombo =
      (mod &&
        (e.keyCode === monaco.KeyCode.KeyV ||
          e.keyCode === monaco.KeyCode.KeyC ||
          e.keyCode === monaco.KeyCode.KeyX ||
          e.keyCode === monaco.KeyCode.Insert)) ||
      (e.shiftKey && (e.keyCode === monaco.KeyCode.Insert || e.keyCode === monaco.KeyCode.Delete));
    if (isClipboardCombo) {
      e.preventDefault();
      e.stopPropagation();
      notifyBlocked();
    }
  });

  instance.onDidChangeModelContent(() => {
    const val = instance.getValue();
    if (val !== props.modelValue) emit('update:modelValue', val);
  });
});

watch(
  () => props.modelValue,
  (val) => {
    if (instance && val !== instance.getValue()) {
      instance.setValue(val ?? '');
    }
  }
);

watch(
  () => props.language,
  (lang) => {
    const model = instance?.getModel();
    if (model) monaco.editor.setModelLanguage(model, lang);
  }
);

watch(
  () => props.editorTheme,
  (t) => {
    monaco.editor.setTheme(monacoThemeName(t));
  }
);

watch(
  () => props.fontSize,
  (sz) => {
    instance?.updateOptions({ fontSize: sz });
  }
);

function formatCode() {
  if (!instance) return;
  const action = instance.getAction('editor.action.formatDocument');
  if (action) action.run();
}

defineExpose({ formatCode });

onBeforeUnmount(() => {
  instance?.dispose();
  instance = null;
});
</script>

<style scoped>
.monaco-host {
  width: 100%;
  height: 100%;
  min-height: 360px;
}
</style>
