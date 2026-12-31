import { ALPHABET } from '../rules/data.ts';

type Press = (letter: string) => void;

let input: HTMLInputElement | null = null;
let onPress: Press | null = null;

function typingField(): HTMLInputElement {
  if (input) return input;
  const field = document.createElement('input');
  Object.assign(field, { type: 'text', className: 'type-field', autocomplete: 'off', spellcheck: false });
  field.setAttribute('autocorrect', 'off');
  field.setAttribute('autocapitalize', 'none');
  field.setAttribute('enterkeyhint', 'done');
  field.setAttribute('aria-label', 'Typ het woord');
  field.addEventListener('input', () => {
    const typed = field.value.toLowerCase();
    field.value = '';
    for (const ch of typed) if (ALPHABET.includes(ch)) onPress?.(ch);
  });
  field.addEventListener('focus', () => document.body.classList.add('typing'));
  field.addEventListener('blur', () => document.body.classList.remove('typing'));
  const viewport = window.visualViewport;
  viewport?.addEventListener('resize', () => {
    document.body.classList.toggle('keyboard-open', window.innerHeight - viewport.height > 120);
  });
  document.body.append(field);
  input = field;
  return field;
}

export function openKeyboard() {
  typingField().focus();
}

export function reopenKeyboard() {
  input?.blur();
  openKeyboard();
}

export function stopTyping() {
  input?.blur();
}

export function listenToTyping(press: Press): () => void {
  onPress = press;
  return () => {
    if (onPress === press) onPress = null;
  };
}
