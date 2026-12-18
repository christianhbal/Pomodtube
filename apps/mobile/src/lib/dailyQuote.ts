export type DailyQuote = {
  text: string;
  author: string;
};

/**
 * Frases precargadas: rotan una por día según la fecha local.
 * No usa red, API key ni cuota, así que funciona igual sin conexión y para
 * cualquier cantidad de usuarios.
 */
const QUOTES: DailyQuote[] = [
  { text: 'La constancia vence al talento.', author: 'Proverbio' },
  { text: 'Poco a poco se va lejos.', author: 'Proverbio' },
  { text: 'Hacé una cosa por vez.', author: 'Focora' },
  { text: 'Un poco cada día también es avanzar.', author: 'Focora' },
  { text: 'El foco empieza con una sola sesión.', author: 'Focora' },
  { text: 'Hacé menos, pero hacelo con atención.', author: 'Focora' },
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
  { text: 'Cada minuto de foco te acerca a lo que querés.', author: 'Focora' },
  { text: 'No es falta de tiempo, es falta de foco.', author: 'Focora' },
  { text: 'Empezar ya es la mitad del camino.', author: 'Focora' },
  { text: 'La calma también es productiva.', author: 'Focora' },
  { text: 'Hoy cuenta: una sesión a la vez.', author: 'Focora' },
  { text: 'El progreso se construye en silencio.', author: 'Focora' },
  { text: 'Lo hecho con calma dura más.', author: 'Focora' },
  { text: 'La lluvia también acompaña.', author: 'Focora' },
  { text: 'Terminar lo que empezás también entrena el foco.', author: 'Focora' },
  { text: 'El descanso es parte del trabajo.', author: 'Focora' },
  { text: 'Concentrarse es elegir qué ignorar.', author: 'Focora' },
  { text: 'Tu ritmo, tus reglas.', author: 'Focora' },
  { text: 'Menos ruido, más presencia.', author: 'Focora' },
  { text: 'Si te distraés, volvé. Sin culpa.', author: 'Focora' },
  { text: 'Cada sesión deja huella.', author: 'Focora' },
  { text: 'Avanza tranquilo, pero avanza.', author: 'Focora' },
  { text: 'El tiempo que cuidás te devuelve foco.', author: 'Focora' },
  { text: 'Ordená tu mente y el resto sigue.', author: 'Focora' },
  { text: 'Hoy es un buen día para empezar.', author: 'Focora' },
  { text: 'La paciencia también suma.', author: 'Focora' },
  { text: 'Elegí una prioridad y dale tiempo.', author: 'Focora' },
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
