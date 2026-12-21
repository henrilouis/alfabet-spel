// Prints every fixed phrase as JSON. Used by tools/generate_audio.py.
import { allFixedPhrases } from '../js/phrases.js';
console.log(JSON.stringify(allFixedPhrases(), null, 1));
