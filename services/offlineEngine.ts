
import { Language } from '../types';

// Extended Phrasebook for demonstration
const DICTIONARY: Record<string, Record<string, string>> = {
  // Greetings
  "hello": { "pt-BR": "Olá", "es-ES": "Hola", "fr-FR": "Bonjour", "de-DE": "Hallo", "it-IT": "Ciao", "ja-JP": "こんにちは", "ko-KR": "안녕하세요", "zh-CN": "你好", "ru-RU": "Привет", "hi-IN": "नमस्ते" },
  "hi": { "pt-BR": "Oi", "es-ES": "Hola", "fr-FR": "Salut", "de-DE": "Hi" },
  "good morning": { "pt-BR": "Bom dia", "es-ES": "Buenos días", "fr-FR": "Bonjour", "de-DE": "Guten Morgen" },
  "good night": { "pt-BR": "Boa noite", "es-ES": "Buenas noches", "fr-FR": "Bonne nuit", "de-DE": "Gute Nacht" },
  
  // Common Questions
  "how are you": { "pt-BR": "Como vai você?", "es-ES": "Cómo estás?", "fr-FR": "Comment ça va?", "de-DE": "Wie geht es dir?" },
  "where is the bathroom": { "pt-BR": "Onde fica o banheiro?", "es-ES": "¿Dónde está el baño?", "fr-FR": "Où sont les toilettes?", "de-DE": "Wo ist die Toilette?" },
  "how much is this": { "pt-BR": "Quanto custa isto?", "es-ES": "¿Cuánto cuesta esto?", "fr-FR": "Combien ça coûte?", "de-DE": "Wie viel kostet das?" },
  "what is your name": { "pt-BR": "Qual é o seu nome?", "es-ES": "¿Cómo te llamas?", "fr-FR": "Comment t'appelles-tu?", "de-DE": "Wie heißt du?" },

  // Essentials
  "thank you": { "pt-BR": "Obrigado", "es-ES": "Gracias", "fr-FR": "Merci", "de-DE": "Danke" },
  "please": { "pt-BR": "Por favor", "es-ES": "Por favor", "fr-FR": "S'il vous plaît", "de-DE": "Bitte" },
  "sorry": { "pt-BR": "Desculpe", "es-ES": "Lo siento", "fr-FR": "Désolé", "de-DE": "Entschuldigung" },
  "yes": { "pt-BR": "Sim", "es-ES": "Sí", "fr-FR": "Oui", "de-DE": "Ja" },
  "no": { "pt-BR": "Não", "es-ES": "No", "fr-FR": "Non", "de-DE": "Nein" },
  "help": { "pt-BR": "Ajuda", "es-ES": "Ayuda", "fr-FR": "Aidez-moi", "de-DE": "Hilfe" }
};

export class OfflineEngine {
  
  async translate(text: string, sourceLangCode: string, targetLangCode: string): Promise<string> {
    // Simulate processing latency for realism (CPU inference time)
    await new Promise(resolve => setTimeout(resolve, 300 + Math.random() * 200));
    
    const cleanText = text.trim().toLowerCase().replace(/[.,/#!$%^&*;:{}=\-_`~()]/g,"");
    
    // 1. Exact Phrase Match (High Accuracy)
    if (DICTIONARY[cleanText] && DICTIONARY[cleanText][targetLangCode]) {
      return DICTIONARY[cleanText][targetLangCode];
    }

    // 2. Word-by-word fallback with punctuation retention
    // This allows simplified sentences like "Hello, thank you" to work even if the exact combo isn't in the map
    const words = text.split(/(\s+)/); // Split keeping delimiters to preserve spacing
    const translatedParts = words.map(part => {
       const trimPart = part.trim();
       if (!trimPart) return part; // Return whitespace as is

       const lowerPart = trimPart.toLowerCase().replace(/[.,?!]/g, '');
       const punctuation = trimPart.match(/[.,?!]/g)?.join('') || '';
       
       if (DICTIONARY[lowerPart] && DICTIONARY[lowerPart][targetLangCode]) {
         return DICTIONARY[lowerPart][targetLangCode] + punctuation;
       }
       
       // Heuristic: If unknown, keep original. 
       // In a real sophisticated engine, this would use a sub-word token model.
       return part; 
    });
    
    const translatedText = translatedParts.join('');

    // If result is different from input, return it.
    if (translatedText.trim().toLowerCase() !== text.trim().toLowerCase()) {
        return translatedText;
    }

    // 3. Fallback for completely unknown sentences
    // Mark as "Offline" to indicate potential inaccuracy
    return `[Offline] ${text}`;
  }
}

export const offlineEngine = new OfflineEngine();
