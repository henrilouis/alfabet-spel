// One hidden text field, kept for the whole visit, receives the iPad's own
// keyboard. It stays focused between words so the keyboard stays open.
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
  // The field can have focus without a keyboard on screen. Then the button to
  // open it has to stay, so look at how much of the screen is covered.
  const viewport = window.visualViewport;
  viewport?.addEventListener('resize', () => {
    document.body.classList.toggle('keyboard-open', window.innerHeight - viewport.height > 120);
  });
  document.body.append(field);
  input = field;
  return field;
}

// The iPad only opens its keyboard while handling a tap. Call this directly in
// a tap handler (before any await) when a word comes next.
export function openKeyboard() {
  typingField().focus();
}

// Leaving the field first makes the iPad open the keyboard again.
export function reopenKeyboard() {
  input?.blur();
  openKeyboard();
}

export function stopTyping() {
  input?.blur();
}

// Send typed letters to `press`, until the function this returns is called.
export function listenToTyping(press: Press): () => void {
  onPress = press;
  return () => {
    if (onPress === press) onPress = null;
  };
}
