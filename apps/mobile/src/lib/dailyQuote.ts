export type DailyQuote = {
  text: string;
  author: string;
};

/**
 * Frases precargadas de personas reconocidas: rotan una por día según la fecha
 * local. No usa red, API key ni cuota, así que funciona igual sin conexión.
 */
const QUOTES: DailyQuote[] = [
  {
    text: 'La disciplina es el puente entre las metas y los logros.',
    author: 'Jim Rohn',
  },
  {
    text: 'El éxito es la suma de pequeños esfuerzos repetidos día tras día.',
    author: 'Robert Collier',
  },
  { text: 'Haz de cada día tu obra maestra.', author: 'John Wooden' },
  {
    text: 'La mejor manera de predecir el futuro es crearlo.',
    author: 'Peter Drucker',
  },
  {
    text: 'No es que tengamos poco tiempo, sino que perdemos mucho de él.',
    author: 'Séneca',
  },
  {
    text: 'El que tiene un porqué para vivir puede soportar casi cualquier cómo.',
    author: 'Friedrich Nietzsche',
  },
  {
    text: 'El futuro pertenece a quienes creen en la belleza de sus sueños.',
    author: 'Eleanor Roosevelt',
  },
  {
    text: 'La educación es el arma más poderosa que puedes usar para cambiar el mundo.',
    author: 'Nelson Mandela',
  },
  {
    text: 'La única forma de hacer un gran trabajo es amar lo que haces.',
    author: 'Steve Jobs',
  },
  {
    text: 'El genio es un uno por ciento de inspiración y un noventa y nueve por ciento de transpiración.',
    author: 'Thomas Edison',
  },
  {
    text: 'Nunca consideres el estudio como una obligación, sino como una oportunidad para penetrar en el bello y maravilloso mundo del saber.',
    author: 'Albert Einstein',
  },
  {
    text: 'Un viaje de mil millas comienza con un paso.',
    author: 'Lao-Tsé',
  },
  {
    text: 'No cuentes los días, haz que los días cuenten.',
    author: 'Muhammad Ali',
  },
  {
    text: 'La imaginación es más importante que el conocimiento.',
    author: 'Albert Einstein',
  },
  {
    text: 'Nada en la vida debe ser temido, solo comprendido.',
    author: 'Marie Curie',
  },
  {
    text: 'El arte de vencer se aprende en las derrotas.',
    author: 'Simón Bolívar',
  },
  {
    text: 'Nunca es tarde para ser lo que podrías haber sido.',
    author: 'George Eliot',
  },
  {
    text: 'Vivir es la cosa más rara del mundo; la mayoría de la gente solo existe.',
    author: 'Oscar Wilde',
  },
  {
    text: 'La esperanza es el sueño del hombre despierto.',
    author: 'Aristóteles',
  },
  { text: 'Pienso, luego existo.', author: 'René Descartes' },
  { text: 'Solo sé que no sé nada.', author: 'Sócrates' },
  { text: 'El conocimiento es poder.', author: 'Francis Bacon' },
  {
    text: 'Actuar es fácil, pensar es difícil; actuar según se piensa es aún más difícil.',
    author: 'Johann Wolfgang von Goethe',
  },
  {
    text: 'No hay viento favorable para el que no sabe a dónde va.',
    author: 'Séneca',
  },
  {
    text: 'La vida es lo que pasa cuando estás ocupado haciendo otros planes.',
    author: 'John Lennon',
  },
  {
    text: 'No importa lo lento que vayas, mientras no te detengas.',
    author: 'Confucio',
  },
  {
    text: 'Lo que no me mata me hace más fuerte.',
    author: 'Friedrich Nietzsche',
  },
  {
    text: 'El hombre que mueve montañas empieza arrastrando pequeñas piedras.',
    author: 'Confucio',
  },
  {
    text: 'Si crees que la educación es cara, prueba con la ignorancia.',
    author: 'Derek Bok',
  },
  {
    text: 'La mente es todo. En lo que piensas te conviertes.',
    author: 'Buda',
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
