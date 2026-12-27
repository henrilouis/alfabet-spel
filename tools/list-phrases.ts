// Prints every fixed phrase as JSON. Used by the generate_audio scripts.
import { allFixedPhrases } from '../src/rules/phrases.ts';

console.log(JSON.stringify(allFixedPhrases(), null, 1));
