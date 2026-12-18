export type AmbientSoundId =
  | 'rain'
  | 'heavyRain'
  | 'storm'
  | 'wind'
  | 'ocean'
  | 'whiteNoise';

export type AmbientSoundDef = {
  id: AmbientSoundId;
  name: string;
  description: string;
  category: string;
  emoji: string;
  accent: string;
  tint: string;
  defaultVolume: number;
  source: number;
};

export const AMBIENT_SOUNDS: AmbientSoundDef[] = [
  {
    id: 'rain',
    name: 'Lluvia',
    description: 'Goteo suave y constante para leer o escribir.',
    category: 'Agua',
    emoji: '🌧️',
    accent: '#9CCBFF',
    tint: 'rgba(102, 164, 235, 0.16)',
    defaultVolume: 0.55,
    source: require('../../assets/sounds/rain.wav'),
  },
  {
    id: 'heavyRain',
    name: 'Lluvia fuerte',
    description: 'Más densidad y cuerpo, como lluvia contra la ventana.',
    category: 'Agua',
    emoji: '☔',
    accent: '#7FA8FF',
    tint: 'rgba(92, 132, 235, 0.17)',
    defaultVolume: 0.48,
    source: require('../../assets/sounds/heavy-rain.wav'),
  },
  {
    id: 'storm',
    name: 'Tormenta',
    description: 'Lluvia intensa con viento y truenos lejanos.',
    category: 'Clima',
    emoji: '⛈️',
    accent: '#C2ACFF',
    tint: 'rgba(150, 122, 235, 0.18)',
    defaultVolume: 0.46,
    source: require('../../assets/sounds/storm.wav'),
  },
  {
    id: 'wind',
    name: 'Viento',
    description: 'Ráfagas suaves que van y vienen sin interrumpir.',
    category: 'Aire',
    emoji: '💨',
    accent: '#9BE3D4',
    tint: 'rgba(92, 196, 178, 0.15)',
    defaultVolume: 0.42,
    source: require('../../assets/sounds/wind.wav'),
  },
  {
    id: 'ocean',
    name: 'Olas',
    description: 'Vaivén lento de mar con espuma al romper.',
    category: 'Agua',
    emoji: '🌊',
    accent: '#7FD6E8',
    tint: 'rgba(80, 184, 212, 0.16)',
    defaultVolume: 0.52,
    source: require('../../assets/sounds/ocean.wav'),
  },
  {
    id: 'whiteNoise',
    name: 'Ruido blanco',
    description: 'Textura neutra para tapar ruidos del ambiente.',
    category: 'Frecuencia',
    emoji: '🎧',
    accent: '#E6D7B8',
    tint: 'rgba(206, 184, 140, 0.15)',
    defaultVolume: 0.3,
    source: require('../../assets/sounds/white-noise.wav'),
  },
];

export const DEFAULT_AMBIENT_VOLUMES: Record<AmbientSoundId, number> = {
  rain: 0.55,
  heavyRain: 0.48,
  storm: 0.46,
  wind: 0.42,
  ocean: 0.52,
  whiteNoise: 0.3,
};
