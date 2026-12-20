export type DailyQuote = {
  text: string;
  author: string;
};

/**
 * Frases de Robert Greene: rotan una por día según la fecha local. No usa red,
 * API key ni cuota, así que funciona igual sin conexión.
 */
const QUOTES: DailyQuote[] = [
  {
    text: 'El futuro pertenece a quienes aprenden más habilidades y las combinan de maneras creativas.',
    author: 'Robert Greene',
  },
  {
    text: 'La maestría no es producto del genio ni del talento: es el resultado del tiempo y de una concentración intensa en un campo del conocimiento.',
    author: 'Robert Greene',
  },
  {
    text: 'El poder supremo en la vida es ser completamente autosuficiente, completamente uno mismo.',
    author: 'Robert Greene',
  },
  {
    text: 'Gana con tus acciones, nunca con tus argumentos.',
    author: 'Robert Greene',
  },
  {
    text: 'Nunca opaques a quien está por encima de ti.',
    author: 'Robert Greene',
  },
  {
    text: 'Tu reputación es la base de tu poder: protégela con tu vida.',
    author: 'Robert Greene',
  },
  {
    text: 'Di menos de lo necesario.',
    author: 'Robert Greene',
  },
  {
    text: 'Usa la ausencia para aumentar el respeto y el honor.',
    author: 'Robert Greene',
  },
  {
    text: 'No te aísles: el aislamiento es peligroso.',
    author: 'Robert Greene',
  },
  {
    text: 'Concentra tus fuerzas al máximo en un solo punto.',
    author: 'Robert Greene',
  },
  {
    text: 'Recréate a ti mismo.',
    author: 'Robert Greene',
  },
  {
    text: 'Mantén tus manos limpias.',
    author: 'Robert Greene',
  },
  {
    text: 'La timidez es peligrosa: es mejor actuar con audacia.',
    author: 'Robert Greene',
  },
  {
    text: 'Planifica hasta el final.',
    author: 'Robert Greene',
  },
  {
    text: 'Haz que tus logros parezcan naturales y sin esfuerzo.',
    author: 'Robert Greene',
  },
  {
    text: 'Actúa como un rey para que te traten como a uno.',
    author: 'Robert Greene',
  },
  {
    text: 'Domina el arte de la oportunidad.',
    author: 'Robert Greene',
  },
  {
    text: 'Desprecia lo que no puedes tener: ignorarlo es la mejor venganza.',
    author: 'Robert Greene',
  },
  {
    text: 'Piensa como quieras, pero compórtate como los demás.',
    author: 'Robert Greene',
  },
  {
    text: 'En la victoria, aprende cuándo detenerte.',
    author: 'Robert Greene',
  },
  {
    text: 'Cuanto más flexible seas, más poder tendrás.',
    author: 'Robert Greene',
  },
];

function dayNumber(now: Date): number {
  return Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000,
  );
}

export function getDailyQuote(now = new Date()): DailyQuote {
  const index = ((dayNumber(now) % QUOTES.length) + QUOTES.length) % QUOTES.length;
  return QUOTES[index];
}

export function todayLabel(now = new Date()): string {
  const label = new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now);
  return label.charAt(0).toUpperCase() + label.slice(1);
}
