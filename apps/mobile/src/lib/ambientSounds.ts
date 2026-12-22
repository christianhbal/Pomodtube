export type AmbientSoundId =
  | 'rain'
  | 'heavyRain'
  | 'storm'
  | 'wind'
  | 'ocean'
  | 'fireplace';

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
    description: 'Goteo parejo sobre un techo de vidrio, suave y envolvente.',
    category: 'Agua',
    emoji: '🌧️',
    accent: '#9CCBFF',
    tint: 'rgba(102, 164, 235, 0.30)',
    defaultVolume: 0.4,
    source: require('../../assets/sounds/rain.mp3'),
  },
  {
    id: 'heavyRain',
    name: 'Lluvia fuerte',
    description: 'Lluvia densa y constante, con más cuerpo y presencia.',
    category: 'Agua',
    emoji: '☔',
    accent: '#7FA8FF',
    tint: 'rgba(92, 132, 235, 0.17)',
    defaultVolume: 0.34,
    source: require('../../assets/sounds/heavy-rain.mp3'),
  },
  {
    id: 'storm',
    name: 'Tormenta',
    description: 'Lluvia torrencial de noche con truenos que ruedan y retumban.',
    category: 'Clima',
    emoji: '⛈️',
    accent: '#C2ACFF',
    tint: 'rgba(150, 122, 235, 0.18)',
    defaultVolume: 0.34,
    source: require('../../assets/sounds/storm.mp3'),
  },
  {
    id: 'wind',
    name: 'Viento',
    description: 'Brisa entre espigas, con algún pájaro a lo lejos.',
    category: 'Aire',
    emoji: '💨',
    accent: '#9BE3D4',
    tint: 'rgba(92, 196, 178, 0.15)',
    defaultVolume: 0.32,
    source: require('../../assets/sounds/wind.mp3'),
  },
  {
    id: 'ocean',
    name: 'Olas',
    description: 'Olas de playa que rompen y se retiran despacio.',
    category: 'Agua',
    emoji: '🌊',
    accent: '#7FD6E8',
    tint: 'rgba(80, 184, 212, 0.16)',
    defaultVolume: 0.38,
    source: require('../../assets/sounds/ocean.mp3'),
  },
  {
    id: 'fireplace',
    name: 'Fogata',
    description: 'Chasquidos de leña y brasas para un rincón cálido.',
    category: 'Fuego',
    emoji: '🔥',
    accent: '#FFB27A',
    tint: 'rgba(236, 139, 86, 0.17)',
    defaultVolume: 0.4,
    source: require('../../assets/sounds/fireplace.mp3'),
  },
];

export const DEFAULT_AMBIENT_VOLUMES: Record<AmbientSoundId, number> = {
  rain: 0.4,
  heavyRain: 0.34,
  storm: 0.34,
  wind: 0.32,
  ocean: 0.38,
  fireplace: 0.4,
};
